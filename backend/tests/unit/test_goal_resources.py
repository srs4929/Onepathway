import json
import unittest
from unittest.mock import patch
import httpx
from pydantic import HttpUrl
from app.schemas.goals import GoalInput, GenerateGoalRequest, GoalPlan
from app.services.goals import generate, response
from app.services.ai import AIService, COOLDOWNS
from app.services.goal_resource_discovery import discover, public_url, Candidates, verify_candidates
from app.knowledge.goal_resources import validate_resource_ids


class TailoredResourcesTests(unittest.TestCase):
    def tearDown(self):COOLDOWNS.clear()

    def fixture(self):
        input=GoalInput(entry="explore",topic="Wildlife illustration",outcome="portfolio",specific_goal="Create an illustrated guide to local birds",skill_level="beginner",weekly_hours=3,duration_weeks=8)
        draft=generate(GenerateGoalRequest(input=input,use_ai=False))
        return input,GoalPlan.model_validate(draft["plan"])

    def test_grounded_resources_use_actual_titles_and_exact_goal_context(self):
        input,plan=self.fixture();requests=[]
        candidates={"candidates":[{"url":"https://learning.example.org/bird-drawing","why":"Practice observation and drawing techniques for your illustrated bird guide.","milestone_numbers":[2]},
            {"url":"https://museum.example.org/field-guide","why":"Use a field-guide example to organize the species pages in your portfolio.","milestone_numbers":[3]}]}
        def provider(request):
            requests.append(request)
            return httpx.Response(200,json={"candidates":[{"content":{"parts":[{"text":json.dumps(candidates)}]},"groundingMetadata":{"groundingChunks":[{"web":{"uri":row["url"]}} for row in candidates["candidates"]]}}]})
        def pages(url):return {"url":url,"title":"Checked page title: "+url.rsplit('/',1)[1],"provider":url.split('/')[2]}
        with patch.dict("os.environ",{"GEMINI_API_KEY":"test","GROQ_API_KEY":"test"}):
            found,status=discover(input,plan,'Wildlife illustration',['nature','visual arts'],AIService(httpx.MockTransport(provider)),pages)
        self.assertEqual(len(found),2)
        body=json.loads(requests[0].content)
        self.assertIn('google_search',body['tools'][0])
        self.assertIn('Create an illustrated guide to local birds',body['contents'][0]['parts'][0]['text'])
        self.assertIn('visual arts',body['contents'][0]['parts'][0]['text'])
        self.assertTrue(all(resource.title.startswith('Checked page title:') for resource,_ in found))
        plan.resources=[resource for resource,_ in found]
        plan.milestones[1].resource_ids=[plan.resources[0].id]
        validate_resource_ids(plan)
        restored=GoalPlan.model_validate(plan.model_dump(mode='json'))
        self.assertEqual(len(response(input,restored)['resources']),2)
        plan.resources[0].url=HttpUrl('https://unverified.example.org/replacement')
        with self.assertRaises(ValueError):validate_resource_ids(plan)

    def test_uncited_or_unreachable_pages_are_not_recommendations(self):
        result=Candidates(candidates=[{'url':'https://example.org/a','why':'A potentially relevant lesson for this specific goal','milestone_numbers':[2]}, {'url':'https://example.org/b','why':'A potentially relevant exercise for this specific goal','milestone_numbers':[3]}])
        result._grounding_urls=['https://example.org/c']
        with self.assertRaises(ValueError):verify_candidates(result,lambda url:{'url':url,'title':'Real page title','provider':'example.org'})

    def test_no_quota_returns_no_predefined_links_and_public_urls_are_required(self):
        input,plan=self.fixture()
        def quota(request):return httpx.Response(429,json={'error':'quota'})
        with patch.dict('os.environ',{'GEMINI_API_KEY':'test','GROQ_API_KEY':'test'}):
            found,status=discover(input,plan,'Wildlife illustration',[],AIService(httpx.MockTransport(quota)))
        self.assertEqual(found,[])
        self.assertIn('could not find working learning links',status)
        for url in ['http://example.org','https://localhost','https://user:pass@example.org']:
            with self.assertRaises(ValueError):public_url(url)
        with patch('socket.getaddrinfo',return_value=[(None,None,None,None,('127.0.0.1',443))]):
            with self.assertRaises(ValueError):public_url('https://example.org')
