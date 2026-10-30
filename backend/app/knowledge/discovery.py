"""Curated discovery signals and relevance. Values: direct=1, strong=.7, weak=.4.
All scenario/direction relationships live here, never in frontend keyword matching.
"""
AREAS = [
("technology","Technology and computing"),("business","Business and entrepreneurship"),
("marketing","Marketing and consumer behavior"),("design","Design and creativity"),
("research","Research and science"),("communication","Communication and media"),
("finance","Finance and economics"),("education","Education and teaching"),
("management","Management and leadership"),("social","Social impact and community"),
("health","Health and wellbeing"),("environment","Environment and sustainability"),
("other","Other / custom interest"),("unsure","I'm not sure yet")]
ACTIVITIES = [
("solve","Solving challenging problems"),("create","Creating designs, visuals or content"),
("people","Understanding people and their behavior"),("analyze","Analyzing data or information"),
("investigate","Researching and investigating questions"),("build","Building or making something practical"),
("teach","Teaching or explaining ideas"),("organize","Organizing events or coordinating people"),
("persuade","Communicating, presenting or persuading"),("venture","Exploring business or product ideas"),
("write","Writing stories, articles or reports"),("help","Helping people solve real-life problems")]
WORK_STYLES = [("independent","Working independently and figuring things out"),
("collaborative","Collaborating and exchanging ideas"),("organizing","Organizing people and coordinating tasks"),
("creative","Exploring creative possibilities"),("analytical","Analyzing and solving complex problems"),
("practical","Building or doing practical things"),("unsure","Not sure yet")]
SCENARIOS = [
("product","The struggling product","A product gets many visitors but very few buyers. You want to investigate why.","opportunity"),
("app","The frustrating app","People find an app confusing. You want to understand the problem and improve its design.","direction"),
("discovery","The unexpected discovery","You find an unusual pattern in a dataset and want to investigate its cause.","experiment"),
("launch","The new product launch","A new product needs attention. You want to plan how to introduce it to people.","progress"),
("venture","The business idea","You notice a recurring problem and want to create a service to solve it.","leaf"),
("community","The community challenge","A community faces a recurring problem. You want to investigate its causes and find solutions.","opportunity"),
("learning","The learning challenge","People struggle to understand a difficult topic. You want to find a better way to teach it.","direction"),
("team","The team challenge","A group has talented people but struggles to work together. You want to organize the work and improve collaboration.","overview")]
# name: (topics by relevance, scenarios by relevance, activities by relevance, work styles by relevance)
SIGNALS = {
"AI / Machine Learning": ({"technology":1,"research":.7,"mathematics":1},{"discovery":1,"app":.4,"product":.7},{"analyze":1,"investigate":1,"solve":1,"build":.7},{"analytical":1,"independent":.7,"collaborative":.4}),
"Software Engineering": ({"technology":1,"design":.4},{"app":.7,"venture":.7,"discovery":.4},{"build":1,"solve":1,"analyze":.7,"create":.4},{"practical":1,"analytical":1,"collaborative":.7}),
"Marketing": ({"marketing":1,"business":.7,"communication":.7,"design":.4},{"product":1,"launch":1,"venture":.7,"app":.4},{"people":1,"persuade":1,"analyze":.7,"create":.7,"venture":.7},{"creative":1,"collaborative":.7,"analytical":.7}),
"Entrepreneurship": ({"business":1,"management":.7,"marketing":.7,"technology":.4},{"venture":1,"product":.7,"launch":.7,"team":.4},{"venture":1,"solve":.7,"build":.7,"persuade":.7},{"independent":1,"collaborative":.7,"practical":.7}),
"Media": ({"communication":1,"design":.7,"social":.4},{"launch":1,"community":.7,"learning":.4},{"write":1,"persuade":1,"create":.7,"investigate":.7},{"creative":1,"independent":.7,"collaborative":.7}),
"Language & Publishing": ({"communication":1,"languages":1,"education":.4},{"learning":.7,"launch":.4},{"write":1,"create":.7,"teach":.4},{"independent":1,"creative":.7,"analytical":.4}),
"Design": ({"design":1,"technology":.4,"communication":.7},{"app":1,"launch":.7,"product":.7},{"create":1,"people":1,"build":.7,"investigate":.7},{"creative":1,"practical":.7,"collaborative":.7}),
"Arts & Cultural Practice": ({"design":1,"culture":1,"communication":.7},{"launch":.7,"community":.4,"learning":.4},{"create":1,"write":.7,"organize":.7},{"creative":1,"practical":.7,"collaborative":.7}),
"Academic Research": ({"research":1,"communication":.4,"science":1},{"discovery":1,"community":.7,"learning":.7},{"investigate":1,"analyze":1,"write":.7},{"analytical":1,"independent":1,"collaborative":.4}),
"Quantitative & Social Inquiry": ({"research":1,"social":.7,"mathematics":1},{"discovery":1,"community":1,"product":.7},{"investigate":1,"analyze":1,"people":.7},{"analytical":1,"independent":.7,"collaborative":.7}),
"Financial Analysis": ({"finance":1,"business":.7,"mathematics":.7},{"product":.7,"discovery":.7,"venture":.4},{"analyze":1,"solve":.7,"investigate":.7},{"analytical":1,"independent":.7}),
"Accounting & Assurance": ({"finance":1,"business":.7,"management":.4},{"product":.4,"team":.7,"discovery":.4},{"analyze":1,"organize":.7,"solve":.7},{"analytical":1,"organizing":.7,"independent":.7}),
"Teaching": ({"education":1,"communication":.7,"social":.7},{"learning":1,"community":.7,"team":.4},{"teach":1,"help":1,"people":.7,"persuade":.4},{"collaborative":1,"creative":.7,"practical":.4}),
"Learning Design": ({"education":1,"design":.7,"technology":.7},{"learning":1,"app":.7,"discovery":.4},{"teach":1,"create":1,"people":.7,"investigate":.7},{"creative":1,"analytical":.7,"collaborative":.7}),
"Development Work": ({"social":1,"environment":.7,"education":.4},{"community":1,"team":.7,"learning":.7},{"help":1,"people":1,"organize":.7,"investigate":.7},{"collaborative":1,"practical":.7,"organizing":.7}),
"Policy & Public Service": ({"social":1,"research":.7,"management":.7},{"community":1,"discovery":.7,"team":.7},{"investigate":1,"write":1,"analyze":.7,"help":.7},{"analytical":1,"collaborative":.7,"organizing":.7}),
"Public Health": ({"health":1,"research":.7,"biology":1,"social":.7},{"community":1,"discovery":1,"learning":.4},{"help":1,"investigate":1,"analyze":.7,"persuade":.7},{"analytical":1,"collaborative":.7}),
"Health Services & Wellbeing": ({"health":1,"social":.7,"management":.7},{"community":1,"team":.7,"learning":.7},{"help":1,"people":1,"organize":.7},{"collaborative":1,"organizing":1,"practical":.7}),
"Biological Research": ({"biology":1,"research":1,"health":.7,"environment":.7},{"discovery":1,"community":.4},{"investigate":1,"analyze":1,"build":.4},{"analytical":1,"practical":.7,"independent":.7}),
"Biotechnology & Science Communication": ({"biology":1,"research":1,"technology":.7,"communication":.7},{"discovery":1,"launch":.7,"learning":.7},{"investigate":1,"write":1,"teach":.7,"create":.7},{"analytical":1,"creative":.7,"collaborative":.7}),
"Product & Systems Engineering": ({"technology":1,"physics":1,"management":.7},{"app":.4,"team":.7,"venture":.7,"discovery":.7},{"build":1,"solve":1,"analyze":.7,"organize":.7},{"practical":1,"analytical":1,"collaborative":.7}),
"Built Environment": ({"design":1,"environment":1,"physics":.7,"social":.7},{"community":1,"app":.4,"venture":.4},{"build":1,"create":1,"solve":.7,"help":.7},{"practical":1,"creative":.7,"analytical":.7}),
"Sustainability": ({"environment":1,"research":.7,"social":.7},{"community":1,"discovery":.7,"product":.4},{"investigate":1,"analyze":.7,"help":.7,"write":.7},{"analytical":1,"collaborative":.7,"practical":.7}),
"Agriculture & Food Systems": ({"environment":1,"biology":1,"business":.7},{"community":1,"venture":.7,"discovery":.7},{"build":1,"investigate":1,"organize":.7},{"practical":1,"analytical":.7,"collaborative":.7}),
"Legal Studies": ({"social":1,"communication":.7,"research":.7},{"community":1,"discovery":.4},{"investigate":1,"write":1,"persuade":.7},{"analytical":1,"independent":1}),
"Governance & Compliance": ({"management":1,"business":.7,"social":.7},{"team":1,"community":.7,"product":.4},{"organize":1,"investigate":1,"analyze":.7},{"organizing":1,"analytical":1,"collaborative":.7}),
"Tourism & Hospitality": ({"culture":1,"communication":1,"business":.7},{"community":.7,"team":.7,"launch":.4},{"people":1,"help":1,"organize":.7},{"collaborative":1,"practical":1,"organizing":.7}),
"Event Management": ({"management":1,"communication":.7,"design":.7},{"team":1,"launch":1,"community":.7},{"organize":1,"persuade":.7,"create":.7},{"organizing":1,"collaborative":1,"practical":.7}),
"Product Management": ({"management":1,"business":1,"technology":.7,"design":.7,"marketing":.7},{"app":1,"product":1,"venture":1,"launch":.7,"team":.7},{"people":1,"venture":1,"solve":.7,"organize":.7,"analyze":.7},{"collaborative":1,"analytical":.7,"organizing":.7}),
"Organizational Management": ({"management":1,"business":.7,"social":.4},{"team":1,"community":.7,"venture":.4},{"organize":1,"people":1,"help":.7},{"organizing":1,"collaborative":1,"independent":.4}),
}
TOPIC_ALIASES = {
"programming":"technology","python":"technology","java":"technology","react":"technology","coding":"technology","computer science":"technology","computing":"technology",
"entrepreneurship":"business","innovation":"business","product strategy":"management","product management":"management","leadership":"management",
"consumer behavior":"marketing","customer behavior":"marketing","ui":"design","ux":"design","creativity":"design","creative":"design","drawing":"design","visual arts":"design",
"writing":"communication","media":"communication","journalism":"communication","storytelling":"communication","languages":"languages","literature":"communication",
"teaching":"education","helping people":"social","community":"social","society":"social","economics":"finance","numbers":"mathematics","math":"mathematics","maths":"mathematics","statistics":"mathematics",
"science":"research","chemistry":"research","biology":"biology","nature":"environment","sustainability":"environment","wellbeing":"health","healthcare":"health","building":"physics","engineering":"physics","people":"social","understanding people":"marketing"
}
SKILL_CATEGORIES = {
"Technical":["python","programming","html","debugging"],"Analytical":["data analysis","statistics","critical thinking","numeracy"],
"Creative":["design","visual arts","creative practice"],"Communication":["communication","writing","editing","languages"],
"Organizational":["planning","organization","attention to detail"],"Business":["budgeting","accounting","spreadsheets"],
"Research":["research","academic writing","observation"],"Practical":["teaching","creative practice","empathy"]}
EXPERIENCES=[("projects","Personal or academic projects"),("competitions","Competitions and hackathons"),("clubs","Clubs and extracurricular activities"),("volunteering","Volunteering and community work"),("work","Internships or part-time work"),("research","Research or publications"),("business","Freelancing or entrepreneurship"),("creative","Personal creative activities")]
EXPERIENCE_RELEVANCE = {
"projects":["Technology","Engineering","Research","Creative"],"competitions":["Technology","Business","Engineering"],
"clubs":["Communication","Education","Management","Hospitality & Events"],"volunteering":["Social Impact","Education","Health","Environment"],
"work":["Business","Finance","Management","Hospitality & Events"],"research":["Research","Life Sciences","Health","Environment"],
"business":["Business","Management","Finance"],"creative":["Creative","Communication","Education"]}


def discovery_options():
    return {"areas":[{"id":i,"label":l} for i,l in AREAS],"activities":[{"id":i,"label":l} for i,l in ACTIVITIES],
        "work_styles":[{"id":i,"label":l} for i,l in WORK_STYLES],"scenarios":[{"id":i,"title":t,"description":d,"icon":icon} for i,t,d,icon in SCENARIOS],
        "skill_categories":SKILL_CATEGORIES,"experiences":[{"id":i,"label":l} for i,l in EXPERIENCES]}
