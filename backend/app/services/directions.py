"""Orchestrate reviewed profiles, deterministic ranking, AI insights and persistence."""
from fastapi import HTTPException
from app.knowledge.catalog import get_direction, vocabulary
from app.schemas.directions import FinderProfile, FinderResult
from app.services.ai import AIService, validate_facts, validate_explanations
from app.services.matching import match_profile, experiment_plan, profile_signals, coverage_for

SCORE_NOTICE = "Profile alignment, not a probability of success. Base score: topics 15%, scenarios 40%, preferred activities 30%, work style 15%. Unanswered dimensions are omitted and remaining weights renormalized. Curated relevance: direct 1, strong .7, weak .4. Scenario priorities: 1, .7, .4, or equal weights when selected. Skills +5 max, experience +5 max, soft dislike penalty -15 max; final score clamped 0-100. Initial design assumptions, not empirically validated. No domain quotas. Scores within 3 points are nearly equally promising."


def interpret_profile(profile, ai=None):
    ai=ai or AIService()
    if not any(getattr(profile,field) for field in ["interests_text","skills_text","experiences_text","activities_text","aspirations","uncertainties"]):
        return {"profile":profile.model_dump(),"facts":[],"ambiguities":[],"ai_status":{"provider":"none","mode":"Rule-based","detail":"Your structured answers are ready for review; no AI extraction call was needed."}}
    result,status=ai.run("interpret",{"profile":profile.model_dump(),"vocabulary":vocabulary()},lambda r:validate_facts(r,profile))
    # Suggestions are never silently treated as confirmed student information.
    return {"profile":profile.model_dump(),"facts":[f.model_dump() for f in result.facts] if result else [],"ambiguities":result.ambiguities if result else [],"ai_status":status}



def recommend(request, store=None, ai=None):
    recommendations,sufficient,questions=match_profile(request.profile)
    ai=ai or AIService()
    status={"provider":"none","mode":"Rule-based","detail":"AI enhancement was not requested. Rankings and explanations use your answers and the catalog."}
    if request.use_ai and any(d["evidence"] for d in recommendations):
        payload={"profile":request.profile.model_dump(),"best_match_id":recommendations[0]["id"] if recommendations else None,"recommendations":[{**{key:d[key] for key in ["id","domain","name","heuristic_points","criteria","evidence","why","skill_gaps","challenges","uncertainties","constraints","rank_reason"]},
            "paths":[{"id":p["id"],"name":p["name"],"description":p["description"]} for p in d["paths"]],
            "experiments":[{"title":e["title"],"objective":e["objective"],"deliverable":e["deliverable"]} for e in d["experiments"]]} for d in recommendations]}
        insights,status=ai.run("explain",payload,lambda r:validate_explanations(r,recommendations))
        if insights:
            lookup={e.direction_id:e for e in insights.explanations}
            for direction in recommendations:
                if direction["id"] in lookup:
                    direction["ai_explanation"]=lookup[direction["id"]].explanation
                    direction["ai_evidence_quotes"]=lookup[direction["id"]].evidence_quotes
    elif request.use_ai:
        status["detail"]="There is not enough supporting evidence for useful AI refinement. Answer the follow-up questions."
    result=FinderResult(best_match_id=recommendations[0]["id"] if sufficient and recommendations else None,
        recommendations=recommendations,follow_up_questions=questions,profile_sufficient=sufficient,ai_status=status,score_notice=SCORE_NOTICE,
        evidence_coverage=coverage_for(profile_signals(request.profile)),
        matching_stages=[{"label":label,"status":"complete" if sufficient or index<2 else "needs_input"} for index,label in enumerate(["Understanding profile signals","Connecting answers to possible directions","Calculating alignment scores","Ranking directions and checking evidence"])],
        persistence={"status":"example","message":"Preview results are not saved. Register or log in to keep your journey."})
    if request.student_id:
        if store is None:raise HTTPException(503,"Student storage is unavailable.")
        result.persistence={"status":"saved","message":"Profile answers and recommendations saved to your student profile."}
        try:store.save_snapshot(request.student_id,request.profile,result)
        except HTTPException as error:
            if error.status_code==404:raise
            result.persistence={"status":"error","message":"Results are ready, but saving failed. Check the finder_data migration and database connection, then retry."}
    return result


def start_experiment(data,store):
    direction=get_direction(data.direction_id)
    if not direction:raise HTTPException(404,"Direction not found in the knowledge base.")
    state=store.student(data.student_id).get("finder_data") or {}
    if not state.get("profile"):raise HTTPException(409,"Complete and save your Direction Finder profile before starting an experiment.")
    profile=FinderProfile.model_validate(state["profile"])
    if data.available_hours is not None: profile.available_hours=data.available_hours
    experiment=next((e for e in direction["experiments"] if e["id"]==data.experiment_id),None)
    if not experiment:raise HTTPException(404,"Experiment not found for this direction.")
    plan=experiment_plan(experiment,profile)
    if not plan["can_start"]:raise HTTPException(409,plan["time_note"])
    return store.start_experiment(data.student_id,direction,plan)


def preview_experiment(data):
    direction=get_direction(data.direction_id)
    if not direction:raise HTTPException(404,"Direction not found in the catalog.")
    experiment=next((item for item in direction["experiments"] if item["id"]==data.experiment_id),None)
    if not experiment:raise HTTPException(404,"Experiment not found for this direction.")
    return experiment_plan(experiment,FinderProfile(available_hours=data.available_hours))
