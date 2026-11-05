"""Focused regression checks for ranking, constraints and AI fallback."""
import json
import unittest
from unittest.mock import patch, Mock
import httpx
from app.schemas.directions import AIResult, FinderProfile, RecommendRequest
from app.services.ai import AIService, COOLDOWNS, validate_facts
from app.services.directions import recommend, interpret_profile, direction_explanation, refresh_direction_descriptions
from app.services.matching import match_profile
from app.knowledge.catalog import directions


class DirectionFinderTests(unittest.TestCase):
    def tearDown(self):
        COOLDOWNS.clear()

    def test_four_profiles_use_real_core_signals(self):
        cases = {
            "technical": dict(curiosity_areas=["technology","research"],preferred_activities=["build","solve","analyze"],ranked_scenarios=["app","discovery","venture"],skill_statuses=[{"skill":"python","status":"can_do"}]),
            "marketing": dict(curiosity_areas=["marketing","design"],preferred_activities=["people","persuade","create"],ranked_scenarios=["product","launch"]),
            "mixed": dict(curiosity_areas=["technology","business","marketing"],preferred_activities=["venture","build","people"],ranked_scenarios=["venture","app","product"]),
            "undecided": {},
        }
        for name,data in cases.items():
            with self.subTest(name=name):
                result=recommend(RecommendRequest(profile=FinderProfile(**data),use_ai=False))
                if name=="undecided":
                    self.assertFalse(result.profile_sufficient)
                    self.assertIsNone(result.best_match_id)
                    self.assertEqual(result.recommendations,[])
                    self.assertTrue(result.follow_up_questions)
                    continue
                self.assertEqual(len(result.recommendations),5)
                self.assertTrue(all(d.rank_reason and d.evidence and d.reasoning for d in result.recommendations))
                self.assertEqual(result.best_match_id,result.recommendations[0].id)
                if name=="technical":self.assertIn("Software Engineering",[d.name for d in result.recommendations[:3]])
                if name=="marketing":self.assertEqual(result.recommendations[0].name,"Marketing")
                if name=="mixed":self.assertIn("Product Management",[d.name for d in result.recommendations])

    def test_finder_never_calls_ai_and_preserves_engine_output(self):
        provider = Mock()
        provider.run.side_effect = AssertionError("Direction Finder must not call AI")
        for data in [dict(curiosity_areas=["technology", "marketing"],
                          preferred_activities=["build", "people"], ranked_scenarios=["app", "launch"]),
                     dict(curiosity_areas=["marketing"], preferred_activities=["people", "create"],
                          disliked_activities=["writing"], skills=["communication"]), {},
                     dict(curiosity_areas=["technology"])]:
            profile = FinderProfile(**data, interests_text="I enjoy exploring new possibilities")
            expected, sufficient, _ = match_profile(profile)
            with patch("app.services.ai.AIService.run", side_effect=AssertionError("No AI")):
                result = recommend(RecommendRequest(profile=profile, use_ai=True), ai=provider)
                interpreted = interpret_profile(profile, ai=provider)
            self.assertEqual(interpreted["profile"], profile.model_dump())
            self.assertEqual(result.profile_sufficient, sufficient)
            self.assertEqual([d.id for d in result.recommendations], [d["id"] for d in expected])
            for actual, original in zip(result.recommendations, expected):
                for key in ("heuristic_points", "criteria", "dimension_scores", "adjustments", "evidence_coverage"):
                    self.assertEqual(getattr(actual, key), original[key])
            if not sufficient:
                self.assertIsNone(result.best_match_id)
                self.assertEqual(result.recommendations, [])
                self.assertEqual(result.matching_stages[-1]["status"], "skipped")
        provider.run.assert_not_called()

    def test_explanations_use_only_positive_evidence_and_curated_descriptions(self):
        row = {"name": "Design", "evidence": [
            {"answer": "Drawing", "points": 3},
            {"answer": "Unsupported interest", "points": 0},
            {"answer": "Understanding people", "points": 7}]}
        text = direction_explanation(row)
        self.assertIn('"Understanding people" and "Drawing"', text)
        self.assertNotIn("Unsupported interest", text)
        self.assertNotIn("points", text)
        self.assertIn("little direct connection", direction_explanation({"evidence": []}))
        catalog = directions()[0]
        saved = {"id": catalog["id"], "name": catalog["name"], "evidence": [], "heuristic_points": 42}
        refresh_direction_descriptions(saved)
        self.assertEqual(saved["heuristic_points"], 42)
        self.assertEqual(saved["description"], " ".join(path["description"] for path in catalog["paths"]))

    def test_exact_formula_and_missing_dimension_renormalization(self):
        profile=FinderProfile(curiosity_areas=["technology","marketing"],ranked_scenarios=["product","launch","discovery"],preferred_activities=["people","analyze"])
        rows,_,_=match_profile(profile);marketing=next(row for row in rows if row["name"]=="Marketing")
        expected=(.35*50+.25*(1.7/2.1*100)+.25*85)/.85
        self.assertAlmostEqual(marketing["heuristic_points"],expected,delta=.1)
        self.assertIsNone(marketing["dimension_scores"]["work style"])
        self.assertAlmostEqual(sum(marketing["effective_weights"].values()),1)
        missing=FinderProfile(ranked_scenarios=["product","launch"],preferred_activities=["people"])
        rows,_,_=match_profile(missing)
        self.assertEqual(next(row for row in rows if row["name"]=="Marketing")["heuristic_points"],100)

    def test_skill_statuses_and_capacity_do_not_determine_eligibility(self):
        base=dict(curiosity_areas=["technology"],preferred_activities=["build"],ranked_scenarios=["app"],available_hours=0)
        learning,_,_=match_profile(FinderProfile(**base,skill_statuses=[{"skill":"programming","status":"learn"}]))
        self.assertTrue(all(row["adjustments"]["skills_bonus"]==0 for row in learning))
        self.assertTrue(all(not e["can_start"] for row in learning for e in row["experiments"]))
        demonstrated,_,_=match_profile(FinderProfile(**base,skill_statuses=[{"skill":"programming","status":"can_do"}]))
        self.assertGreater(next(row for row in demonstrated if row["name"]=="Software Engineering")["adjustments"]["skills_bonus"],0)
        self.assertFalse(match_profile(FinderProfile(skill_statuses=[{"skill":"python","status":"can_do"}]))[1])
        equal=FinderProfile(curiosity_areas=["marketing"],ranked_scenarios=["product","discovery"],scenario_mode="equal")
        rows,_,_=match_profile(equal)
        self.assertEqual(next(row for row in rows if row["name"]=="Marketing")["dimension_scores"]["scenarios"],50)

    def test_both_providers_fail_and_quota_is_not_retried(self):
        calls=[]
        def unavailable(request):
            calls.append(str(request.url))
            return httpx.Response(429,json={"error":"quota"})
        with patch.dict("os.environ",{"GEMINI_API_KEY":"test", "GROQ_API_KEY":"test"}):
            service=AIService(httpx.MockTransport(unavailable))
            result,status=service.run("interpret",{})
            self.assertIsNone(result);self.assertEqual(status["mode"],"Rule-based")
            self.assertEqual(len(calls),2)
            service.run("interpret",{})
            self.assertEqual(len(calls),2)
            recommendation=recommend(RecommendRequest(profile=FinderProfile(curiosity_areas=["marketing"],ranked_scenarios=["product","launch"])),ai=service)
            self.assertEqual(len(recommendation.recommendations),5)
            self.assertEqual(recommendation.ai_status["mode"],"Rule-based")

    def test_invalid_gemini_output_uses_valid_groq_schema(self):
        calls=[]
        payload={"facts":[],"explanations":[],"ambiguities":[],"reflection_summary":"","reflection_questions":[]}
        def provider(request):
            calls.append(str(request.url))
            if "googleapis" in str(request.url):return httpx.Response(200,json={"candidates":[{"content":{"parts":[{"text":"not json"}]}}]})
            return httpx.Response(200,json={"choices":[{"message":{"content":json.dumps(payload)}}]})
        with patch.dict("os.environ",{"GEMINI_API_KEY":"test", "GROQ_API_KEY":"test"}):
            _,status=AIService(httpx.MockTransport(provider)).run("interpret",{})
            self.assertEqual(status["provider"],"groq")
            self.assertEqual(len(calls),2)

    def test_ai_cannot_promote_aspiration_to_skill(self):
        output=AIResult(facts=[{"field":"skills","value":"python","source_field":"aspirations","quote":"I want to learn python"}],explanations=[],ambiguities=[],reflection_summary="",reflection_questions=[])
        with self.assertRaises(ValueError):validate_facts(output,FinderProfile(aspirations="I want to learn python"))

    def test_catalog_has_complete_paths_across_domains(self):
        self.assertEqual(len({d["domain"] for d in directions()}),15)
        for direction in directions():
            self.assertGreaterEqual(len(direction["paths"]),2)
            for path in direction["paths"]:
                self.assertTrue(all(path.get(field) for field in ["description","interests","skills","activities","prerequisites","challenges","learning_path","experiments"]))
