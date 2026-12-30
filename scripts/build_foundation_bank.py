#!/usr/bin/env python3
"""기초 과정(f1~f3) 연습 문항 은행을 만든다 → config/question_bank_foundation.json

GED 문항 은행은 B1 이상을 전제로 해 기초 과정 학생에게는 읽을 수조차 없다.
여기 문항은 단계별 영어 수준에 맞춘 짧은 문장만 쓰고, 기초1 수학은 언어가 거의
필요 없는 계산식 위주다. 수학 문항은 check 식을 평가해 정답을 기계적으로 검증한다.
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "config" / "question_bank_foundation.json"

# (단계, 스킬, 문제, [보기], 정답 인덱스, 영어 해설, 한국어 해설)
ENGLISH = [
 ("f1","be-verb","Hello! My name ___ Anna.",["am","is","are","be"],1,"Use 'is' with 'my name'.","'my name'에는 is를 씁니다."),
 ("f1","be-verb","I ___ a student.",["is","are","am","be"],2,"Use 'am' with 'I'.","I에는 am을 씁니다."),
 ("f1","be-verb","They ___ my friends.",["is","am","be","are"],3,"Use 'are' with 'they'.","they에는 are를 씁니다."),
 ("f1","articles","This is ___ apple.",["a","an","the two","some"],1,"Use 'an' before a vowel sound: an apple.","모음 소리 앞에는 an을 씁니다."),
 ("f1","plurals","One book, two ___.",["book","bookes","books","a book"],2,"Add -s for more than one: books.","둘 이상이면 -s를 붙입니다."),
 ("f1","greetings","A: How are you?  B: ___",["I am ten.","I'm fine, thank you.","My name is Tom.","It is a pen."],1,"'How are you?' asks how you feel.","안부를 묻는 말에는 기분을 답합니다."),
 ("f1","questions","A: What is your name?  B: ___",["I am fine.","Yes, I am.","My name is Mai.","It is red."],2,"Answer with your name.","이름을 묻는 말에는 이름을 답합니다."),
 ("f1","numbers","Which word is the number 12?",["two","twenty","ten","twelve"],3,"12 is 'twelve'.","12는 twelve입니다."),
 ("f1","pronouns","This is my mother. ___ is a teacher.",["He","She","It","They"],1,"Use 'she' for a woman.","여성은 she로 받습니다."),
 ("f1","simple-present","I ___ rice every day.",["eat","eats","eating","ate"],0,"With 'I', use the base verb: eat.","I 뒤에는 동사 원형을 씁니다."),
 ("f1","this-that","___ are my shoes.",["This","That","These","It"],2,"Use 'these' for more than one thing near you.","가까이 있는 여러 개는 these입니다."),
 ("f1","vocabulary","Which one is an animal?",["chair","dog","water","school"],1,"A dog is an animal.","dog는 동물입니다."),

 ("f2","present-continuous","Look! The children ___ in the park.",["plays","play","are playing","played"],2,"Something happening now: are playing.","지금 일어나는 일은 are + -ing입니다."),
 ("f2","past-simple","Yesterday I ___ to the market.",["go","goes","going","went"],3,"The past of 'go' is 'went'.","go의 과거형은 went입니다."),
 ("f2","past-simple","She ___ her homework last night.",["finished","finish","finishes","finishing"],0,"'Last night' is the past: finished.","last night은 과거이므로 finished입니다."),
 ("f2","prepositions","The book is ___ the table.",["in","on","at","to"],1,"Things lie 'on' a table.","탁자 위에 있으면 on입니다."),
 ("f2","comparatives","An elephant is ___ than a cat.",["big","biggest","more big","bigger"],3,"Compare two things with -er: bigger.","둘을 비교할 때는 -er을 붙입니다."),
 ("f2","question-words","___ do you live?  — I live in Chiang Mai.",["Who","When","Where","What"],2,"'Where' asks about a place.","장소를 물을 때는 where입니다."),
 ("f2","modals","Fish ___ swim, but they cannot walk.",["can","cannot","must not","are"],0,"'Can' shows ability.","능력을 나타낼 때는 can입니다."),
 ("f2","parts-of-speech","In 'The tall boy runs fast', which word is a verb?",["tall","boy","runs","The"],2,"A verb is an action word: runs.","동사는 동작을 나타내는 말입니다."),
 ("f2","parts-of-speech","In 'She has a red bag', which word is an adjective?",["She","has","bag","red"],3,"An adjective describes a noun: red.","형용사는 명사를 꾸며 줍니다."),
 ("f2","third-person","My brother ___ football every Sunday.",["play","plays","playing","to play"],1,"With he/she/it, add -s: plays.","he/she/it에는 -s를 붙입니다."),
 ("f2","negatives","I ___ like coffee. I like tea.",["am not","not","don't","doesn't"],2,"With 'I', use 'don't' to say no.","I의 부정은 don't입니다."),
 ("f2","vocabulary","The opposite of 'hot' is ___.",["warm","cold","big","fast"],1,"Hot and cold are opposites.","hot의 반대말은 cold입니다."),

 ("f3","present-perfect","I ___ never ___ snow.",["have / seen","has / saw","am / seeing","did / see"],0,"Life experience: have + past participle.","경험은 have + 과거분사로 말합니다."),
 ("f3","conditionals","If it rains tomorrow, we ___ at home.",["stay","stayed","will stay","staying"],2,"If + present, will + verb.","if절이 현재면 주절은 will입니다."),
 ("f3","connectors","I was tired, ___ I went to bed early.",["but","so","because","or"],1,"'So' shows a result.","so는 결과를 나타냅니다."),
 ("f3","connectors","She passed the test ___ she studied every day.",["so","but","because","or"],2,"'Because' gives the reason.","because는 이유를 나타냅니다."),
 ("f3","main-idea","Bees visit flowers to collect food. While they do this, they carry pollen from flower to flower, which helps plants make seeds. — What is the main idea?",["Bees are dangerous.","Bees help plants while they collect food.","Flowers are colorful.","Seeds are small."],1,"The text explains how bees help plants.","꿀벌이 식물을 돕는다는 것이 글의 요지입니다."),
 ("f3","inference","Tom took his umbrella and wore a raincoat when he left the house. — What can you infer?",["It was sunny.","Tom was sick.","It was probably raining.","Tom was late."],2,"Umbrella and raincoat suggest rain.","우산과 비옷으로 비가 온다고 추론할 수 있습니다."),
 ("f3","context-vocab","The river was so wide that we could not see the other side. — 'Wide' means",["very deep","far from one side to the other","very cold","moving fast"],1,"If you cannot see the other side, it is far across.","건너편이 안 보일 만큼 폭이 넓다는 뜻입니다."),
 ("f3","evidence","Claim: Exercise is good for sleep. Which sentence supports it?",["Many people like sports.","People who walk daily fall asleep faster.","Shoes can be expensive.","Sleep is eight hours long."],1,"It gives a fact that links exercise to better sleep.","운동과 수면의 관계를 보여 주는 문장입니다."),
 ("f3","passive","English ___ in many countries.",["speaks","is speaking","is spoken","spoke"],2,"Passive: is + past participle.","수동태는 be + 과거분사입니다."),
 ("f3","relative","The girl ___ sits next to me is from Myanmar.",["who","which","where","what"],0,"Use 'who' for people.","사람을 받는 관계대명사는 who입니다."),
 ("f3","sequence","First, wash the rice. ___, add water and cook it.",["Because","Then","But","Although"],1,"'Then' shows the next step.","then은 다음 순서를 나타냅니다."),
 ("f3","text-structure","A text says 'Dogs are friendly, but cats are quiet.' What is it doing?",["Listing steps","Comparing two things","Telling a story","Giving a cause"],1,"It shows how two things differ.","두 대상을 비교·대조하고 있습니다."),
]

# (단계, 스킬, 문제(en), 문제(ko), 정답값, [오답값…], check 식)  — 정답은 check 로 검증
MATH = [
 ("f1","counting","What number comes after 9?","9 다음 수는?",10,[8,11,19],"9+1"),
 ("f1","addition","3 + 4 = ?","3 + 4 = ?",7,[6,8,12],"3+4"),
 ("f1","addition","8 + 5 = ?","8 + 5 = ?",13,[12,14,3],"8+5"),
 ("f1","subtraction","9 − 3 = ?","9 − 3 = ?",6,[5,7,12],"9-3"),
 ("f1","subtraction","15 − 7 = ?","15 − 7 = ?",8,[7,9,22],"15-7"),
 ("f1","place-value","In the number 47, how many tens are there?","47에서 십의 자리 숫자는?",4,[7,40,11],"47//10"),
 ("f1","addition","20 + 30 = ?","20 + 30 = ?",50,[40,60,23],"20+30"),
 ("f1","addition","46 + 12 = ?","46 + 12 = ?",58,[56,68,34],"46+12"),
 ("f1","subtraction","75 − 20 = ?","75 − 20 = ?",55,[65,45,95],"75-20"),
 ("f1","compare","Which number is the biggest?","가장 큰 수는?",91,[19,79,90],"max(91,19,79,90)"),
 ("f1","counting","5, 10, 15, 20, ___","5, 10, 15, 20, ___",25,[21,30,24],"20+5"),
 ("f1","multiplication","2 × 3 = ?","2 × 3 = ?",6,[5,8,23],"2*3"),

 ("f2","multiplication","7 × 8 = ?","7 × 8 = ?",56,[54,48,63],"7*8"),
 ("f2","multiplication","12 × 5 = ?","12 × 5 = ?",60,[50,65,17],"12*5"),
 ("f2","division","24 ÷ 6 = ?","24 ÷ 6 = ?",4,[3,6,18],"24//6"),
 ("f2","division","35 ÷ 5 = ?","35 ÷ 5 = ?",7,[5,6,30],"35//5"),
 ("f2","remainders","17 ÷ 5 leaves what remainder?","17 ÷ 5 의 나머지는?",2,[3,1,5],"17%5"),
 ("f2","place-value","What is the value of the 6 in 3,642?","3,642에서 6이 나타내는 값은?",600,[6,60,6000],"600"),
 ("f2","addition","358 + 247 = ?","358 + 247 = ?",605,[595,615,505],"358+247"),
 ("f2","subtraction","1,000 − 365 = ?","1,000 − 365 = ?",635,[645,735,535],"1000-365"),
 ("f2","multiplication","23 × 4 = ?","23 × 4 = ?",92,[82,96,27],"23*4"),
 ("f2","word-problem","A box holds 6 eggs. How many eggs are in 9 boxes?","한 상자에 달걀 6개. 9상자면 모두 몇 개?",54,[15,45,63],"6*9"),
 ("f2","word-problem","40 pencils are shared equally by 8 students. How many does each get?","연필 40자루를 8명이 똑같이 나누면 한 명당?",5,[4,6,32],"40//8"),
 ("f2","decimals","Which number is the same as 5 tenths?","5/10와 같은 소수는?","0.5",["0.05","5.0","0.15"],"None"),

 ("f3","exponents","2³ = ?","2³ = ?",8,[6,9,5],"2**3"),
 ("f3","exponents","10² = ?","10² = ?",100,[20,1000,12],"10**2"),
 ("f3","negatives","−3 + 8 = ?","−3 + 8 = ?",5,[-5,11,-11],"-3+8"),
 ("f3","negatives","4 − 9 = ?","4 − 9 = ?",-5,[5,13,-13],"4-9"),
 ("f3","negatives","(−6) × 3 = ?","(−6) × 3 = ?",-18,[18,-9,-3],"-6*3"),
 ("f3","multi-digit","125 × 12 = ?","125 × 12 = ?",1500,[1250,1400,137],"125*12"),
 ("f3","multi-digit","864 ÷ 24 = ?","864 ÷ 24 = ?",36,[34,38,26],"864//24"),
 ("f3","decimals","2.5 + 1.75 = ?","2.5 + 1.75 = ?","4.25",["3.25","4.0","20.0"],"None"),
 ("f3","decimals","0.6 × 0.5 = ?","0.6 × 0.5 = ?","0.3",["3.0","0.03","1.1"],"None"),
 ("f3","fractions","1/2 + 1/4 = ?","1/2 + 1/4 = ?","3/4",["2/6","1/6","2/4"],"None"),
 ("f3","fractions","2/3 × 3/4 = ?","2/3 × 3/4 = ?","1/2",["5/7","6/7","8/9"],"None"),
 ("f3","fractions","Which fraction is equal to 0.25?","0.25와 같은 분수는?","1/4",["1/2","2/5","1/25"],"None"),
]

# 영어 해설(en) → (미얀마어, 태국어). 문항 ID는 영어 문제문으로 만들므로 번역을 고쳐도 복습 기록은 유지된다.
# 원어민 검수 전 초벌 번역이다. 영어 예시 단어는 번역하지 않고 그대로 둔다.
EXPLAIN_L10N = {
 "Use 'is' with 'my name'.": ("'my name' နှင့် is ကို သုံးပါ။", "ใช้ is กับ 'my name'"),
 "Use 'am' with 'I'.": ("I နှင့် am ကို သုံးပါ။", "ใช้ am กับ I"),
 "Use 'are' with 'they'.": ("they နှင့် are ကို သုံးပါ။", "ใช้ are กับ they"),
 "Use 'an' before a vowel sound: an apple.": ("သရသံဖြင့်စသော စကားလုံးရှေ့တွင် an ကို သုံးပါ — an apple။", "ใช้ an หน้าคำที่ขึ้นต้นด้วยเสียงสระ: an apple"),
 "Add -s for more than one: books.": ("တစ်ခုထက်ပိုလျှင် -s ထည့်ပါ — books။", "ถ้ามีมากกว่าหนึ่งให้เติม -s: books"),
 "'How are you?' asks how you feel.": ("'How are you?' သည် နေကောင်းလားဟု မေးခြင်း ဖြစ်ပါသည်။", "'How are you?' เป็นการถามว่าคุณสบายดีไหม"),
 "Answer with your name.": ("သင့်အမည်ဖြင့် ဖြေပါ။", "ตอบด้วยชื่อของคุณ"),
 "12 is 'twelve'.": ("12 သည် twelve ဖြစ်ပါသည်။", "12 คือ twelve"),
 "Use 'she' for a woman.": ("အမျိုးသမီးအတွက် she ကို သုံးပါ။", "ใช้ she แทนผู้หญิง"),
 "With 'I', use the base verb: eat.": ("I နှင့်ဆိုလျှင် ကြိယာမူရင်းပုံစံကို သုံးပါ — eat။", "กับ I ใช้กริยารูปเดิม: eat"),
 "Use 'these' for more than one thing near you.": ("အနီးရှိ ပစ္စည်းတစ်ခုထက်ပိုလျှင် these ကို သုံးပါ။", "ใช้ these กับของหลายชิ้นที่อยู่ใกล้ตัว"),
 "A dog is an animal.": ("dog (ခွေး) သည် တိရစ္ဆာန် ဖြစ်ပါသည်။", "dog (สุนัข) เป็นสัตว์"),
 "Something happening now: are playing.": ("ယခုဖြစ်နေသောအရာအတွက် are + -ing ကို သုံးပါ — are playing။", "สิ่งที่กำลังเกิดขึ้นตอนนี้ใช้ are + -ing: are playing"),
 "The past of 'go' is 'went'.": ("go ၏ အတိတ်ပုံစံမှာ went ဖြစ်ပါသည်။", "รูปอดีตของ go คือ went"),
 "'Last night' is the past: finished.": ("'last night' သည် အတိတ်ဖြစ်သောကြောင့် finished ကို သုံးပါ။", "'last night' เป็นอดีต จึงใช้ finished"),
 "Things lie 'on' a table.": ("စားပွဲပေါ်တွင် ရှိလျှင် on ကို သုံးပါ။", "ของที่อยู่บนโต๊ะใช้ on"),
 "Compare two things with -er: bigger.": ("နှစ်ခုကို နှိုင်းယှဉ်လျှင် -er ထည့်ပါ — bigger။", "เปรียบเทียบสองสิ่งให้เติม -er: bigger"),
 "'Where' asks about a place.": ("နေရာကို မေးလျှင် where ကို သုံးပါ။", "where ใช้ถามถึงสถานที่"),
 "'Can' shows ability.": ("can သည် လုပ်နိုင်စွမ်းကို ပြပါသည်။", "can แสดงความสามารถ"),
 "A verb is an action word: runs.": ("ကြိယာသည် လုပ်ဆောင်ချက်ကို ပြသော စကားလုံး ဖြစ်ပါသည် — runs။", "คำกริยาคือคำที่แสดงการกระทำ: runs"),
 "An adjective describes a noun: red.": ("နာမဝိသေသနသည် နာမ်ကို ဖော်ပြပါသည် — red။", "คำคุณศัพท์ใช้ขยายคำนาม: red"),
 "With he/she/it, add -s: plays.": ("he/she/it နှင့်ဆိုလျှင် -s ထည့်ပါ — plays။", "กับ he/she/it ให้เติม -s: plays"),
 "With 'I', use 'don't' to say no.": ("I နှင့် အငြင်းဝါကျတွင် don't ကို သုံးပါ။", "กับ I ใช้ don't ในประโยคปฏิเสธ"),
 "Hot and cold are opposites.": ("hot (ပူ) နှင့် cold (အေး) သည် ဆန့်ကျင်ဘက် ဖြစ်ပါသည်။", "hot (ร้อน) กับ cold (เย็น) เป็นคำตรงข้ามกัน"),
 "Life experience: have + past participle.": ("အတွေ့အကြုံကို ပြောလျှင် have + past participle ကို သုံးပါ။", "พูดถึงประสบการณ์ใช้ have + past participle"),
 "If + present, will + verb.": ("if ဝါကျတွင် ပစ္စုပ္ပန်ကာလ၊ ပင်မဝါကျတွင် will + ကြိယာ ကို သုံးပါ။", "ประโยค if ใช้ปัจจุบันกาล ประโยคหลักใช้ will + กริยา"),
 "'So' shows a result.": ("so သည် ရလဒ်ကို ပြပါသည်။", "so แสดงผลลัพธ์"),
 "'Because' gives the reason.": ("because သည် အကြောင်းရင်းကို ပြပါသည်။", "because บอกเหตุผล"),
 "The text explains how bees help plants.": ("ဤစာသည် ပျားများက အပင်များကို မည်သို့ကူညီသည်ကို ရှင်းပြထားပါသည်။", "บทอ่านอธิบายว่าผึ้งช่วยพืชอย่างไร"),
 "Umbrella and raincoat suggest rain.": ("ထီးနှင့် မိုးကာအင်္ကျီကြောင့် မိုးရွာနေသည်ဟု ကောက်ချက်ဆွဲနိုင်ပါသည်။", "ร่มและเสื้อกันฝนบอกเป็นนัยว่าฝนตก"),
 "If you cannot see the other side, it is far across.": ("တစ်ဖက်ကမ်းကို မမြင်ရလျှင် တစ်ဖက်မှတစ်ဖက်သို့ ဝေးသည်ဟု ဆိုလိုပါသည်။", "ถ้ามองไม่เห็นอีกฝั่ง แสดงว่าจากฝั่งหนึ่งไปอีกฝั่งหนึ่งไกลมาก"),
 "It gives a fact that links exercise to better sleep.": ("လေ့ကျင့်ခန်းနှင့် အိပ်စက်ခြင်း ဆက်စပ်ပုံကို ပြသော အချက်အလက် ဖြစ်ပါသည်။", "ประโยคนี้ให้ข้อเท็จจริงที่เชื่อมโยงการออกกำลังกายกับการนอนหลับที่ดีขึ้น"),
 "Passive: is + past participle.": ("ကံပြုဝါကျ (passive) သည် is + past participle ဖြစ်ပါသည်။", "ประโยคกรรมวาจก (passive) ใช้ is + past participle"),
 "Use 'who' for people.": ("လူအတွက် who ကို သုံးပါ။", "ใช้ who กับคน"),
 "'Then' shows the next step.": ("then သည် နောက်အဆင့်ကို ပြပါသည်။", "then แสดงขั้นตอนถัดไป"),
 "It shows how two things differ.": ("အရာနှစ်ခု မည်သို့ကွာခြားသည်ကို ပြထားပါသည်။", "ข้อความนี้แสดงว่าสองสิ่งต่างกันอย่างไร"),
}

# 수학 문장제(en) → (미얀마어, 태국어). 식만 있는 문제는 번역이 필요 없다.
STEM_L10N = {
 "What number comes after 9?": ("9 ပြီးလျှင် မည်သည့်ဂဏန်း လာသနည်း?", "ตัวเลขใดอยู่ถัดจาก 9?"),
 "In the number 47, how many tens are there?": ("47 တွင် ဆယ်စု ဘယ်နှစ်ခု ရှိသနည်း?", "ในจำนวน 47 เลขหลักสิบคือเลขอะไร?"),
 "Which number is the biggest?": ("မည်သည့်ဂဏန်းက အကြီးဆုံးလဲ?", "จำนวนใดมากที่สุด?"),
 "17 ÷ 5 leaves what remainder?": ("17 ÷ 5 ၏ အကြွင်းသည် မည်မျှနည်း?", "17 ÷ 5 เหลือเศษเท่าไร?"),
 "What is the value of the 6 in 3,642?": ("3,642 တွင် 6 ၏ တန်ဖိုးသည် မည်မျှနည်း?", "ใน 3,642 เลข 6 มีค่าเท่าไร?"),
 "A box holds 6 eggs. How many eggs are in 9 boxes?": ("သေတ္တာတစ်လုံးတွင် ကြက်ဥ 6 လုံး ပါသည်။ သေတ္တာ 9 လုံးတွင် ကြက်ဥ မည်မျှ ရှိသနည်း?", "กล่องหนึ่งมีไข่ 6 ฟอง 9 กล่องมีไข่กี่ฟอง?"),
 "40 pencils are shared equally by 8 students. How many does each get?": ("ခဲတံ 40 ကို ကျောင်းသား 8 ယောက် အညီအမျှ ခွဲဝေလျှင် တစ်ယောက်လျှင် မည်မျှ ရသနည်း?", "ดินสอ 40 แท่ง แบ่งให้นักเรียน 8 คนเท่า ๆ กัน แต่ละคนได้กี่แท่ง?"),
 "Which number is the same as 5 tenths?": ("5/10 နှင့် တူညီသော ဒသမကိန်းသည် မည်သည်နည်း?", "ทศนิยมใดเท่ากับ 5/10?"),
 "Which fraction is equal to 0.25?": ("0.25 နှင့် တူညီသော အပိုင်းဂဏန်းသည် မည်သည်နည်း?", "เศษส่วนใดเท่ากับ 0.25?"),
}


def main():
    qs = []
    for stage, skill, stem, choices, ans, ex_en, ex_ko in ENGLISH:
        assert len(set(choices)) == 4, stem
        qs.append({
            "subject": "rla", "stage": stage, "skill_tag": f"foundation-{skill}",
            "difficulty": {"f1": 1, "f2": 1, "f3": 2}[stage], "format": "mc", "purpose": "practice",
            "stem_i18n": {"en": stem},
            "choices": [{"id": "abcd"[i], "text_i18n": {"en": c}} for i, c in enumerate(choices)],
            "answer": {"choice": "abcd"[ans]},
            "explanation_i18n": {"en": ex_en, "ko": ex_ko,
                                 "my": EXPLAIN_L10N[ex_en][0], "th": EXPLAIN_L10N[ex_en][1]},
        })
    for n, (stage, skill, en, ko, right, wrong, check) in enumerate(MATH):
        assert en in STEM_L10N or not any(c.isalpha() for c in en.replace("×", "")), f"문장제 번역 누락: {en}"
        if check != "None":
            assert eval(check) == right, (en, eval(check), right)   # 정답 기계 검증
        opts = [right] + list(wrong)
        assert len(set(map(str, opts))) == 4, en
        k = n % 4                      # 정답 위치를 고르게 돌린다
        opts = opts[1:1 + k] + [right] + opts[1 + k:]
        text = [str(o).replace("-", "−") if isinstance(o, int) else str(o) for o in opts]
        qs.append({
            "subject": "math", "stage": stage, "skill_tag": f"foundation-{skill}",
            "difficulty": 1, "format": "mc", "purpose": "practice",
            # 문장제는 모국어로도 보여 준다. 식만 있는 문제(3 + 4 = ?)는 영어와 같다
            "stem_i18n": {"en": en, "ko": ko,
                          "my": STEM_L10N.get(en, (en, en))[0], "th": STEM_L10N.get(en, (en, en))[1]},
            "choices": [{"id": "abcd"[i], "text_i18n": {"en": c}} for i, c in enumerate(text)],
            "answer": {"choice": "abcd"[k]},
            "explanation_i18n": {"en": f"The answer is {text[k]}.", "ko": f"정답은 {text[k]}입니다.",
                                 "my": f"အဖြေမှာ {text[k]} ဖြစ်ပါသည်။", "th": f"คำตอบคือ {text[k]}"},
        })
    OUT.write_text(json.dumps({"_comment": "기초 과정(f1~f3) 연습 문항. scripts/build_foundation_bank.py 로 생성.",
                               "questions": qs}, ensure_ascii=False, indent=1), encoding="utf-8")
    by = {}
    for q in qs:
        by[(q["stage"], q["subject"])] = by.get((q["stage"], q["subject"]), 0) + 1
    pos = {}
    for q in qs:
        pos[q["answer"]["choice"]] = pos.get(q["answer"]["choice"], 0) + 1
    print(len(qs), "문항 →", OUT.relative_to(ROOT))
    print("단계·과목별:", by)
    print("정답 위치 분포:", dict(sorted(pos.items())))


if __name__ == "__main__":
    main()
