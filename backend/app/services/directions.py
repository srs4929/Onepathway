"""Orchestrate reviewed profiles, deterministic ranking and persistence."""
from fastapi import HTTPException
from app.knowledge.catalog import get_direction
from app.schemas.directions import FinderProfile, FinderResult
from app.services.matching import match_profile, experiment_plan, profile_signals, coverage_for

SCORE_NOTICE = "Profile alignment, not a probability of success. Base score: topics 15%, scenarios 40%, preferred activities 30%, work style 15%. Unanswered dimensions are omitted and remaining weights renormalized. Curated relevance: direct 1, strong .7, weak .4. Scenario priorities: 1, .7, .4, or equal weights when selected. Skills +5 max, experience +5 max, soft dislike penalty -15 max; final score clamped 0-100. Initial design assumptions, not empirically validated. No domain quotas. Scores within 3 points are nearly equally promising."


def interpret_profile(profile, ai=None):
    # Compatibility endpoint: preserve answers without provider extraction.
    return {"profile": profile.model_dump(), "facts": [], "ambiguities": [],
            "ai_status": {"provider": "none", "mode": "Rule-based",
                          "detail": "Matching uses your structured answers; no AI is called."}}



def direction_explanation(direction):
    """Describe only the strongest supported answers, without interpreting motivation."""
    evidence = sorted(direction.get("evidence", []), key=lambda row: -row["points"])
    answers = list(dict.fromkeys(row["answer"] for row in evidence if row["points"] > 0))[:2]
    if not answers:
        return "Your answers show little direct connection with this field so far. More information could help clarify the fit."
    choices = " and ".join('"' + answer + '"' for answer in answers)
    return f"Your choices, {choices}, connect with the kinds of work found in {direction['name']}. These are the strongest connections in your answers so far."


def refresh_direction_descriptions(direction):
    """Also refresh older saved explanations without changing their scores or evidence."""
    direction["why"] = [direction_explanation(direction)]
    catalog = get_direction(direction["id"])
    if catalog:
        direction["description"] = catalog["description"]
    return direction


def recommend(request, store=None, ai=None):
    recommendations,sufficient,questions=match_profile(request.profile)
    for direction in recommendations:
        refresh_direction_descriptions(direction)
        direction["matching_signals"] = list(dict.fromkeys(e["answer"] for e in sorted(direction["evidence"], key=lambda e: -e["points"])))[:4]
    status={"provider":"none","mode":"Rule-based","detail":"Matching uses your answers and the curated catalog. No AI is called."}
    result=FinderResult(best_match_id=recommendations[0]["id"] if sufficient and recommendations else None,
        recommendations=recommendations,follow_up_questions=questions,profile_sufficient=sufficient,ai_status=status,score_notice=SCORE_NOTICE,
        evidence_coverage=coverage_for(profile_signals(request.profile)),
        matching_stages=[{"label":label,"status":"complete" if sufficient or index<2 else "skipped"} for index,label in enumerate(["Understanding profile signals","Connecting answers to possible directions","Calculating alignment scores","Ranking directions and checking evidence"])],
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
