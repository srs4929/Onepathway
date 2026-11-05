"""Sole source of scoring/ranking: curated relevance and explicit evidence coverage.
Weights are design assumptions, not scientifically validated career predictions.
"""
import math
import re
from copy import deepcopy
from app.knowledge.catalog import directions
from app.knowledge.discovery import AREAS, ACTIVITIES, WORK_STYLES, SCENARIOS, SIGNALS, TOPIC_ALIASES, EXPERIENCE_RELEVANCE
from app.schemas.directions import FinderProfile

WEIGHTS={"topics":.35,"scenarios":.25,"activities":.25,"work style":.15}
RELATION={1:"Direct match",.7:"Strong related match",.4:"Weak related match",0:"No meaningful match"}
ALIASES = {
    "writing": ["write", "blog", "essays"], "programming": ["coding", "code", "software", "java", "react"],
    "technology": ["programming", "python", "java", "react", "coding"],
    "design": ["drawing", "sketching", "ux", "ui", "posters"],
    "helping people": ["help others", "supporting people", "help people"],
    "research": ["investigating", "investigation", "literature review"],
    "teaching": ["teach", "tutoring", "explaining concepts"],
    "people": ["working with people", "understanding people", "meeting people"],
    "numbers": ["numerical", "number"], "mathematics": ["math", "maths"],
    "organization": ["organising", "organizing", "organize"], "planning": ["plan events", "scheduling", "project management"],
    "environment": ["climate", "sustainability"], "creative": ["creativity"], "creativity": ["creative"],
    "collaborative": ["teamwork", "team", "working together"], "independent": ["working alone", "solo"],
    "analytical": ["analysis", "analyzing"], "people-facing": ["people facing"],
    "hands-on": ["hands on", "making things"], "detail-oriented": ["detail oriented"],
    "spreadsheets": ["excel", "google sheets"], "communication": ["public speaking", "presentations"],
    "storytelling": ["stories", "story"], "visual arts": ["painting", "illustration"],
    "event organizing": ["organized events", "organised events", "event planning"],
    "volunteering": ["volunteer", "volunteered"], "tutoring": ["tutor", "tutored"],
    "mentoring": ["mentor", "mentored"], "biology": ["biological"],
    "health": ["healthcare", "wellbeing"], "society": ["social issues"],
    "business": ["entrepreneurship", "marketing", "product management"], "culture": ["cultural"],
}

def mentions(text, tag):
    for sentence in re.split(r"[.!;\n]", text.lower()):
        if re.search(r"\b(no|not|never|dislike|dislikes|avoid|cannot|can't|don't|dont)\b", sentence):
            continue
        for phrase in [tag] + ALIASES.get(tag, []):
            if re.search(r"(?<!\w)" + re.escape(phrase.lower()) + r"(?!\w)", sentence):
                return True
    return False



def source_answers(profile, field):
    value = getattr(profile, field, "")
    return value if isinstance(value, list) else ([value] if value else [])



def experiment_plan(experiment, profile):
    plan = deepcopy(experiment)
    hours = profile.available_hours
    plan["can_start"] = hours is not None and hours > 0
    plan["sessions"] = None
    plan["weekly_hours"] = hours
    plan["time_note"] = "Set available weekly hours before starting so the task can fit your capacity."
    if hours is not None and hours > 0:
        plan["sessions"] = math.ceil(plan["duration_minutes"] / max(1, math.floor(hours * 60)))
        plan["time_note"] = f"{plan['sessions']} week(s) at up to {hours:g} hours/week; split the task into manageable sessions."
    elif hours == 0:
        plan["time_note"] = "No available time right now. Save this direction and adjust availability before starting."
    if "limited internet" in profile.constraints:
        plan["instructions"][0] = "Use a printed resource, or download a public source when connected. If neither is available, pause until access is possible."
    return plan




def canonical(value):
    key=value.strip().lower()
    return TOPIC_ALIASES.get(key,key)


def profile_signals(profile):
    signals={key:[] for key in WEIGHTS}
    area_labels=dict(AREAS);activity_labels=dict(ACTIVITIES);work_labels=dict(WORK_STYLES)
    known_topics={key for values in SIGNALS.values() for key in values[0]}
    seen=set()
    topic_values=[("curiosity_areas",key,area_labels.get(key,key)) for key in profile.curiosity_areas if key not in ("unsure","other")]
    topic_values += [(field,canonical(value),value) for field in ("subjects","interests") for value in getattr(profile,field)]
    # Custom text is used only when it is an exact supported signal, or after confirmed AI normalization.
    if profile.interests_text and canonical(profile.interests_text) in known_topics:
        topic_values.append(("interests_text",canonical(profile.interests_text),profile.interests_text))
    for field,key,label in topic_values:
        if key in known_topics and key not in seen and (field == "subjects" or sum(item["field"]!="subjects" for item in signals["topics"])<5):
            signals["topics"].append(dict(id=key,field=field,answer=label,priority=1));seen.add(key)
    activity_alias={"writing":"write","research":"investigate","programming":"build","design":"create","teaching":"teach","planning":"organize","helping people":"help"}
    activity_values=[("preferred_activities",key,activity_labels.get(key,key)) for key in profile.preferred_activities]
    activity_values += [("enjoyed_activities",activity_alias.get(value.lower(),value.lower()),value) for value in profile.enjoyed_activities]
    seen=set()
    for field,key,label in activity_values:
        if key in activity_labels and key not in seen:
            signals["activities"].append(dict(id=key,field=field,answer=label,priority=1));seen.add(key)
    seen=set()
    for field,values in [("work_preferences",profile.work_preferences)] if profile.work_preferences else [("work_styles",profile.work_styles)]:
        for value in values:
            key={"hands-on":"practical","detail-oriented":"analytical","structured":"organizing"}.get(value,value)
            if key in work_labels and key!="unsure" and key not in seen:
                signals["work style"].append(dict(id=key,field=field,answer=work_labels.get(value,value),priority=1));seen.add(key)
    scenarios={item[0]:item[1] for item in SCENARIOS}
    if profile.scenario_mode!="none":
        for rank,key in enumerate(profile.ranked_scenarios):
            signals["scenarios"].append(dict(id=key,field="ranked_scenarios",answer=scenarios[key],priority=1 if profile.scenario_mode=="equal" else [1,.7,.4][rank]))
    signals["activities"] = signals["activities"][:3]
    signals["work style"] = signals["work style"][:2]
    return signals


def coverage_for(signals):
    answered=[key for key,values in signals.items() if values]
    count=sum(len(values) for values in signals.values())
    return {"answered_dimensions":answered,"dimension_count":len(answered),"total_dimensions":4,
        "distinct_signals":count,"eligible":len(answered)>=2 and count>=3,
        "label":f"{len(answered)}/4 dimensions; {count} distinct signals"}


def follow_ups(profile):
    signals=profile_signals(profile);coverage=coverage_for(signals);questions=[]
    if not signals["scenarios"]:questions.append("Which realistic challenge would you be curious to investigate? Try the scenario cards in stage 2.")
    if not signals["activities"]:questions.append("Which activity would you enjoy doing, even without prior skill? Choose one in stage 2.")
    if not signals["work style"]:questions.append("Would you rather explore ideas independently, collaborate, or coordinate people? See stage 5.")
    return questions[:2] if coverage["eligible"] else questions[:3]


def _skills(profile):
    # Existing explicit skills remain readable for older saved profiles.
    aliases={"java":"programming","react":"programming","javascript":"programming","excel":"spreadsheets"}
    rows=profile.skill_statuses
    if rows:return [(aliases.get(row.skill.strip().lower(),row.skill.strip().lower()),row.status) for row in rows]
    return [(aliases.get(skill.strip().lower(),skill.strip().lower()),"can_do") for skill in profile.skills]


def match_profile(profile: FinderProfile):
    signals=profile_signals(profile);coverage=coverage_for(signals)
    if not coverage["eligible"]:return [],False,follow_ups(profile)
    answered=coverage["answered_dimensions"];denominator=sum(WEIGHTS[key] for key in answered)
    effective={key:WEIGHTS[key]/denominator for key in answered}
    candidates=[]
    for direction in directions():
        maps=dict(zip(WEIGHTS,SIGNALS[direction["name"]]));evidence=[];dimension_scores={};contributions={}
        for dimension,values in signals.items():
            if not values:dimension_scores[dimension]=None;contributions[dimension]=0;continue
            divisor=sum(signal["priority"] for signal in values)
            total=0
            for signal in values:
                relevance=maps[dimension].get(signal["id"],0)
                total+=signal["priority"]*relevance
                if relevance:
                    points=100*effective[dimension]*signal["priority"]*relevance/divisor
                    evidence.append(dict(field=signal["field"],answer=signal["answer"],matched_tag=signal["id"],criterion=dimension,
                        points=round(points,2),relevance=relevance,priority=signal["priority"],relation=RELATION[relevance]))
            dimension_scores[dimension]=round(100*total/divisor,2)
            contributions[dimension]=round(effective[dimension]*100*total/divisor,2)
        base=sum(contributions.values())
        can_do={skill for skill,status in _skills(profile) if status=="can_do"}
        tried={skill for skill,status in _skills(profile) if status=="tried"}
        learning={skill for skill,status in _skills(profile) if status=="learn"}
        matched_skills=sorted(can_do.intersection(direction["skills"]))
        skills_bonus=min(5,len(matched_skills)*1.5)
        experience_matches=[category for category in profile.experience_categories if direction["domain"] in EXPERIENCE_RELEVANCE[category]]
        experience_matches += sorted(tried.intersection(direction["skills"]))
        # Legacy experience tags use exact catalog values, never arbitrary keyword overlap.
        experience_matches += [value for value in profile.experiences if value in direction["experiences"]]
        experience_matches=list(dict.fromkeys(experience_matches));experience_bonus=min(5,len(experience_matches)*2)
        dislikes=[]
        for value in set(profile.disliked_activities):
            key={"writing":"write","research":"investigate","programming":"build","design":"create","teaching":"teach","planning":"organize"}.get(value,value)
            centrality=maps["activities"].get(key,0)
            if centrality:dislikes.append((dict(ACTIVITIES).get(key,value),centrality))
        penalty=min(15,sum(centrality*5 for _,centrality in dislikes))
        final=round(max(0,min(100,base+skills_bonus+experience_bonus-penalty)),1)
        criteria={**contributions,"skills bonus":skills_bonus,"experience bonus":experience_bonus,"dislike adjustment":-penalty}
        positive=sorted(evidence,key=lambda item:-item["points"])
        why=[f"{e['answer']} connects to {direction['name']} through a {e['relation'].lower()} ({e['criterion']})." for e in positive[:3]]
        reasoning=[f"The catalog links this {e['criterion']} signal to this direction at {e['relevance']:g} relevance"+(f", with priority {e['priority']:g} from your scenario order." if e['criterion']=="scenarios" else ".") for e in positive[:2]]
        strengths=["Demonstrated: "+skill for skill in matched_skills]+["Tried: "+experience for experience in experience_matches]
        uncertain=["Alignment is not a probability of career success.","These weights and relevance mappings are initial design assumptions, not empirically validated."]
        if len(answered)<4:uncertain.append("Some core dimensions are unanswered; weights were renormalized. More evidence could change the order.")
        if not strengths:uncertain.append("Relevant skills and experience are unreported or untested; that does not disqualify this direction.")
        if learning.intersection(direction["skills"]):uncertain.append("Your learning wishes connect to this direction, but are not demonstrated ability and added no skill bonus.")
        challenges=direction["challenges"]+[f"You prefer less of '{label}', which has {centrality:g} centrality here. This is a soft mismatch, not an exclusion." for label,centrality in dislikes]
        paths=deepcopy(direction["paths"])
        for path in paths:path["experiments"]=[experiment_plan(e,profile) for e in path["experiments"]]
        candidates.append(dict(id=direction["id"],domain=direction["domain"],name=direction["name"],description=direction["description"],
            heuristic_points=final,base_score=round(base,2),dimension_scores=dimension_scores,effective_weights=effective,adjustments={"skills_bonus":skills_bonus,"experience_bonus":experience_bonus,"dislike_penalty":penalty},
            evidence_coverage=coverage,criteria=criteria,evidence=evidence,why=why or ["There is little direct supporting evidence for this lower-ranked option."],
            reasoning=reasoning or ["A practical experiment can reveal whether this unfamiliar work holds your interest."],
            rank_reason="",provisional=len(answered)<4,near_tie=False,match_level="Stronger alignment" if final>=70 else "Worth exploring" if final>=40 else "Some connections",
            strengths=strengths,skill_gaps=[skill for skill in direction["skills"] if skill not in can_do],challenges=challenges,uncertainties=uncertain,
            constraints=["Available time is checked when you choose an experiment; it does not restrict your initial directions."],paths=paths,experiments=[experiment_plan(e,profile) for e in direction["experiments"][:2]]))
    candidates.sort(key=lambda item:(-item["heuristic_points"],item["id"]))
    selected=candidates[:5]
    for index,item in enumerate(selected):
        top=sorted(((key,value) for key,value in item["criteria"].items() if value>0),key=lambda item:-item[1])
        item["rank_reason"]=f"Rank {index+1}: "+", ".join(f"{key} contributes {value:.1f} points" for key,value in top[:3])+"."
        item["near_tie"]=selected[0]["heuristic_points"]-item["heuristic_points"]<=3
        if index==0:
            gap=item["heuristic_points"]-selected[1]["heuristic_points"]
            item["rank_reason"]+=" Highest calculated alignment under the current rules."+(" The next option is within 3 points and nearly equally promising." if gap<=3 else " The alternatives remain valid possibilities to test.")
    questions=follow_ups(profile)
    if selected[0]["near_tie"] and selected[0]["heuristic_points"]-selected[1]["heuristic_points"]<=3:
        left,right=selected[:2];left_map=SIGNALS[left["name"]][2];right_map=SIGNALS[right["name"]][2]
        distinctions=[key for key in left_map if left_map.get(key,0)!=right_map.get(key,0)]
        if distinctions:
            label=dict(ACTIVITIES)[distinctions[0]]
            questions=[f"To compare {left['name']} and {right['name']}: how appealing is '{label.lower()}'? The catalog links it at {left_map.get(distinctions[0],0):g} versus {right_map.get(distinctions[0],0):g} relevance."]+questions[:1]
    return selected,True,questions
