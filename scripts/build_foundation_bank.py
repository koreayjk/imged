#!/usr/bin/env python3
"""기초 과정(f1~f3) 연습 문항 은행을 만든다 → config/question_bank_foundation.json
(앱이 읽는 app/src/data/question_bank_foundation.json 에도 같은 내용을 쓴다)

GED 문항 은행은 B1 이상을 전제로 해 기초 과정 학생에게는 읽을 수조차 없다.
여기 문항은 단계별 영어 수준에 맞춘 짧은 문장만 쓰고, 기초1 수학은 언어가 거의
필요 없는 계산식 위주다. 수학 문항은 check 식을 평가해 정답을 기계적으로 검증한다.
"""
import json
import re
from decimal import Decimal
from fractions import Fraction as F
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "config" / "question_bank_foundation.json"
APP_OUT = ROOT / "app" / "src" / "data" / "question_bank_foundation.json"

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

# ─────────────────────────────────────────────────────────────────────────────
# 2차 확장 문항. 형식이 위와 다르다: 정답과 오답을 따로 적으면 스크립트가 정답 위치를 고르게 돌린다.
# 해설은 RULES 의 키(같은 문법 규칙을 여러 문항이 함께 쓴다)이거나 (en, ko, my, th) 튜플이다.
# 미얀마어·태국어는 원어민 검수 전 초벌 번역이다.

RULES = {
 "be-is": ("Use 'is' with he, she, it.", "he, she, it에는 is를 씁니다.", "he, she, it နှင့် is ကို သုံးပါ။", "ใช้ is กับ he, she, it"),
 "be-are": ("Use 'are' with we, you, they.", "we, you, they에는 are를 씁니다.", "we, you, they နှင့် are ကို သုံးပါ။", "ใช้ are กับ we, you, they"),
 "have": ("Use 'have' with I, you, we, they.", "I, you, we, they에는 have를 씁니다.", "I, you, we, they နှင့် have ကို သုံးပါ။", "ใช้ have กับ I, you, we, they"),
 "has": ("Use 'has' with he, she, it.", "he, she, it에는 has를 씁니다.", "he, she, it နှင့် has ကို သုံးပါ။", "ใช้ has กับ he, she, it"),
 "art-a": ("Use 'a' before a consonant sound: a dog.", "자음 소리 앞에는 a를 씁니다: a dog.", "ဗျည်းသံဖြင့်စသော စကားလုံးရှေ့တွင် a ကို သုံးပါ — a dog။", "ใช้ a หน้าคำที่ขึ้นต้นด้วยเสียงพยัญชนะ: a dog"),
 "art-an": ("Use 'an' before a vowel sound (a, e, i, o, u): an orange.", "모음 소리(a, e, i, o, u) 앞에는 an을 씁니다: an orange.", "သရသံ (a, e, i, o, u) ဖြင့်စသော စကားလုံးရှေ့တွင် an ကို သုံးပါ — an orange။", "ใช้ an หน้าคำที่ขึ้นต้นด้วยเสียงสระ (a, e, i, o, u): an orange"),
 "plural-s": ("Add -s for more than one: cats.", "둘 이상이면 -s를 붙입니다: cats.", "တစ်ခုထက်ပိုလျှင် -s ထည့်ပါ — cats။", "ถ้ามีมากกว่าหนึ่งให้เติม -s: cats"),
 "plural-es": ("Words ending in -x, -s, -ch, -sh take -es: boxes.", "-x, -s, -ch, -sh로 끝나는 말에는 -es를 붙입니다: boxes.", "-x, -s, -ch, -sh ဖြင့်ဆုံးသော စကားလုံးများတွင် -es ထည့်ပါ — boxes။", "คำที่ลงท้ายด้วย -x, -s, -ch, -sh ให้เติม -es: boxes"),
 "plural-irreg": ("Some plurals are irregular: child → children.", "불규칙 복수형입니다: child → children.", "အချို့ ဗဟုဝုစ်ပုံစံများသည် ပုံမှန်မဟုတ်ပါ — child → children။", "คำนามพหูพจน์บางคำไม่เป็นไปตามกฎ: child → children"),
 "pron-he": ("Use 'he' for a man or a boy.", "남성은 he로 받습니다.", "အမျိုးသား သို့မဟုတ် ယောက်ျားလေးအတွက် he ကို သုံးပါ။", "ใช้ he แทนผู้ชายหรือเด็กผู้ชาย"),
 "pron-they": ("Use 'they' for more than one person.", "두 사람 이상은 they로 받습니다.", "လူတစ်ယောက်ထက်ပိုလျှင် they ကို သုံးပါ။", "ใช้ they แทนคนมากกว่าหนึ่งคน"),
 "sp-base": ("With I, you, we, they, use the base verb: go.", "I, you, we, they 뒤에는 동사 원형을 씁니다: go.", "I, you, we, they နှင့်ဆိုလျှင် ကြိယာမူရင်းပုံစံကို သုံးပါ — go။", "กับ I, you, we, they ใช้กริยารูปเดิม: go"),
 "short-do": ("Answer 'Do you …?' with 'Yes, I do' or 'No, I don't'.", "'Do you …?'에는 'Yes, I do' 또는 'No, I don't'로 답합니다.", "'Do you …?' မေးခွန်းကို 'Yes, I do' သို့မဟုတ် 'No, I don't' ဖြင့် ဖြေပါ။", "ตอบคำถาม 'Do you …?' ด้วย 'Yes, I do' หรือ 'No, I don't'"),
 "there-is": ("Use 'there is' for one thing.", "하나일 때는 there is를 씁니다.", "အရာတစ်ခုအတွက် there is ကို သုံးပါ။", "ใช้ there is กับของหนึ่งสิ่ง"),
 "there-are": ("Use 'there are' for more than one thing.", "둘 이상일 때는 there are를 씁니다.", "အရာတစ်ခုထက်ပိုလျှင် there are ကို သုံးပါ။", "ใช้ there are กับของมากกว่าหนึ่งสิ่ง"),
 "prep-in": ("Use 'in' for inside something: in water.", "무엇의 안에 있을 때는 in을 씁니다: in water.", "တစ်စုံတစ်ခု၏ အထဲတွင်ရှိလျှင် in ကို သုံးပါ — in water။", "ใช้ in เมื่ออยู่ข้างในสิ่งใดสิ่งหนึ่ง: in water"),
 "prep-under": ("'Under' means below something.", "under는 '~의 아래에'라는 뜻입니다.", "under သည် တစ်စုံတစ်ခု၏ အောက်တွင်ဟု အဓိပ္ပာယ်ရပါသည်။", "under หมายถึง อยู่ใต้สิ่งใดสิ่งหนึ่ง"),
 "pc": ("For something happening now, use am/is/are + -ing.", "지금 일어나는 일은 am/is/are + -ing로 말합니다.", "ယခုဖြစ်နေသောအရာအတွက် am/is/are + -ing ကို သုံးပါ။", "สิ่งที่กำลังเกิดขึ้นตอนนี้ใช้ am/is/are + -ing"),
 "past-ed": ("For the past, add -ed to regular verbs: played.", "규칙 동사의 과거형은 -ed를 붙입니다: played.", "ပုံမှန်ကြိယာများ၏ အတိတ်ပုံစံတွင် -ed ထည့်ပါ — played။", "กริยาปกติในอดีตให้เติม -ed: played"),
 "past-irreg": ("Some past forms are irregular: see → saw, eat → ate.", "불규칙 과거형입니다: see → saw, eat → ate.", "အချို့ အတိတ်ပုံစံများသည် ပုံမှန်မဟုတ်ပါ — see → saw, eat → ate။", "กริยาบางคำมีรูปอดีตไม่ปกติ: see → saw, eat → ate"),
 "past-neg": ("In the past, use 'did not' + base verb.", "과거 부정은 did not + 동사 원형입니다.", "အတိတ်ကာလ အငြင်းဝါကျတွင် did not + ကြိယာမူရင်းပုံစံ ကို သုံးပါ။", "ประโยคปฏิเสธในอดีตใช้ did not + กริยารูปเดิม"),
 "past-q": ("Past questions start with 'Did'.", "과거 의문문은 Did로 시작합니다.", "အတိတ်ကာလ မေးခွန်းများကို Did ဖြင့် စပါ။", "คำถามในอดีตขึ้นต้นด้วย Did"),
 "time-at": ("Use 'at' with clock times: at 8 o'clock.", "시각 앞에는 at을 씁니다: at 8 o'clock.", "နာရီအချိန်နှင့် at ကို သုံးပါ — at 8 o'clock။", "ใช้ at กับเวลาบนนาฬิกา: at 8 o'clock"),
 "time-on": ("Use 'on' with days: on Monday.", "요일 앞에는 on을 씁니다: on Monday.", "နေ့ရက်များနှင့် on ကို သုံးပါ — on Monday။", "ใช้ on กับวัน: on Monday"),
 "time-in": ("Use 'in' with months and years: in May.", "달과 연도 앞에는 in을 씁니다: in May.", "လနှင့် နှစ်များနှင့် in ကို သုံးပါ — in May။", "ใช้ in กับเดือนและปี: in May"),
 "comp-er": ("To compare two things, use -er + than: cheaper than.", "둘을 비교할 때는 -er + than을 씁니다: cheaper than.", "နှစ်ခုကို နှိုင်းယှဉ်လျှင် -er + than ကို သုံးပါ — cheaper than။", "เปรียบเทียบสองสิ่งใช้ -er + than: cheaper than"),
 "superl": ("For the top of a group, use the + -est: the highest.", "여럿 중 으뜸은 the + -est로 말합니다: the highest.", "အုပ်စုတစ်ခုတွင် အသာဆုံးအတွက် the + -est ကို သုံးပါ — the highest။", "สิ่งที่เป็นที่สุดในกลุ่มใช้ the + -est: the highest"),
 "comp-more": ("Long adjectives use 'more': more interesting.", "긴 형용사는 more를 씁니다: more interesting.", "ရှည်သော နာမဝိသေသနများတွင် more ကို သုံးပါ — more interesting။", "คำคุณศัพท์ยาวใช้ more: more interesting"),
 "must": ("'Must' shows that something is necessary.", "must는 반드시 해야 함을 나타냅니다.", "must သည် မဖြစ်မနေ လုပ်ရမည်ကို ပြပါသည်။", "must แสดงว่าสิ่งนั้นจำเป็นต้องทำ"),
 "should": ("'Should' gives advice.", "should는 충고할 때 씁니다.", "should သည် အကြံပေးရာတွင် သုံးပါသည်။", "should ใช้ให้คำแนะนำ"),
 "pos-noun": ("A noun names a person, animal, place or thing: dog.", "명사는 사람·동물·장소·사물의 이름입니다: dog.", "နာမ်သည် လူ၊ တိရစ္ဆာန်၊ နေရာ သို့မဟုတ် အရာဝတ္ထု၏ အမည် ဖြစ်ပါသည် — dog။", "คำนามคือชื่อของคน สัตว์ สถานที่ หรือสิ่งของ: dog"),
 "pos-adv": ("An adverb tells how an action happens: beautifully.", "부사는 동작이 어떻게 일어나는지 나타냅니다: beautifully.", "ကြိယာဝိသေသနသည် လုပ်ဆောင်ချက် မည်သို့ဖြစ်သည်ကို ပြပါသည် — beautifully။", "คำกริยาวิเศษณ์บอกว่าการกระทำเกิดขึ้นอย่างไร: beautifully"),
 "pos-prep": ("A preposition shows place or time: on, in, at, under.", "전치사는 장소나 시간을 나타냅니다: on, in, at, under.", "ဝိဘတ် (preposition) သည် နေရာ သို့မဟုတ် အချိန်ကို ပြပါသည် — on, in, at, under။", "คำบุพบทบอกสถานที่หรือเวลา: on, in, at, under"),
 "third-s": ("With he, she, it, add -s or -es to the verb: goes.", "he, she, it에는 동사에 -s나 -es를 붙입니다: goes.", "he, she, it နှင့်ဆိုလျှင် ကြိယာတွင် -s သို့မဟုတ် -es ထည့်ပါ — goes။", "กับ he, she, it ให้เติม -s หรือ -es ที่กริยา: goes"),
 "third-neg": ("With he, she, it, use 'does not' + base verb.", "he, she, it의 부정은 does not + 동사 원형입니다.", "he, she, it နှင့် အငြင်းဝါကျတွင် does not + ကြိယာမူရင်းပုံစံ ကို သုံးပါ။", "กับ he, she, it ในประโยคปฏิเสธใช้ does not + กริยารูปเดิม"),
 "will": ("Use 'will' + base verb for the future.", "미래는 will + 동사 원형으로 말합니다.", "အနာဂတ်အတွက် will + ကြိယာမူရင်းပုံစံ ကို သုံးပါ။", "พูดถึงอนาคตใช้ will + กริยารูปเดิม"),
 "going-to": ("Use 'be going to' for something you expect to happen soon.", "곧 일어날 것 같은 일은 be going to로 말합니다.", "မကြာမီဖြစ်မည်ဟု ထင်ရသောအရာအတွက် be going to ကို သုံးပါ။", "สิ่งที่คาดว่าจะเกิดขึ้นเร็ว ๆ นี้ใช้ be going to"),
 "many": ("Use 'many' with things you can count: apples.", "셀 수 있는 것에는 many를 씁니다: apples.", "ရေတွက်နိုင်သောအရာများနှင့် many ကို သုံးပါ — apples။", "ใช้ many กับสิ่งที่นับได้: apples"),
 "much": ("Use 'much' with things you cannot count: water.", "셀 수 없는 것에는 much를 씁니다: water.", "ရေတွက်၍မရသောအရာများနှင့် much ကို သုံးပါ — water။", "ใช้ much กับสิ่งที่นับไม่ได้: water"),
 "always": ("'Always' means every time.", "always는 '항상'이라는 뜻입니다.", "always သည် အမြဲတမ်းဟု အဓိပ္ပာယ်ရပါသည်။", "always หมายถึง ทุกครั้ง เสมอ"),
 "obj": ("After a verb, use me, him, her, us, them.", "동사 뒤에는 me, him, her, us, them을 씁니다.", "ကြိယာနောက်တွင် me, him, her, us, them ကို သုံးပါ။", "หลังคำกริยาใช้ me, him, her, us, them"),
 "pp-cont": ("For something that started in the past and continues now, use have/has + past participle.", "과거에 시작해 지금도 계속되는 일은 have/has + 과거분사로 말합니다.", "အတိတ်တွင်စ၍ ယခုထိ ဆက်ဖြစ်နေသောအရာအတွက် have/has + past participle ကို သုံးပါ။", "สิ่งที่เริ่มในอดีตและยังดำเนินอยู่ใช้ have/has + past participle"),
 "pp-ever": ("With 'ever', use have + past participle: been.", "ever와 함께 경험을 물을 때는 have + 과거분사를 씁니다: been.", "ever နှင့် အတွေ့အကြုံကို မေးလျှင် have + past participle ကို သုံးပါ — been။", "ถามประสบการณ์ด้วย ever ใช้ have + past participle: been"),
 "cond1": ("In 'if' sentences about the future, use the present after 'if'.", "미래를 말하는 if절에는 현재형을 씁니다.", "အနာဂတ်အကြောင်း if ဝါကျတွင် if နောက်၌ ပစ္စုပ္ပန်ကာလကို သုံးပါ။", "ประโยค if ที่พูดถึงอนาคต หลัง if ใช้ปัจจุบันกาล"),
 "used-to": ("'Used to' + base verb describes a past habit.", "used to + 동사 원형은 과거의 습관을 나타냅니다.", "used to + ကြိယာမူရင်းပုံစံ သည် အတိတ်က အလေ့အထကို ပြပါသည်။", "used to + กริยารูปเดิม ใช้บอกนิสัยในอดีต"),
 "passive-past": ("Past passive: was/were + past participle.", "과거 수동태는 was/were + 과거분사입니다.", "အတိတ်ကာလ ကံပြုဝါကျ (passive) သည် was/were + past participle ဖြစ်ပါသည်။", "ประโยคกรรมวาจกในอดีตใช้ was/were + past participle"),
 "rel-that": ("Use 'that' or 'which' for things.", "사물을 받는 관계대명사는 that 또는 which입니다.", "အရာဝတ္ထုအတွက် that သို့မဟုတ် which ကို သုံးပါ။", "ใช้ that หรือ which กับสิ่งของ"),
 "gerund": ("After 'enjoy', use the -ing form.", "enjoy 뒤에는 -ing 형태를 씁니다.", "enjoy နောက်တွင် -ing ပုံစံကို သုံးပါ။", "หลัง enjoy ใช้กริยารูป -ing"),
 "infinitive": ("After 'want', use to + base verb.", "want 뒤에는 to + 동사 원형을 씁니다.", "want နောက်တွင် to + ကြိယာမူရင်းပုံစံ ကို သုံးပါ။", "หลัง want ใช้ to + กริยารูปเดิม"),
 "although": ("'Although' joins two ideas that contrast.", "although는 서로 반대되는 두 내용을 잇습니다.", "although သည် ဆန့်ကျင်နေသော အကြောင်းအရာနှစ်ခုကို ဆက်ပေးပါသည်။", "although ใช้เชื่อมสองความคิดที่ขัดแย้งกัน"),
 "but": ("'But' shows a contrast.", "but은 반대되는 내용을 나타냅니다.", "but သည် ဆန့်ကျင်ဘက်ကို ပြပါသည်။", "but แสดงความขัดแย้ง"),
 "in-addition": ("'In addition' adds one more idea.", "In addition은 내용을 하나 더 덧붙입니다.", "In addition သည် အကြောင်းအရာတစ်ခု ထပ်ဖြည့်ပေးပါသည်။", "In addition ใช้เพิ่มอีกหนึ่งความคิด"),
 "however": ("'However' introduces a contrasting idea.", "However는 앞과 반대되는 내용을 이끕니다.", "However သည် ဆန့်ကျင်ဘက် အကြောင်းအရာကို မိတ်ဆက်ပေးပါသည်။", "However ใช้นำความคิดที่ขัดแย้งกับข้อความก่อนหน้า"),
 "opinion": ("An opinion is what someone thinks. It cannot be proven true or false.", "의견은 누군가의 생각이며, 참·거짓을 증명할 수 없습니다.", "ထင်မြင်ချက်သည် တစ်စုံတစ်ယောက်၏ အတွေးဖြစ်ပြီး မှန်/မှား သက်သေပြ၍ မရပါ။", "ความคิดเห็นคือสิ่งที่คนคิด พิสูจน์ไม่ได้ว่าจริงหรือเท็จ"),
 "fact": ("A fact can be checked and proven true.", "사실은 확인해서 참임을 증명할 수 있습니다.", "အချက်အလက် (fact) ကို စစ်ဆေး၍ မှန်ကြောင်း သက်သေပြနိုင်ပါသည်။", "ข้อเท็จจริงสามารถตรวจสอบและพิสูจน์ได้ว่าจริง"),
}

# (단계, 스킬, 문제, 정답, [오답 3개], 해설: RULES 키 또는 (en, ko, my, th))
ENGLISH2 = [
 # ── 기초1 (A0→A1)
 ("f1","be-verb","She ___ my sister.","is",["am","are","be"],"be-is"),
 ("f1","be-verb","We ___ students.","are",["is","am","be"],"be-are"),
 ("f1","be-verb","___ you a teacher?","Are",["Is","Am","Be"],"be-are"),
 ("f1","have-has","I ___ two brothers.","have",["has","am","is"],"have"),
 ("f1","have-has","She ___ a red bag.","has",["have","is","are"],"has"),
 ("f1","articles","I have ___ dog.","a",["an","two","are"],"art-a"),
 ("f1","articles","She eats ___ orange.","an",["a","two","is"],"art-an"),
 ("f1","plurals","One cat, three ___.","cats",["cat","cates","a cat"],"plural-s"),
 ("f1","plurals","One box, two ___.","boxes",["boxs","box","boxies"],"plural-es"),
 ("f1","plurals","One child, two ___.","children",["childs","childes","child"],"plural-irreg"),
 ("f1","pronouns","This is my father. ___ is a farmer.","He",["She","It","They"],"pron-he"),
 ("f1","pronouns","Tom and Mai are friends. ___ are in the same class.","They",["He","She","It"],"pron-they"),
 ("f1","simple-present","We ___ to school every day.","go",["goes","going","went"],"sp-base"),
 ("f1","simple-present","A: Do you like rice?  B: Yes, I ___.","do",["am","does","like not"],"short-do"),
 ("f1","there-is","There ___ a book on the table.","is",["are","am","be"],"there-is"),
 ("f1","there-is","There ___ three chairs in the room.","are",["is","am","be"],"there-are"),
 ("f1","prepositions","Fish live ___ water.","in",["on","under","at"],"prep-in"),
 ("f1","prepositions","The ball is ___ the table. It is on the floor below the table.","under",["in","on","at"],"prep-under"),
 ("f1","questions","A: How old are you?  B: ___","I am ten years old.",["I am fine.","My name is Ko.","It is a book."],
  ("'How old' asks about your age.","How old는 나이를 묻는 말입니다.","'How old' သည် အသက်ကို မေးခြင်း ဖြစ်ပါသည်။","'How old' เป็นการถามอายุ")),
 ("f1","questions","A: Where are you from?  B: ___","I am from Myanmar.",["I am twelve.","I am happy.","Yes, I am."],
  ("'Where … from' asks about your country or town.","Where … from은 출신 나라나 도시를 묻는 말입니다.","'Where … from' သည် သင့်နိုင်ငံ သို့မဟုတ် မြို့ကို မေးခြင်း ဖြစ်ပါသည်။","'Where … from' เป็นการถามว่ามาจากประเทศหรือเมืองใด")),
 ("f1","questions","A: What is this?  B: ___","It is a pen.",["He is Tom.","I am fine.","Yes, it is."],
  ("Answer 'What is this?' with 'It is …'.","'What is this?'에는 'It is …'로 답합니다.","'What is this?' ကို 'It is …' ဖြင့် ဖြေပါ။","ตอบ 'What is this?' ด้วย 'It is …'")),
 ("f1","vocabulary","Which word is a color?","blue",["table","seven","mother"],
  ("'Blue' is a color.","blue는 색깔입니다.","blue (အပြာ) သည် အရောင် ဖြစ်ပါသည်။","blue (สีน้ำเงิน) เป็นสี")),
 ("f1","vocabulary","Which day comes after Monday?","Tuesday",["Sunday","Friday","Wednesday"],
  ("The days go Monday, Tuesday, Wednesday …","요일은 Monday, Tuesday, Wednesday … 순서입니다.","ရက်များသည် Monday, Tuesday, Wednesday … အစဉ်လိုက် ဖြစ်ပါသည်။","วันเรียงตามลำดับ Monday, Tuesday, Wednesday …")),
 ("f1","vocabulary","Which word is a family member?","brother",["school","apple","chair"],
  ("A brother is a family member.","brother는 가족입니다.","brother (အစ်ကို/မောင်) သည် မိသားစုဝင် ဖြစ်ပါသည်။","brother (พี่ชาย/น้องชาย) เป็นสมาชิกในครอบครัว")),

 # ── 기초2 (A1→A2)
 ("f2","present-continuous","I ___ a book right now.","am reading",["read","reads","readed"],"pc"),
 ("f2","present-continuous","She ___ dinner at the moment.","is cooking",["cooks","cook","cooked"],"pc"),
 ("f2","past-simple","We ___ football yesterday.","played",["play","plays","playing"],"past-ed"),
 ("f2","past-simple","I ___ a good film last week.","saw",["see","sees","seeing"],"past-irreg"),
 ("f2","past-simple","They ___ rice for lunch yesterday.","ate",["eat","eats","eating"],"past-irreg"),
 ("f2","past-simple","I ___ not go to school yesterday.","did",["do","does","am"],"past-neg"),
 ("f2","past-simple","___ you watch TV last night?","Did",["Do","Does","Are"],"past-q"),
 ("f2","prepositions","School starts ___ 8 o'clock.","at",["on","in","to"],"time-at"),
 ("f2","prepositions","We have English ___ Monday.","on",["at","in","to"],"time-on"),
 ("f2","prepositions","My birthday is ___ May.","in",["on","at","to"],"time-in"),
 ("f2","comparatives","This bag is ___ than that one.","cheaper",["cheap","cheapest","more cheap"],"comp-er"),
 ("f2","comparatives","Mount Everest is the ___ mountain in the world.","highest",["high","higher","most high"],"superl"),
 ("f2","comparatives","This book is ___ interesting than that one.","more",["most","much","very"],"comp-more"),
 ("f2","modals","You ___ wear a helmet on a motorbike. It is the law.","must",["can","may","would"],"must"),
 ("f2","modals","You look sick. You ___ see a doctor.","should",["must not","cannot","are"],"should"),
 ("f2","parts-of-speech","In 'The dog sleeps under the table', which word is a noun?","dog",["sleeps","under","the"],"pos-noun"),
 ("f2","parts-of-speech","In 'The girl sings beautifully', which word is an adverb?","beautifully",["The","girl","sings"],"pos-adv"),
 ("f2","parts-of-speech","In 'The book is on the desk', which word is a preposition?","on",["book","is","desk"],"pos-prep"),
 ("f2","third-person","She ___ to school by bus.","goes",["go","going","gone"],"third-s"),
 ("f2","third-person","My father ___ not eat meat.","does",["do","is","are"],"third-neg"),
 ("f2","future","Tomorrow I ___ visit my grandmother.","will",["did","was","am"],"will"),
 ("f2","future","Look at the clouds! It is ___ rain.","going to",["will to","go to","goes"],"going-to"),
 ("f2","quantity","How ___ apples do you want?","many",["much","long","old"],"many"),
 ("f2","quantity","How ___ water do you drink every day?","much",["many","old","tall"],"much"),
 ("f2","frequency","I ___ brush my teeth before bed. I do it every night.","always",["never","rarely","sometimes"],"always"),
 ("f2","pronouns","This is my friend Tom. I like ___ very much.","him",["he","his","they"],"obj"),
 ("f2","reading","Mai gets up at six. She eats breakfast and then walks to school. — What does Mai do first?","She gets up.",["She walks to school.","She eats lunch.","She goes to bed."],
  ("The text says she gets up at six, before everything else.","글에서 6시에 일어나는 것이 가장 먼저입니다.","စာတွင် သူမသည် အခြားအရာများမတိုင်မီ ခြောက်နာရီတွင် အိပ်ရာထသည်ဟု ဆိုထားပါသည်။","บทอ่านบอกว่าเธอตื่นนอนตอนหกโมง ก่อนทำอย่างอื่น")),
 ("f2","reading","Ko has a cat. The cat is black and likes fish. — What color is the cat?","Black",["White","Brown","Fish"],
  ("The text says 'The cat is black'.","글에 'The cat is black'이라고 나와 있습니다.","စာတွင် 'The cat is black' ဟု ဆိုထားပါသည်။","บทอ่านบอกว่า 'The cat is black'")),
 ("f2","vocabulary","The opposite of 'early' is ___.","late",["fast","soon","first"],
  ("Early and late are opposites.","early의 반대말은 late입니다.","early (စော) နှင့် late (နောက်ကျ) သည် ဆန့်ကျင်ဘက် ဖြစ်ပါသည်။","early (เช้า/เร็ว) กับ late (สาย) เป็นคำตรงข้ามกัน")),
 ("f2","vocabulary","A person who teaches students is a ___.","teacher",["doctor","farmer","driver"],
  ("A teacher teaches students.","teacher는 학생을 가르치는 사람입니다.","teacher (ဆရာ/ဆရာမ) သည် ကျောင်းသားများကို စာသင်ပေးသူ ဖြစ်ပါသည်။","teacher (ครู) คือผู้สอนนักเรียน")),

 # ── 기초3 (A2→B1)
 ("f3","present-perfect","She ___ in Chiang Mai for five years. She still lives there.","has lived",["is live","live","living"],"pp-cont"),
 ("f3","present-perfect","Have you ever ___ to Bangkok?","been",["be","was","being"],"pp-ever"),
 ("f3","conditionals","If I ___ time, I will help you.","have",["will have","having","has"],"cond1"),
 ("f3","past-habits","When I was a child, I ___ play in the river every day.","used to",["use to","am used","using"],"used-to"),
 ("f3","passive","The bridge ___ built in 1990.","was",["were","has","did"],"passive-past"),
 ("f3","relative","This is the book ___ I bought yesterday.","that",["who","where","when"],"rel-that"),
 ("f3","verb-patterns","I enjoy ___ books.","reading",["read","to reads","reads"],"gerund"),
 ("f3","verb-patterns","She wants ___ a doctor.","to be",["being","be","is"],"infinitive"),
 ("f3","connectors","___ it was raining, we played football.","Although",["Because","So","And"],"although"),
 ("f3","connectors","He was hungry, ___ he did not eat.","but",["so","because","or"],"but"),
 ("f3","connectors","Plants need water. ___, they need sunlight.","In addition",["However","Because","Instead"],"in-addition"),
 ("f3","connectors","Many people like the city. ___, others prefer the village.","However",["Therefore","Because","For example"],"however"),
 ("f3","main-idea","Water is important for life. People, animals and plants all need it. Without water, nothing can live for long. — What is the main idea?","All living things need water.",["Animals drink a lot.","Plants are green.","Water is cold."],
  ("Every sentence is about living things needing water.","모든 문장이 생물에게 물이 필요하다는 내용입니다.","ဝါကျတိုင်းသည် သက်ရှိများ ရေလိုအပ်ကြောင်း ဖြစ်ပါသည်။","ทุกประโยคพูดถึงสิ่งมีชีวิตที่ต้องการน้ำ")),
 ("f3","main-idea","Reading every day helps you learn new words. It also helps you write better and understand more. — What is the main idea?","Reading every day helps you in many ways.",["Books are expensive.","Writing is hard.","New words are long."],
  ("Each sentence gives one way that reading helps.","문장마다 읽기가 주는 도움을 하나씩 말합니다.","ဝါကျတစ်ခုစီသည် စာဖတ်ခြင်းက ကူညီပုံတစ်မျိုးစီကို ပြောထားပါသည်။","แต่ละประโยคบอกประโยชน์ของการอ่านหนึ่งอย่าง")),
 ("f3","inference","Mai yawned, rubbed her eyes, and put her head on the desk. — What can you infer?","Mai was tired.",["Mai was angry.","Mai was hungry.","Mai was happy."],
  ("Yawning and rubbing your eyes are signs of being tired.","하품하고 눈을 비비는 것은 피곤하다는 신호입니다.","သန်းခြင်းနှင့် မျက်လုံးပွတ်ခြင်းသည် ပင်ပန်းနေသည့် လက္ခဏာ ဖြစ်ပါသည်။","การหาวและขยี้ตาเป็นสัญญาณของความเหนื่อย")),
 ("f3","inference","The ground was wet and there were puddles everywhere, but the sky was now blue. — What can you infer?","It rained earlier.",["It will snow soon.","It never rains here.","It is night."],
  ("Wet ground and puddles show that it rained before.","젖은 땅과 물웅덩이는 앞서 비가 왔음을 보여 줍니다.","စိုနေသောမြေနှင့် ရေအိုင်များက အစောပိုင်းတွင် မိုးရွာခဲ့ကြောင်း ပြပါသည်။","พื้นเปียกและแอ่งน้ำแสดงว่าฝนตกมาก่อน")),
 ("f3","context-vocab","The box was so heavy that two men could not lift it. — 'Heavy' means","weighing a lot",["very small","very old","full of color"],
  ("If two men cannot lift it, it weighs a lot.","두 사람이 들 수 없으면 아주 무겁다는 뜻입니다.","လူနှစ်ယောက် မမနိုင်လျှင် အလွန်လေးသည်ဟု ဆိုလိုပါသည်။","ถ้าผู้ชายสองคนยกไม่ไหว แสดงว่าหนักมาก")),
 ("f3","context-vocab","After the long walk, she was exhausted and fell asleep at once. — 'Exhausted' means","very tired",["very hungry","very happy","very late"],
  ("She fell asleep at once, so she was very tired.","곧바로 잠들었으므로 몹시 피곤했다는 뜻입니다.","ချက်ချင်း အိပ်ပျော်သွားသောကြောင့် အလွန်ပင်ပန်းနေသည်ဟု ဆိုလိုပါသည်။","เธอหลับทันที แสดงว่าเหนื่อยมาก")),
 ("f3","evidence","Claim: Trees help clean the air. Which sentence supports it?","Trees take in carbon dioxide and give out oxygen.",["Trees can be very tall.","Some trees lose their leaves.","Wood is used for houses."],
  ("It explains how trees change the air.","나무가 공기를 어떻게 바꾸는지 설명하는 문장입니다.","သစ်ပင်များက လေကို မည်သို့ပြောင်းလဲပေးသည်ကို ရှင်းပြထားပါသည်။","ประโยคนี้อธิบายว่าต้นไม้เปลี่ยนอากาศอย่างไร")),
 ("f3","fact-opinion","Which sentence is an opinion?","Mango is the best fruit.",["A week has seven days.","Water freezes at 0°C.","Bangkok is in Thailand."],"opinion"),
 ("f3","fact-opinion","Which sentence is a fact?","The Earth goes around the Sun.",["Blue is the nicest color.","Math is boring.","Dogs are better than cats."],"fact"),
 ("f3","cause-effect","The river flooded because it rained for three days. — What is the cause?","It rained for three days.",["The river flooded.","The river is long.","People left their homes."],
  ("The word 'because' introduces the cause.","because 뒤에 원인이 나옵니다.","because နောက်တွင် အကြောင်းရင်း လာပါသည်။","คำว่า because นำหน้าสาเหตุ")),
 ("f3","author-purpose","A text explains, step by step, how to plant rice. Why did the author write it?","To teach how to do something",["To tell a funny story","To sell rice","To describe a dream"],
  ("Step-by-step instructions are written to teach.","순서대로 쓴 설명은 방법을 가르치기 위한 글입니다.","အဆင့်ဆင့် ညွှန်ကြားချက်များသည် သင်ပေးရန် ရေးထားခြင်း ဖြစ်ပါသည်။","คำแนะนำทีละขั้นตอนเขียนขึ้นเพื่อสอน")),
 ("f3","sequence","First, boil the water. Next, add the noodles. Finally, add the vegetables. — What do you do last?","Add the vegetables.",["Boil the water.","Add the noodles.","Eat the noodles."],
  ("'Finally' marks the last step.","Finally는 마지막 순서를 나타냅니다.","Finally သည် နောက်ဆုံးအဆင့်ကို ပြပါသည်။","Finally บอกขั้นตอนสุดท้าย")),
 ("f3","text-structure","Frogs can live in water and on land. Fish can live only in water. — How are they different?","Frogs can also live on land.",["Fish are animals.","Both can swim.","Frogs are bigger."],
  ("The text says only frogs can live on land too.","글에서 개구리만 땅에서도 살 수 있다고 했습니다.","စာတွင် ဖားများသာ ကုန်းပေါ်တွင်လည်း နေနိုင်သည်ဟု ဆိုထားပါသည်။","บทอ่านบอกว่ามีแต่กบที่อยู่บนบกได้ด้วย")),
 ("f3","summary","Tom woke up late. He missed the bus and had to walk. He arrived at school after class had started. — Which is the best summary?","Tom woke up late and was late for school.",["Tom likes walking.","The bus is always late.","Tom's school is very big."],
  ("A summary gives the main events in a few words.","요약은 주요 사건을 짧게 말하는 것입니다.","အကျဉ်းချုပ်သည် အဓိကဖြစ်ရပ်များကို စကားလုံးအနည်းငယ်ဖြင့် ပြောခြင်း ဖြစ်ပါသည်။","บทสรุปบอกเหตุการณ์สำคัญด้วยคำไม่กี่คำ")),
]

# 기초3 과학 — 중학 과학을 쉬운 영어로. 문제는 영어로만 내고(영어로 배우는 첫 교과), 해설은 4개 언어.
# (스킬, 문제, 정답, [오답 3개], (en, ko, my, th))
SCIENCE = [
 ("life-science","What do plants need to make their own food?","Sunlight, water and air",["Only soil","Meat and milk","Darkness and cold"],
  ("Plants use sunlight, water and carbon dioxide from the air to make food.","식물은 햇빛, 물, 공기 중의 이산화탄소로 양분을 만듭니다.","အပင်များသည် နေရောင်၊ ရေနှင့် လေထဲရှိ ကာဗွန်ဒိုင်အောက်ဆိုဒ်ကို သုံး၍ အစာ ပြုလုပ်ပါသည်။","พืชใช้แสงแดด น้ำ และคาร์บอนไดออกไซด์จากอากาศในการสร้างอาหาร")),
 ("life-science","What is the basic unit of all living things?","The cell",["The bone","The leaf","The rock"],
  ("All living things are made of cells.","모든 생물은 세포로 이루어져 있습니다.","သက်ရှိအားလုံးကို ဆဲလ်များဖြင့် ဖွဲ့စည်းထားပါသည်။","สิ่งมีชีวิตทุกชนิดประกอบด้วยเซลล์")),
 ("life-science","Which part of the body pumps blood?","The heart",["The lungs","The stomach","The brain"],
  ("The heart pumps blood around the body.","심장은 피를 온몸으로 내보냅니다.","နှလုံးသည် သွေးကို တစ်ကိုယ်လုံးသို့ ပို့ပေးပါသည်။","หัวใจสูบฉีดเลือดไปทั่วร่างกาย")),
 ("life-science","A rabbit eats grass, and a fox eats the rabbit. What is this called?","A food chain",["A water cycle","A season","A habitat"],
  ("A food chain shows who eats whom.","먹이 사슬은 무엇이 무엇을 먹는지 보여 줍니다.","အစာကွင်းဆက်သည် မည်သူက မည်သူ့ကို စားသည်ကို ပြပါသည်။","ห่วงโซ่อาหารแสดงว่าใครกินใคร")),
 ("life-science","Which gas do humans need to breathe in to stay alive?","Oxygen",["Carbon dioxide","Helium","Steam"],
  ("Our bodies need oxygen from the air.","우리 몸은 공기 중의 산소가 필요합니다.","ကျွန်ုပ်တို့၏ ခန္ဓာကိုယ်သည် လေထဲရှိ အောက်ဆီဂျင်ကို လိုအပ်ပါသည်။","ร่างกายของเราต้องการออกซิเจนจากอากาศ")),
 ("life-science","Children often look like their parents. Why?","Parents pass traits to their children.",["They eat the same food.","They live in the same house.","They wear the same clothes."],
  ("Traits such as eye color are passed from parents to children.","눈 색깔 같은 특징은 부모에게서 자녀에게 전해집니다.","မျက်လုံးအရောင်ကဲ့သို့ လက္ခဏာများသည် မိဘမှ သားသမီးသို့ ဆင်းသက်ပါသည်။","ลักษณะต่าง ๆ เช่น สีตา ถ่ายทอดจากพ่อแม่สู่ลูก")),
 ("earth-space","What causes day and night?","The Earth spins.",["The Sun moves around the Earth.","The Moon covers the Sun.","Clouds block the light."],
  ("The Earth turns once every 24 hours, so each place faces the Sun and then turns away.","지구는 24시간에 한 번 자전하므로 각 지역이 해를 향했다가 등지게 됩니다.","ကမ္ဘာသည် 24 နာရီလျှင် တစ်ပတ် လည်သောကြောင့် နေရာတိုင်းသည် နေဘက်သို့ မျက်နှာမူပြီးနောက် ကျောခိုင်းသွားပါသည်။","โลกหมุนรอบตัวเองทุก 24 ชั่วโมง แต่ละที่จึงหันเข้าหาดวงอาทิตย์แล้วหันออก")),
 ("earth-space","How long does the Earth take to go around the Sun once?","About one year",["One day","One month","One week"],
  ("One trip around the Sun takes about 365 days.","해를 한 바퀴 도는 데 약 365일이 걸립니다.","နေကို တစ်ပတ်ပတ်ရန် 365 ရက်ခန့် ကြာပါသည်။","การโคจรรอบดวงอาทิตย์หนึ่งรอบใช้เวลาประมาณ 365 วัน")),
 ("earth-space","Water from the sea turns into vapor and rises. What is this called?","Evaporation",["Freezing","Melting","Erosion"],
  ("Evaporation is liquid water changing into a gas.","증발은 액체인 물이 기체로 바뀌는 것입니다.","အငွေ့ပျံခြင်းသည် ရေအရည်မှ အငွေ့သို့ ပြောင်းခြင်း ဖြစ်ပါသည်။","การระเหยคือการที่น้ำเปลี่ยนจากของเหลวเป็นแก๊ส")),
 ("earth-space","What is the Sun?","A star",["A planet","A moon","A comet"],
  ("The Sun is the star at the center of our solar system.","해는 태양계 중심에 있는 별입니다.","နေသည် ကျွန်ုပ်တို့၏ နေအဖွဲ့အစည်း အလယ်ရှိ ကြယ်တစ်လုံး ဖြစ်ပါသည်။","ดวงอาทิตย์เป็นดาวฤกษ์ที่อยู่ใจกลางระบบสุริยะ")),
 ("earth-space","Which layer of the Earth do we live on?","The crust",["The core","The mantle","The center"],
  ("The crust is the thin outer layer of the Earth.","지각은 지구의 얇은 바깥층입니다.","ကမ္ဘာ့အပေါ်ယံလွှာ (crust) သည် ကမ္ဘာ၏ ပါးလွှာသော အပြင်ဘက်အလွှာ ဖြစ်ပါသည်။","เปลือกโลก (crust) คือชั้นนอกบาง ๆ ของโลก")),
 ("earth-space","What is weather?","The condition of the air at a place and time",["The shape of the land","The age of a rock","The distance to the Sun"],
  ("Weather is what the air is like now: hot, cold, rainy or windy.","날씨는 지금 공기의 상태입니다: 덥다, 춥다, 비가 온다, 바람이 분다.","ရာသီဥတုသည် ယခုလေထု၏ အခြေအနေ ဖြစ်ပါသည် — ပူ၊ အေး၊ မိုးရွာ၊ လေတိုက်။","สภาพอากาศคือลักษณะของอากาศในขณะนี้ เช่น ร้อน หนาว ฝนตก ลมแรง")),
 ("matter","What are the three common states of matter?","Solid, liquid and gas",["Hot, warm and cold","Big, small and tiny","Rock, water and fire"],
  ("Matter is usually a solid, a liquid or a gas.","물질은 보통 고체, 액체, 기체 중 하나입니다.","ဒြပ်သည် များသောအားဖြင့် အစိုင်အခဲ၊ အရည် သို့မဟုတ် အငွေ့ ဖြစ်ပါသည်။","สสารมักอยู่ในสถานะของแข็ง ของเหลว หรือแก๊ส")),
 ("matter","What happens to water at 0°C?","It freezes into ice.",["It boils.","It disappears.","It burns."],
  ("Water changes from liquid to solid at 0°C.","물은 0°C에서 액체에서 고체로 바뀝니다.","ရေသည် 0°C တွင် အရည်မှ အစိုင်အခဲသို့ ပြောင်းပါသည်။","น้ำเปลี่ยนจากของเหลวเป็นของแข็งที่ 0°C")),
 ("matter","At what temperature does water boil at sea level?","100°C",["0°C","50°C","37°C"],
  ("Water boils at 100°C at sea level.","물은 해수면에서 100°C에 끓습니다.","ရေသည် ပင်လယ်ရေမျက်နှာပြင်အမြင့်တွင် 100°C ၌ ဆူပါသည်။","น้ำเดือดที่ 100°C ที่ระดับน้ำทะเล")),
 ("matter","What is all matter made of?","Atoms",["Water","Light","Sound"],
  ("All matter is made of tiny particles called atoms.","모든 물질은 원자라는 아주 작은 알갱이로 이루어져 있습니다.","ဒြပ်အားလုံးကို အက်တမ်ဟုခေါ်သော အလွန်သေးငယ်သည့် အမှုန်များဖြင့် ဖွဲ့စည်းထားပါသည်။","สสารทั้งหมดประกอบด้วยอนุภาคเล็ก ๆ ที่เรียกว่าอะตอม")),
 ("matter","Which change is a chemical change?","Wood burning",["Ice melting","Paper tearing","Water freezing"],
  ("Burning makes new substances (ash and gas), so it is a chemical change.","타면 새로운 물질(재와 기체)이 생기므로 화학 변화입니다.","လောင်ကျွမ်းခြင်းသည် ဒြပ်အသစ်များ (ပြာနှင့် အငွေ့) ဖြစ်ပေါ်စေသောကြောင့် ဓာတုပြောင်းလဲမှု ဖြစ်ပါသည်။","การเผาไหม้ทำให้เกิดสารใหม่ (เถ้าและแก๊ส) จึงเป็นการเปลี่ยนแปลงทางเคมี")),
 ("matter","Sugar disappears when you stir it into water. What happened?","It dissolved.",["It melted.","It evaporated.","It froze."],
  ("Sugar dissolves: it spreads evenly through the water.","설탕은 녹아서 물속에 고르게 퍼집니다.","သကြားသည် ပျော်ဝင်သွားပြီး ရေထဲတွင် အညီအမျှ ပျံ့နှံ့သွားပါသည်။","น้ำตาลละลาย คือกระจายตัวทั่วน้ำอย่างสม่ำเสมอ")),
 ("forces-energy","What force pulls objects toward the Earth?","Gravity",["Friction","Magnetism","Electricity"],
  ("Gravity pulls everything toward the center of the Earth.","중력은 모든 것을 지구 중심 쪽으로 끌어당깁니다.","ကမ္ဘာ့ဆွဲအားသည် အရာအားလုံးကို ကမ္ဘာ့ဗဟိုဘက်သို့ ဆွဲပါသည်။","แรงโน้มถ่วงดึงทุกสิ่งเข้าหาศูนย์กลางของโลก")),
 ("forces-energy","What force slows a ball rolling on the ground?","Friction",["Gravity","Light","Sound"],
  ("Friction acts against motion when two surfaces rub.","마찰력은 두 면이 맞닿아 움직일 때 운동을 방해합니다.","ပွတ်တိုက်အားသည် မျက်နှာပြင်နှစ်ခု ပွတ်တိုက်သောအခါ ရွေ့လျားမှုကို ဆန့်ကျင်ပါသည်။","แรงเสียดทานต้านการเคลื่อนที่เมื่อพื้นผิวสองอย่างถูกัน")),
 ("forces-energy","A car travels 100 km in 2 hours. What is its average speed?","50 km per hour",["200 km per hour","102 km per hour","98 km per hour"],
  ("Speed = distance ÷ time = 100 ÷ 2 = 50 km per hour.","속력 = 거리 ÷ 시간 = 100 ÷ 2 = 시속 50km.","အမြန်နှုန်း = အကွာအဝေး ÷ အချိန် = 100 ÷ 2 = တစ်နာရီ 50 ကီလိုမီတာ။","อัตราเร็ว = ระยะทาง ÷ เวลา = 100 ÷ 2 = 50 กิโลเมตรต่อชั่วโมง")),
 ("forces-energy","Which of these makes its own light?","The Sun",["The Moon","A mirror","A window"],
  ("The Sun makes its own light. The Moon and mirrors only reflect light.","해는 스스로 빛을 냅니다. 달과 거울은 빛을 반사할 뿐입니다.","နေသည် ကိုယ်ပိုင်အလင်းကို ထုတ်ပါသည်။ လနှင့် မှန်တို့သည် အလင်းကို ပြန်ဟပ်ရုံသာ ဖြစ်ပါသည်။","ดวงอาทิตย์สร้างแสงเอง ส่วนดวงจันทร์และกระจกเพียงสะท้อนแสง")),
 ("forces-energy","What kind of energy does a moving object have?","Kinetic energy",["Sound energy","Light energy","Chemical energy"],
  ("Kinetic energy is the energy of motion.","운동 에너지는 움직이는 물체가 가진 에너지입니다.","အရွေ့စွမ်းအင် (kinetic energy) သည် ရွေ့လျားမှု၏ စွမ်းအင် ဖြစ်ပါသည်။","พลังงานจลน์คือพลังงานของการเคลื่อนที่")),
 ("forces-energy","What does a lamp in an electric circuit need in order to light?","A closed path with a power source",["An open switch","A broken wire","Only a lamp"],
  ("Electric current flows only when the path is closed.","전류는 회로가 닫혀 있을 때만 흐릅니다.","လျှပ်စီးသည် လမ်းကြောင်း ပိတ်နေမှသာ စီးပါသည်။","กระแสไฟฟ้าไหลได้เมื่อวงจรปิดเท่านั้น")),
]

# ─────────────────────────────────────────────────────────────────────────────
# 수학 2차 확장. 식으로 된 문제는 정답과 풀이식을 스크립트가 직접 계산해 검증한다.

SUP = {"²": "**2", "³": "**3", "⁴": "**4", "⁵": "**5"}


def calc(expr):
    """'1,250 + 2,340', '(−6) × 3', '1/2 ÷ 1/4', '6 × 10²' 같은 식을 분수로 정확히 계산한다."""
    e = expr.replace(",", "").replace("−", "-")
    e = re.sub(r"(\d+)/(\d+)", r"F(\1,\2)", e)          # 분수를 먼저 묶는다 (1/2 ÷ 1/4 의 우선순위)
    e = e.replace("×", "*").replace("÷", "/")
    for k, v in SUP.items():
        e = e.replace(k, v)
    e = re.sub(r"\d+(?:\.\d+)?", lambda m: f"F('{m.group()}')", e)
    return eval(e, {"F": F})


def show(v, commas=False, frac=False):
    """계산값을 화면에 보일 문자열로 (음수는 −, 필요하면 천 단위 쉼표, 분수 또는 소수)."""
    v = F(v)
    sign = "−" if v < 0 else ""
    if v.denominator == 1:
        n = abs(int(v))
        return sign + (f"{n:,}" if commas else str(n))
    d = v.denominator
    while d % 2 == 0: d //= 2
    while d % 5 == 0: d //= 5
    if d == 1 and not frac:
        return sign + format(Decimal(abs(v.numerator)) / Decimal(v.denominator), "f")
    return f"{sign}{abs(v.numerator)}/{v.denominator}"


def verify_work(work):
    """풀이식 검증: '83 = 80 + 3', '3² = 3 × 3 = 9', '12 < 18 < 20' 의 각 변이 실제로 성립하는지."""
    if re.search(r"[A-Za-z가-힣]", work):
        return
    if "<" in work or ">" in work:
        parts = re.split(r"([<>])", work)
        vals = [calc(x) for x in parts[0::2]]
        for i, op in enumerate(parts[1::2]):
            assert (vals[i] < vals[i + 1]) if op == "<" else (vals[i] > vals[i + 1]), work
        return
    sides = [calc(x) for x in work.split("=")]
    assert all(x == sides[0] for x in sides), f"풀이식이 틀림: {work}"


def auto_wrong(expr, r):
    """'a 연산 b' 꼴 정수 계산의 그럴듯한 오답 3개 (연산 혼동, 자리 올림 실수, ±1)."""
    m = re.fullmatch(r"\s*([\d,]+)\s*([+−×÷])\s*([\d,]+)\s*", expr)
    assert m, f"자동 오답을 만들 수 없는 식: {expr}"
    a, op, b = int(m.group(1).replace(",", "")), m.group(2), int(m.group(3).replace(",", ""))
    step = 10 if r < 100 else 10 ** (len(str(r)) - 2)
    cands = {"+": [r - step, r + step, r + 1, r - 1, abs(a - b)],
             "−": [r + step, r - step, r + 1, a + b, r - 1],
             "×": [r + a, r - b, a + b, r + 10, r - 10, r + 1],
             "÷": [r + 1, r - 1, r + 2, a - b, r * 2]}[op]
    out = []
    for c in cands:
        if c >= 0 and c != r and c not in out:
            out.append(c)
    assert len(out) >= 3, expr
    return out[:3]


def L(en, ko, my, th):
    return {"en": en, "ko": ko, "my": my, "th": th}


def same(text):
    return {"en": text, "ko": text, "my": text, "th": text}


# 식만 있는 계산 문제: (단계, 스킬, [식…]) — 정답·오답·풀이식 모두 자동
ARITH = [
 ("f1", "addition", ["6 + 3", "7 + 6", "9 + 9", "4 + 7", "25 + 13", "34 + 25", "50 + 40", "17 + 8"]),
 ("f1", "subtraction", ["8 − 5", "12 − 4", "17 − 9", "20 − 6", "48 − 15", "60 − 30", "39 − 7"]),
 ("f1", "multiplication", ["2 × 5", "3 × 3", "5 × 4", "10 × 2"]),
 ("f1", "division", ["6 ÷ 2", "10 ÷ 5", "12 ÷ 3"]),
 ("f2", "multiplication", ["6 × 7", "9 × 8", "8 × 8", "4 × 9", "7 × 7", "11 × 6", "14 × 3", "32 × 5", "45 × 6", "18 × 7"]),
 ("f2", "division", ["48 ÷ 8", "63 ÷ 9", "81 ÷ 9", "56 ÷ 7", "100 ÷ 4", "72 ÷ 6"]),
 ("f2", "addition", ["1,250 + 2,340", "4,608 + 793", "26,400 + 13,600"]),
 ("f2", "subtraction", ["5,000 − 1,275", "9,032 − 4,518"]),
 ("f3", "multi-digit", ["236 × 14", "48 × 25", "1,728 ÷ 12", "945 ÷ 15", "7,200 ÷ 90"]),
]

# 식 문제인데 오답을 직접 정한 것: (단계, 스킬, 문제, 정답, [오답], 풀이식 또는 None)
# 풀이식이 None 이면 '문제 = 정답'을 그대로 쓴다. 정답은 문제의 식을 계산해 검증한다.
FORMULA = [
 ("f1", "counting", "2, 4, 6, 8, ___", "10", ["9", "12", "16"], "8 + 2 = 10"),
 ("f1", "counting", "10, 20, 30, ___", "40", ["31", "50", "35"], "30 + 10 = 40"),
 ("f1", "counting", "3, 6, 9, ___", "12", ["10", "11", "15"], "9 + 3 = 12"),
 ("f1", "multiplication", "3 + 3 + 3 + 3 = 3 × ___", "4", ["3", "9", "12"], "3 + 3 + 3 + 3 = 3 × 4 = 12"),

 ("f2", "fractions", "1/5 + 2/5 = ?", "3/5", ["3/10", "2/5", "1/5"], None),
 ("f2", "fractions", "5/8 − 2/8 = ?", "3/8", ["7/8", "3/16", "2/8"], None),
 ("f2", "fractions", "3 × 1/4 = ?", "3/4", ["1/12", "4/3", "3/12"], None),
 ("f2", "fractions", "2/4 = 1/___", "2", ["4", "1", "8"], "2/4 = 1/2"),
 ("f2", "decimals", "0.3 + 0.4 = ?", "0.7", ["0.07", "7", "0.34"], None),
 ("f2", "decimals", "1.5 + 2.2 = ?", "3.7", ["3.5", "37", "0.37"], None),
 ("f2", "decimals", "0.9 − 0.5 = ?", "0.4", ["1.4", "0.04", "4"], None),
 ("f2", "decimals", "2.75 − 1.25 = ?", "1.5", ["1.05", "4", "0.5"], None),

 ("f3", "exponents", "3² = ?", "9", ["6", "5", "32"], "3² = 3 × 3 = 9"),
 ("f3", "exponents", "5² = ?", "25", ["10", "7", "52"], "5² = 5 × 5 = 25"),
 ("f3", "exponents", "2⁵ = ?", "32", ["10", "25", "7"], "2⁵ = 2 × 2 × 2 × 2 × 2 = 32"),
 ("f3", "exponents", "4³ = ?", "64", ["12", "7", "43"], "4³ = 4 × 4 × 4 = 64"),
 ("f3", "exponents", "10³ = ?", "1000", ["30", "100", "13"], "10³ = 10 × 10 × 10 = 1000"),
 ("f3", "exponents", "10⁴ = ?", "10000", ["40", "1000", "14"], "10⁴ = 10 × 10 × 10 × 10 = 10000"),
 ("f3", "exponents", "6 × 10² = ?", "600", ["60", "120", "6000"], "6 × 10² = 6 × 100 = 600"),
 ("f3", "exponents", "3.5 × 10 = ?", "35", ["3.50", "350", "0.35"], None),
 ("f3", "negatives", "−7 + 2 = ?", "−5", ["5", "−9", "9"], None),
 ("f3", "negatives", "−4 − 6 = ?", "−10", ["10", "−2", "2"], None),
 ("f3", "negatives", "5 − (−3) = ?", "8", ["2", "−8", "−2"], "5 − (−3) = 5 + 3 = 8"),
 ("f3", "negatives", "−8 + 8 = ?", "0", ["16", "−16", "8"], None),
 ("f3", "negatives", "−2 + (−5) = ?", "−7", ["7", "3", "−3"], None),
 ("f3", "negatives", "3 − 10 = ?", "−7", ["7", "13", "−13"], None),
 ("f3", "negatives", "(−4) × (−5) = ?", "20", ["−20", "−9", "9"], None),
 ("f3", "negatives", "7 × (−3) = ?", "−21", ["21", "4", "−10"], None),
 ("f3", "negatives", "(−20) ÷ 4 = ?", "−5", ["5", "−16", "−24"], None),
 ("f3", "negatives", "(−18) ÷ (−3) = ?", "6", ["−6", "−15", "−21"], None),
 ("f3", "decimals", "3.6 + 2.47 = ?", "6.07", ["5.07", "6.7", "28.3"], None),
 ("f3", "decimals", "5 − 1.8 = ?", "3.2", ["4.2", "3.8", "6.8"], None),
 ("f3", "decimals", "1.2 × 3 = ?", "3.6", ["4.2", "0.36", "36"], None),
 ("f3", "decimals", "0.4 × 0.2 = ?", "0.08", ["0.8", "0.6", "8"], None),
 ("f3", "decimals", "4.5 ÷ 5 = ?", "0.9", ["9", "0.09", "1.1"], None),
 ("f3", "decimals", "2.4 ÷ 0.6 = ?", "4", ["0.4", "40", "1.8"], None),
 ("f3", "decimals", "0.25 × 4 = ?", "1", ["0.1", "10", "4.25"], None),
 ("f3", "fractions", "1/3 + 1/6 = ?", "1/2", ["2/9", "1/9", "2/6"], "1/3 + 1/6 = 2/6 + 1/6 = 3/6 = 1/2"),
 ("f3", "fractions", "3/4 − 1/2 = ?", "1/4", ["2/2", "1/2", "3/8"], "3/4 − 1/2 = 3/4 − 2/4 = 1/4"),
 ("f3", "fractions", "2/5 + 1/2 = ?", "9/10", ["3/7", "3/10", "2/10"], "2/5 + 1/2 = 4/10 + 5/10 = 9/10"),
 ("f3", "fractions", "1/2 × 1/3 = ?", "1/6", ["2/5", "1/5", "2/6"], None),
 ("f3", "fractions", "3/5 × 2/3 = ?", "2/5", ["5/8", "6/8", "9/10"], "3/5 × 2/3 = 6/15 = 2/5"),
 ("f3", "fractions", "1/2 ÷ 1/4 = ?", "2", ["1/8", "1/2", "4"], "1/2 ÷ 1/4 = 1/2 × 4 = 2"),
 ("f3", "fractions", "3/4 ÷ 3 = ?", "1/4", ["9/4", "1/12", "4"], "3/4 ÷ 3 = 3/4 × 1/3 = 1/4"),
 ("f3", "order-of-operations", "2 + 3 × 4 = ?", "14", ["20", "24", "9"], "2 + 3 × 4 = 2 + 12 = 14"),
 ("f3", "order-of-operations", "(2 + 3) × 4 = ?", "20", ["14", "24", "9"], "(2 + 3) × 4 = 5 × 4 = 20"),
 ("f3", "order-of-operations", "20 − 8 ÷ 2 = ?", "16", ["6", "10", "4"], "20 − 8 ÷ 2 = 20 − 4 = 16"),
]


def worded():
    """말이 들어간 수학 문제 — 문제문은 4개 언어, 풀이식은 숫자와 기호뿐이라 언어와 무관하다.
    (단계, 스킬, 문제 4개 언어, 정답, [오답], 풀이)"""
    def after(n): return L(f"What number comes after {n}?", f"{n} 다음 수는?", f"{n} ပြီးလျှင် မည်သည့်ဂဏန်း လာသနည်း?", f"ตัวเลขใดอยู่ถัดจาก {n}?")
    def before(n): return L(f"What number comes before {n}?", f"{n} 바로 앞의 수는?", f"{n} မတိုင်မီ မည်သည့်ဂဏန်း ရှိသနည်း?", f"ตัวเลขใดอยู่ก่อน {n}?")
    def tens(n): return L(f"In the number {n}, how many tens are there?", f"{n}에서 십의 자리 숫자는?", f"{n} တွင် ဆယ်စု ဘယ်နှစ်ခု ရှိသနည်း?", f"ในจำนวน {n} เลขหลักสิบคือเลขอะไร?")
    def ones(n): return L(f"In the number {n}, which digit is in the ones place?", f"{n}에서 일의 자리 숫자는?", f"{n} တွင် ခုဂဏန်းနေရာရှိ ဂဏန်းသည် မည်သည်နည်း?", f"ในจำนวน {n} เลขหลักหน่วยคือเลขอะไร?")
    def sign(e): return L(f"Which sign is correct?  {e}", f"알맞은 기호는?  {e}", f"မည်သည့်သင်္ကေတ မှန်သနည်း?  {e}", f"เครื่องหมายใดถูกต้อง?  {e}")
    def rem(a, d): return L(f"{a} ÷ {d} leaves what remainder?", f"{a} ÷ {d} 의 나머지는?", f"{a} ÷ {d} ၏ အကြွင်းသည် မည်မျှနည်း?", f"{a} ÷ {d} เหลือเศษเท่าไร?")
    def value(d, n): return L(f"What is the value of the {d} in {n}?", f"{n}에서 숫자 {d}의 자릿값은?", f"{n} တွင် {d} ၏ တန်ဖိုးသည် မည်မျှနည်း?", f"ใน {n} เลข {d} มีค่าเท่าไร?")
    return [
     ("f1", "counting", after(19), "20", ["18", "21", "29"], "19 + 1 = 20"),
     ("f1", "counting", after(39), "40", ["38", "41", "30"], "39 + 1 = 40"),
     ("f1", "counting", before(10), "9", ["8", "11", "19"], "10 − 1 = 9"),
     ("f1", "counting", before(30), "29", ["28", "31", "39"], "30 − 1 = 29"),
     ("f1", "place-value", tens(83), "8", ["3", "80", "11"], "83 = 80 + 3"),
     ("f1", "place-value", ones(56), "6", ["5", "50", "11"], "56 = 50 + 6"),
     ("f1", "compare", sign("15 ___ 51"), "<", [">", "=", "+"], "15 < 51"),
     ("f1", "compare", sign("80 ___ 79"), ">", ["<", "=", "−"], "80 > 79"),
     ("f1", "compare", sign("6 + 4 ___ 10"), "=", ["<", ">", "×"], "6 + 4 = 10"),
     ("f1", "compare", L("Which number is the smallest?", "가장 작은 수는?", "မည်သည့်ဂဏန်းက အငယ်ဆုံးလဲ?", "จำนวนใดน้อยที่สุด?"),
      "12", ["21", "20", "18"], "12 < 18 < 20 < 21"),
     ("f1", "word-problem", L("Mai has 5 apples. She gets 3 more. How many apples does she have now?",
                             "Mai는 사과 5개를 가지고 있습니다. 3개를 더 받았습니다. 지금 사과는 몇 개인가요?",
                             "Mai တွင် ပန်းသီး 5 လုံး ရှိသည်။ နောက်ထပ် 3 လုံး ရသည်။ ယခု ပန်းသီး မည်မျှ ရှိသနည်း?",
                             "Mai มีแอปเปิล 5 ผล ได้มาเพิ่มอีก 3 ผล ตอนนี้มีแอปเปิลกี่ผล?"), "8", ["2", "7", "53"], "5 + 3 = 8"),
     ("f1", "word-problem", L("There are 12 birds on a tree. 4 fly away. How many are left?",
                             "나무에 새가 12마리 있습니다. 4마리가 날아갔습니다. 몇 마리가 남았나요?",
                             "သစ်ပင်ပေါ်တွင် ငှက် 12 ကောင် ရှိသည်။ 4 ကောင် ပျံသွားသည်။ မည်မျှ ကျန်သနည်း?",
                             "มีนก 12 ตัวบนต้นไม้ บินไป 4 ตัว เหลือกี่ตัว?"), "8", ["16", "9", "4"], "12 − 4 = 8"),
     ("f1", "word-problem", L("There are 3 bags. Each bag has 2 mangoes. How many mangoes are there in all?",
                             "봉지가 3개 있고, 봉지마다 망고가 2개씩 들어 있습니다. 망고는 모두 몇 개인가요?",
                             "အိတ် 3 လုံး ရှိသည်။ အိတ်တစ်လုံးစီတွင် သရက်သီး 2 လုံး ပါသည်။ သရက်သီး စုစုပေါင်း မည်မျှ ရှိသနည်း?",
                             "มีถุง 3 ใบ แต่ละใบมีมะม่วง 2 ผล มีมะม่วงทั้งหมดกี่ผล?"), "6", ["5", "1", "32"], "3 × 2 = 6"),

     ("f2", "remainders", rem(23, 4), "3", ["5", "2", "1"], "23 = 4 × 5 + 3"),
     ("f2", "remainders", rem(29, 6), "5", ["4", "3", "1"], "29 = 6 × 4 + 5"),
     ("f2", "remainders", rem(50, 7), "1", ["7", "0", "3"], "50 = 7 × 7 + 1"),
     ("f2", "place-value", value(5, "25,310"), "5,000", ["5", "500", "50,000"], "25,310 = 20,000 + 5,000 + 300 + 10"),
     ("f2", "place-value", value(8, "480"), "80", ["8", "800", "48"], "480 = 400 + 80"),
     ("f2", "place-value", value(7, "713,000"), "700,000", ["7,000", "70,000", "7"], "713,000 = 700,000 + 10,000 + 3,000"),
     ("f2", "fractions", L("Which fraction is the biggest?", "가장 큰 분수는?", "မည်သည့်အပိုင်းဂဏန်းက အကြီးဆုံးလဲ?", "เศษส่วนใดมากที่สุด?"),
      "1/2", ["1/3", "1/4", "1/8"],
      L("With the same top number, the smaller bottom number is the bigger fraction.", "분자가 같으면 분모가 작을수록 큰 분수입니다.",
        "ပိုင်းဝေတူလျှင် ပိုင်းခြေငယ်သော အပိုင်းဂဏန်းက ပိုကြီးပါသည်။", "ถ้าตัวเศษเท่ากัน เศษส่วนที่ตัวส่วนน้อยกว่าจะมีค่ามากกว่า")),
     ("f2", "fractions", L("A pizza is cut into 8 equal slices. You eat 3 slices. What fraction of the pizza did you eat?",
                          "피자를 똑같이 8조각으로 잘랐습니다. 3조각을 먹었다면 피자의 얼마를 먹었나요?",
                          "ပီဇာတစ်ချပ်ကို အညီအမျှ 8 စိတ် စိတ်ထားသည်။ 3 စိတ် စားလိုက်လျှင် ပီဇာ၏ မည်မျှကို စားခဲ့သနည်း?",
                          "พิซซ่าถูกตัดเป็น 8 ชิ้นเท่า ๆ กัน คุณกิน 3 ชิ้น คุณกินพิซซ่าไปเท่าไร?"), "3/8", ["3/5", "5/8", "8/3"], "3 ÷ 8 = 3/8"),
     ("f2", "decimals", L("Which number is the same as 7 hundredths?", "7/100과 같은 소수는?", "7/100 နှင့် တူညီသော ဒသမကိန်းသည် မည်သည်နည်း?", "ทศนิยมใดเท่ากับ 7/100?"),
      "0.07", ["0.7", "7.0", "0.007"], "7/100 = 0.07"),
     ("f2", "decimals", L("Which decimal is the biggest?", "가장 큰 소수는?", "မည်သည့်ဒသမကိန်းက အကြီးဆုံးလဲ?", "ทศนิยมใดมากที่สุด?"),
      "0.5", ["0.45", "0.09", "0.3"], "0.50 > 0.45 > 0.30 > 0.09"),
     ("f2", "word-problem", L("A book costs 45 baht. How much do 4 books cost?", "책 한 권은 45바트입니다. 4권은 얼마인가요?",
                             "စာအုပ်တစ်အုပ် 45 ဘတ် ကျသည်။ စာအုပ် 4 အုပ် မည်မျှ ကျသနည်း?", "หนังสือเล่มละ 45 บาท หนังสือ 4 เล่มราคาเท่าไร?"),
      "180", ["49", "160", "200"], "45 × 4 = 180"),
     ("f2", "word-problem", L("96 students are in 4 equal classes. How many students are in each class?", "학생 96명이 4개 반에 똑같이 나뉘어 있습니다. 한 반에 몇 명인가요?",
                             "ကျောင်းသား 96 ယောက်ကို အတန်း 4 တန်း အညီအမျှ ခွဲထားသည်။ တစ်တန်းလျှင် မည်မျှ ရှိသနည်း?", "นักเรียน 96 คน แบ่งเป็น 4 ห้องเท่า ๆ กัน แต่ละห้องมีกี่คน?"),
      "24", ["92", "23", "100"], "96 ÷ 4 = 24"),
     ("f2", "word-problem", L("Ko had 500 baht. He spent 135 baht. How much is left?", "Ko는 500바트를 가지고 있었습니다. 135바트를 썼습니다. 얼마가 남았나요?",
                             "Ko တွင် 500 ဘတ် ရှိသည်။ 135 ဘတ် သုံးလိုက်သည်။ မည်မျှ ကျန်သနည်း?", "Ko มีเงิน 500 บาท ใช้ไป 135 บาท เหลือเท่าไร?"),
      "365", ["635", "375", "465"], "500 − 135 = 365"),
     ("f2", "word-problem", L("A bus has 42 seats. How many seats do 3 buses have?", "버스 한 대에 좌석이 42개 있습니다. 버스 3대의 좌석은 모두 몇 개인가요?",
                             "ဘတ်စ်ကားတစ်စီးတွင် ထိုင်ခုံ 42 ခုံ ရှိသည်။ ဘတ်စ်ကား 3 စီးတွင် ထိုင်ခုံ မည်မျှ ရှိသနည်း?", "รถบัสคันหนึ่งมี 42 ที่นั่ง รถบัส 3 คันมีกี่ที่นั่ง?"),
      "126", ["45", "123", "128"], "42 × 3 = 126"),

     ("f3", "fractions", L("Which fraction is equal to 0.75?", "0.75와 같은 분수는?", "0.75 နှင့် တူညီသော အပိုင်းဂဏန်းသည် မည်သည်နည်း?", "เศษส่วนใดเท่ากับ 0.75?"),
      "3/4", ["7/5", "1/75", "3/5"], "0.75 = 75/100 = 3/4"),
     ("f3", "decimals", L("Which decimal is equal to 1/5?", "1/5과 같은 소수는?", "1/5 နှင့် တူညီသော ဒသမကိန်းသည် မည်သည်နည်း?", "ทศนิยมใดเท่ากับ 1/5?"),
      "0.2", ["0.5", "1.5", "0.15"], "1/5 = 2/10 = 0.2"),
     ("f3", "word-problem", L("The temperature was −3°C. It rose by 8°C. What is the temperature now, in °C?", "기온이 −3°C였습니다. 8°C 올랐습니다. 지금 기온은 몇 °C인가요?",
                             "အပူချိန်မှာ −3°C ဖြစ်သည်။ 8°C တက်လာသည်။ ယခု အပူချိန် မည်မျှနည်း (°C)?", "อุณหภูมิอยู่ที่ −3°C แล้วสูงขึ้น 8°C ตอนนี้อุณหภูมิกี่ °C?"),
      "5", ["−11", "11", "−5"], "−3 + 8 = 5"),
     ("f3", "word-problem", L("A rope is 2.5 m long. You cut off 0.75 m. How many metres are left?", "밧줄 길이는 2.5m입니다. 0.75m를 잘라 냈습니다. 몇 m가 남았나요?",
                             "ကြိုးတစ်ချောင်းသည် 2.5 မီတာ ရှည်သည်။ 0.75 မီတာ ဖြတ်လိုက်သည်။ မီတာ မည်မျှ ကျန်သနည်း?", "เชือกยาว 2.5 เมตร ตัดออก 0.75 เมตร เหลือกี่เมตร?"),
      "1.75", ["3.25", "1.25", "2.75"], "2.5 − 0.75 = 1.75"),
     ("f3", "word-problem", L("Rice costs 32 baht per kg. How many baht do 2.5 kg cost?", "쌀은 1kg에 32바트입니다. 2.5kg은 몇 바트인가요?",
                             "ဆန် 1 ကီလိုလျှင် 32 ဘတ် ကျသည်။ 2.5 ကီလို ဘတ် မည်မျှ ကျသနည်း?", "ข้าวกิโลกรัมละ 32 บาท ข้าว 2.5 กิโลกรัมราคากี่บาท?"),
      "80", ["34.5", "64", "160"], "32 × 2.5 = 80"),
     ("f3", "word-problem", L("3/4 of 20 students are girls. How many girls are there?", "학생 20명 중 3/4이 여학생입니다. 여학생은 몇 명인가요?",
                             "ကျောင်းသား 20 ယောက်အနက် 3/4 သည် မိန်းကလေးများ ဖြစ်သည်။ မိန်းကလေး မည်မျှ ရှိသနည်း?", "นักเรียน 20 คน เป็นเด็กหญิง 3/4 มีเด็กหญิงกี่คน?"),
      "15", ["5", "60", "12"], "20 × 3/4 = 15"),
    ]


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
            # 식 문제는 답만 알려 주는 대신 완성된 식을 보여 준다 (숫자와 기호뿐이라 어느 언어에서나 읽힌다)
            "explanation_i18n": same(en.replace("?", text[k])) if en.endswith("= ?") else
                                {"en": f"The answer is {text[k]}.", "ko": f"정답은 {text[k]}입니다.",
                                 "my": f"အဖြေမှာ {text[k]} ဖြစ်ပါသည်။", "th": f"คำตอบคือ {text[k]}"},
        })

    # ── 2차 확장 ──
    turn = {"rla": 0, "math": 0, "science": 0}

    def add(subject, stage, skill, stem, right, wrong, explain, difficulty=1):
        """정답 위치를 과목별로 a→b→c→d 순서로 돌려 가며 문항을 추가한다."""
        right, wrong = str(right), [str(w) for w in wrong]
        assert len(wrong) == 3 and len({right, *wrong}) == 4, (stem, right, wrong)
        k = turn[subject] % 4
        turn[subject] += 1
        opts = wrong[:k] + [right] + wrong[k:]
        qs.append({
            "subject": subject, "stage": stage, "skill_tag": f"foundation-{skill}",
            "difficulty": difficulty, "format": "mc", "purpose": "practice",
            "stem_i18n": stem if isinstance(stem, dict) else {"en": stem},
            "choices": [{"id": "abcd"[i], "text_i18n": {"en": c}} for i, c in enumerate(opts)],
            "answer": {"choice": "abcd"[k]},
            "explanation_i18n": explain,
        })

    for stage, skill, stem, right, wrong, ex in ENGLISH2:
        ex = RULES[ex] if isinstance(ex, str) else ex
        add("rla", stage, skill, stem, right, wrong, L(*ex), {"f1": 1, "f2": 1, "f3": 2}[stage])
    for skill, stem, right, wrong, ex in SCIENCE:
        add("science", "f3", skill, stem, right, wrong, L(*ex), 2)

    for stage, skill, exprs in ARITH:
        for expr in exprs:
            val = calc(expr)
            assert val.denominator == 1, expr
            commas = "," in expr
            wrong = [show(w, commas) for w in auto_wrong(expr, int(val))]
            add("math", stage, skill, same(f"{expr} = ?"), show(val, commas), wrong, same(f"{expr} = {show(val, commas)}"))
    for stage, skill, stem, right, wrong, work in FORMULA:
        if stem.endswith("= ?"):                         # 정답 기계 검증
            assert calc(stem[:-3]) == calc(right), (stem, right)
        elif "___" in stem and "=" in stem:              # 빈칸에 정답을 넣으면 등식이 성립해야 한다
            verify_work(stem.replace("___", right))
        work = work or stem.replace("?", right)
        verify_work(work)
        add("math", stage, skill, same(stem), right, wrong, same(work), 2 if stage == "f3" else 1)
    for stage, skill, stem, right, wrong, work in worded():
        if isinstance(work, str):
            verify_work(work)
            work = same(work)
        add("math", stage, skill, stem, right, wrong, work, 2 if stage == "f3" else 1)

    # 문항 ID(과목|스킬|영어 문제문)가 겹치면 복습 기록이 섞인다
    keys = [(q["subject"], q["skill_tag"], q["stem_i18n"]["en"]) for q in qs]
    dup = {k for k in keys if keys.count(k) > 1}
    assert not dup, f"문제문 중복: {dup}"
    for q in qs:
        for lang in ("en", "ko", "my", "th"):
            assert q["explanation_i18n"].get(lang), ("해설 누락", lang, q["stem_i18n"]["en"])
    OUT.write_text(json.dumps({"_comment": "기초 과정(f1~f3) 연습 문항. scripts/build_foundation_bank.py 로 생성.",
                               "questions": qs}, ensure_ascii=False, indent=1), encoding="utf-8")
    by = {}
    for q in qs:
        by[(q["stage"], q["subject"])] = by.get((q["stage"], q["subject"]), 0) + 1
    pos = {}
    for q in qs:
        pos[q["answer"]["choice"]] = pos.get(q["answer"]["choice"], 0) + 1
    APP_OUT.write_text(OUT.read_text(encoding="utf-8"), encoding="utf-8")
    print(len(qs), "문항 →", OUT.relative_to(ROOT), "+", APP_OUT.relative_to(ROOT))
    print("단계·과목별:", by)
    print("정답 위치 분포:", dict(sorted(pos.items())))


if __name__ == "__main__":
    main()
