"""Small, editable planning templates. Effort estimates are explicit assumptions."""
OUTCOMES=[
 {"id":"fundamentals","label":"Learn the fundamentals of this field"},
 {"id":"skill","label":"Develop a specific skill"},
 {"id":"project","label":"Complete a practical project"},
 {"id":"portfolio","label":"Build a portfolio or case study"},
 {"id":"experience","label":"Gain hands-on experience"},
 {"id":"career_preparation","label":"Prepare for an internship or job"},
 {"id":"explore_fit","label":"Explore whether this direction suits me"},
 {"id":"custom","label":"Achieve another specific outcome within this direction"}]
LEVELS=[
 {"id":"complete_beginner","label":"Beginner","description":"Little or no knowledge."},
 {"id":"beginner","label":"Basic knowledge","description":"Understands basic concepts but needs guidance."},
 {"id":"intermediate","label":"Intermediate","description":"Some experience; can handle simple tasks independently."},
 {"id":"advanced","label":"Advanced","description":"Strong knowledge and practical experience."},
 {"id":"unsure","label":"Not sure","description":"Start with a small self-assessment."}]
# Outcome template: titles, base hours, and verifiable artifacts. Context makes examples specific.
TEMPLATES={
 "fundamentals":(["Set a learning baseline","Explore the core concepts","Apply the fundamentals","Demonstrate and review"],[2,6,6,2]),
 "skill":(["Define a skill demonstration","Learn and practice the essentials","Complete a focused skill task","Demonstrate the skill and reflect"],[2,4,8,2]),
 "project":(["Define project scope and success checks","Research and design an approach","Build the project deliverable","Test, improve and present"],[3,5,12,4]),
 "portfolio":(["Choose a case and audience","Gather evidence and plan the story","Produce the case study or portfolio piece","Review and publish or present"],[2,5,10,3]),
 "experience":(["Choose a safe practical activity","Prepare a small work sample","Carry out the practical task","Document learning and feedback"],[2,3,8,3]),
 "career_preparation":(["Review requirements and current gaps","Prepare a relevant work sample","Create tailored application materials","Practice and review readiness"],[3,8,5,4]),
 "explore_fit":(["Choose a question about fit","Explore a realistic example of the work","Try a small beginner experiment","Reflect on fit and decide a next step"],[1,2,4,1]),
 "custom":(["Define evidence of success","Prepare resources and a small first attempt","Work toward the stated outcome","Evaluate results against the criteria"],[2,4,10,4])}


def context_example(topic):
    text=topic.lower()
    choices=[
     (["cv","resume","application responses","application materials"],"a tailored CV and two sample application responses backed by real examples","Create a tailored CV and two sample application responses; check every claim against your actual experience"),
     (["public speaking","presentation","speech"],"a recorded five-minute presentation with a clear opening, supporting examples and conclusion","Record a five-minute presentation and review clarity, pacing and structure against three written checks"),
     (["python","machine learning","classification","ai engineering"],"a small public-data analysis or model with documented results","Build a small public-data analysis or model, test three examples and document results and limitations"),
     (["product management","product discovery"],"a product case study using a problem statement, public user feedback and a prioritization table","Produce a case study with one problem statement, three evidence points and a justified priority list"),
     (["software","frontend","backend","mobile","react","programming","web"],"a small working application or feature with test cases and usage instructions","Demonstrate one working feature, test three scenarios and document setup steps"),
     (["marketing","brand","campaign"],"a campaign brief with an audience, two messages and a measurement plan","Create a campaign brief with a defined audience, two sample messages and three evaluation measures"),
     (["design","ux","graphic"],"an annotated design prototype or visual case study","Create three design variations or screens and document two rounds of self-review"),
     (["research","academic","science","biology"],"a focused research brief using public sources","Write a focused question, annotate three credible sources and compare their evidence"),
     (["teaching","education","learning"],"a short lesson and a check for understanding","Create a ten-minute lesson, three practice questions and an answer guide"),
     (["finance","accounting","investment"],"a fictional budget or public-data financial comparison","Create a sourced comparison or fictional budget with explicit assumptions and two scenarios"),
     (["community","social","policy","environment"],"a community or sustainability brief grounded in public evidence","Produce a public-source needs map, compare two options and document limitations"),
     (["management","leadership","event"],"a project coordination or event planning case","Create a task plan, responsibility map and a short risk checklist")]
    for words,example,criterion in choices:
        if any(word in text for word in words):return example,criterion
    return "one small artifact, demonstration or documented practice task related to your goal","Produce one concrete artifact or recorded demonstration and evaluate it against three written success checks"
