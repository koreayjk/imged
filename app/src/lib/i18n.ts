// UI 다국어 — 한국어·영어(기준) + 미얀마어·태국어.
// 미얀마어·태국어 사전(i18n.my.ts, i18n.th.ts)은 학생 화면 문구만 담고, 없는 키는 영어로 대체된다.
// 관리자 화면은 한국어·영어만 지원한다.
import { useSyncExternalStore } from 'react'
import { my } from './i18n.my'
import { th } from './i18n.th'

export type UiLang = 'ko' | 'en' | 'my' | 'th'
/** 언어 선택 메뉴에 보이는 순서와 이름 (각 언어 자기 표기) */
export const UI_LANGS: { code: UiLang; name: string }[] = [
  { code: 'my', name: 'မြန်မာ' },
  { code: 'th', name: 'ไทย' },
  { code: 'en', name: 'English' },
  { code: 'ko', name: '한국어' },
]
export const isUiLang = (v: unknown): v is UiLang => UI_LANGS.some((l) => l.code === v)

const UI_LANG_KEY = 'ged-ui-lang'

function applyDocLang(lang: UiLang) {
  // 글꼴·줄간격을 언어별로 조정하려면 <html lang>이 맞아야 한다 (미얀마 문자는 줄간격이 더 필요하다)
  try { document.documentElement.lang = lang } catch { /* 브라우저 밖 */ }
}

let chosen = false          // 사용자가 직접 고른 적이 있는가
let uiLang: UiLang = (() => {
  try {
    const saved = localStorage.getItem(UI_LANG_KEY)
    if (isUiLang(saved)) { chosen = true; return saved }
  } catch { /* 무시 */ }
  // 고른 적이 없으면 기기 언어가 미얀마어·태국어일 때만 그 언어로 시작한다 (그 밖에는 기존처럼 한국어)
  try {
    for (const l of navigator.languages ?? [navigator.language]) {
      const code = l.toLowerCase().split('-')[0]
      if (code === 'my' || code === 'th') return code
    }
  } catch { /* 브라우저 밖 */ }
  return 'ko'
})()
applyDocLang(uiLang)

const listeners = new Set<() => void>()

export function setUiLang(lang: UiLang) {
  uiLang = lang
  chosen = true
  try { localStorage.setItem(UI_LANG_KEY, lang) } catch { /* 무시 */ }
  applyDocLang(lang)
  listeners.forEach((fn) => fn())
}

/**
 * 화면 언어를 고른 적이 없는 기기에서, 프로필의 모국어로 화면 언어를 맞춘다.
 * (다른 기기에서 로그인했을 때 미얀마어 학생에게 한국어 화면이 뜨지 않게)
 */
export function adoptNativeLang(nativeLang: string | null | undefined) {
  if (chosen || !isUiLang(nativeLang) || nativeLang === uiLang) return
  uiLang = nativeLang
  applyDocLang(nativeLang)
  listeners.forEach((fn) => fn())
}

export function useUiLang(): UiLang {
  return useSyncExternalStore(
    (fn) => { listeners.add(fn); return () => listeners.delete(fn) },
    () => uiLang,
  )
}

const dict = {
  ko: {
    appName: 'GED 자율학습',
    navToday: '오늘의 과제', navProgress: '내 진도', navDashboard: '대시보드', logout: '로그아웃',
    langToggle: 'English',

    // 로그인
    demoNote: '데모 모드 — Supabase 연결 전 파일럿 미리보기',
    name: '이름', namePh: '이름을 입력하세요', nativeLang: '모국어', role: '역할',
    student: '학생', admin: '관리자', start: '시작하기',
    email: '이메일', password: '비밀번호 (6자 이상)',
    signIn: '로그인', signUp: '계정 만들기',
    toSignUp: '계정이 없나요? 가입하기', toSignIn: '이미 계정이 있나요? 로그인',
    checkEmail: '확인 이메일을 보냈습니다. 메일함을 확인해 주세요. (파일럿에서는 관리자가 이메일 확인을 꺼둘 수 있습니다)',
    authWorking: '처리 중…',

    // 기간 선택
    setupStep: '1단계 · 목표 기간',
    setupTitle: '학습 기간 선택',
    setupDesc: '기간은 학습 분량을 결정합니다 (속도가 아니라). 다음 단계에서 배치 테스트로 난이도(레벨)를 정합니다.',
    df1: '기초1', df2: '기초2', df3: '기초3',
    d6m: '6개월 집중', d1y: '1년 정규',
    d6mDesc: 'GED 출제 범위를 6개월에 마칩니다', d6mDaily: '하루 4시간 · 주 5일 · 26주',
    d6mScope: '영어 · 수학 · 과학 · 사회 정규 과정',
    d1yDesc: '같은 범위를 여유롭게 + 고득점 심화까지', d1yDaily: '하루 3시간 · 주 5일 · 52주',
    d1yScope: '정규 + 대수 1 · SAT 수학 · 미국사 심화 · 거시경제',

    // 배치 테스트
    placementTitle: '배치 테스트',
    placementIntro: (m: number, e: number) => `수학 ${m}문항 → 영어 ${e}문항을 풉니다. 결과에 따라 과목별 레벨(기초/중급/상급)이 정해집니다.`,
    cutBasic: '50% 미만 → 기초: 전 과정 처음부터',
    cutInter: '50–79% → 중급: 기초 유닛 건너뛰기',
    cutAdv: '80% 이상 → 상급: 입문 과정 건너뛰기 + 상위 콘텐츠',
    placementTip: '모르는 문제는 찍지 말고 가장 그럴듯한 답을 고르세요. 레벨은 관리자 확인 후 조정될 수 있습니다.',
    startTest: '테스트 시작',
    resultTitle: '배치 결과',
    scienceNote: '과학·사회 트랙은 영어 레벨을 따릅니다 (병목은 배경지식이 아니라 영어 독해력).',
    generateRoadmap: '로드맵 생성하고 시작하기',

    // 과목·레벨
    math: '수학', english: '영어', rla: '영어(RLA)', science: '과학', social: '사회', t0: '선행',
    basic: '기초', inter: '중급', adv: '상급',

    // 블록
    warmupTitle: '워밍업 — 복습 5문항', checkinTitle: '체크인 — 이해도 자가평가',
    studySuffix: ' 학습', integrationTitle: '실전 통합 복습', mockTitle: '모의고사',
    weeklyTest: '위클리 테스트', monthlyTest: '먼슬리 테스트',
    minutes: (n: number) => `${n}분`,

    // 오늘의 과제
    todayTitle: (w: number, d: number) => `오늘의 과제 — ${w}주차 Day ${d}`,
    doneOf: (a: number, b: number) => `${a} / ${b} 완료`,
    weekTitle: (w: number) => `${w}주차`,
    dayOfTotal: (a: number, b: number) => `전체 ${b}일 중 ${a}일차`,
    allDone: '🎓 모든 일정을 완료했습니다!',
    dayDone: '🎉 오늘 학습 완료! 내일 다시 만나요.',
    videosFirst: '영상을 모두 시청하면 문항을 풀 수 있어요',
    solve: '문항 풀기', solveMin: (n: number) => `문항 풀기 (${n}분)`, complete: '완료',
    checkinHard: '😵 어려웠어요', checkinOk: '🙂 보통이에요', checkinEasy: '😄 쉬웠어요',
    attribution: '영상 출처: Khan Academy (CC BY-NC-SA) · VOA Learning English — youtube.com 임베드',
    loading: '불러오는 중…', roadmapLoading: '로드맵 불러오는 중…',

    // 레슨
    backToday: '← 오늘의 과제', playerLoading: '플레이어 로딩 중…',
    videoNotFound: '영상을 찾을 수 없습니다.', toToday: '오늘의 과제로',
    watchDone: '✅ 시청 완료', watchPct: (p: number) => `시청 ${p}%`,
    watchLeft: (s: number) => s >= 60 ? `${Math.ceil(s / 60)}분 더 보면 완료` : `${s}초 더 보면 완료`,
    watchHint: '건너뛴 구간은 시청으로 세지 않습니다. 이어서 보면 그대로 누적됩니다.',
    nextVideo: '다음 영상 →', backToTasks: '과제로 돌아가기',
    summary: '요약', summaryPending: '이 강의는 아직 요약이 없습니다. 영상을 먼저 보고, 이해가 어려우면 아래 문제 풀이의 모국어 해설을 참고하세요.',
    summaryEnOnly: '모국어 번역이 아직 준비되지 않아 영어 원문을 보여주고 있습니다.',
    source: '출처', watchOnYt: 'YouTube에서 보기',

    // 퀴즈
    blockNotFound: '블록을 찾을 수 없습니다.', noQuestions: '이 과목의 문항이 아직 준비되지 않았습니다.',
    correct: '✅ 정답!', wrong: '❌ 오답',
    nextQ: '다음 문항 →', seeResults: '결과 보기',
    quizDone: (t: string) => `${t} 완료`,
    accuracy: (p: number) => `정답률 ${p}%`,
    reviewNote: ' — 틀린 문항은 복습 큐에 등록됐습니다 (1·3·7·21일 간격)',
    rvBadge: '복습 문항',
    rvAdded: '복습 큐에 등록했습니다. 내일 워밍업에 다시 나옵니다.',
    rvReset: '다시 틀렸습니다. 간격을 처음으로 돌려 내일 다시 냅니다.',
    rvAdvanced: (n: number) => `잘 기억했어요. 다음 복습은 ${n}일 뒤입니다.`,
    rvGraduated: '네 번 연속 정답 — 이 문항은 복습 큐에서 졸업했습니다.',
    railReview: '복습 큐', railReviewDue: '오늘 복습할 문항', railReviewTotal: '대기 중인 문항',
    railReviewEmpty: '아직 틀린 문항이 없습니다. 틀린 문항은 여기에 쌓여 워밍업에 다시 나옵니다.',
    railReviewNote: '오늘 문항은 워밍업에 최대 5개씩 나옵니다. 1 → 3 → 7 → 21일 간격으로 네 번 맞히면 빠집니다.',
    completeBlock: '블록 완료',
    engExplain: 'English explanation', nativeExplain: '모국어 해설 보기',

    // 진도
    progressTitle: '내 진도',
    styleStep: '2단계 · 커리큘럼 방식',
    styleTitle: '어떤 방식으로 진행할까요?',
    styleDesc: '같은 기간, 같은 분량입니다. 4과목을 "언제" 배우느냐만 다릅니다. 나중에 관리자를 통해 바꿀 수 있습니다.',
    styleFocus: '집중형',
    styleFocusTag: '한 번에 하나씩 깊게',
    styleFocusHow: '수학·영어를 먼저 길게 올리고, 영어 실력이 붙은 뒤 과학 → 사회를 집중 블록으로 처리합니다.',
    styleFocusPro1: '한 과목에 오래 머물러서 개념이 깊게 쌓입니다',
    styleFocusPro2: 'GED 과학·사회는 암기가 아니라 지문 분석 시험 — 영어가 준비된 뒤 들어가면 훨씬 수월합니다',
    styleFocusPro3: '하루에 볼 과목이 2개뿐이라 집중이 흐트러지지 않습니다',
    styleFocusCon: '과학·사회를 처음 만나기까지 시간이 걸립니다',
    styleParallel: '병렬형',
    styleParallelTag: '4과목을 함께',
    styleParallelHow: '첫날부터 4과목을 함께 갑니다. 영어·수학은 매일, 과학·사회는 요일을 나눠 배치해 매주 네 과목을 모두 만납니다.',
    styleParallelPro1: '첫 주부터 GED 4과목 전체를 경험합니다',
    styleParallelPro2: '어느 과목도 오래 손 놓지 않아 배운 내용을 덜 잊습니다',
    styleParallelPro3: '시험 일정이 바뀌어도 어느 시점에 멈추든 4과목이 고르게 준비돼 있습니다',
    styleParallelCon: '과목당 하루 학습 시간이 짧아 진도가 천천히 나갑니다',
    styleHowLabel: '진행 방식', styleProLabel: '이런 점이 좋습니다', styleConLabel: '감안할 점',
    styleFirstWeek: '첫 주에 배우는 과목',
    stylePick: '이 방식으로 시작',
    styleRecommend: '권장',
    styleLabel: '커리큘럼',
    styleLater: (n: number) => `나머지 ${n}과목은 이후 합류`,
    scrStep: '시작 전 · 영어 선별',
    scrTitle: '영어로 수업을 따라갈 수 있는지 봅니다',
    scrIntro: '강의와 문제가 모두 영어입니다. 어느 과정에서 시작하면 좋을지 쉬운 문제부터 확인합니다. 합격·불합격이 아니라 시작점을 정하는 시험이니, 모르는 문제는 편하게 고르세요.',
    scrIntro2: '기초 단계를 통과했습니다. 이제 GED 과정을 바로 따라갈 수 있는지 봅니다 — 읽기, 실제 강의 영상, 학술 어휘 20문항입니다.',
    scrTier1: '기초 (A1)', scrTier2: '초급 (A2)', scrTier3: '초중급 (B1 문턱)',
    scrFoundation: (c: string) => `${c} 과정부터 시작합니다. 영어를 먼저 올리는 것이 GED까지 가는 가장 빠른 길입니다.`,
    scrStartCourse: (c: string) => `${c} 과정 시작하기`,
    fnd1Desc: '영어 첫걸음 (A0→A1). 어린이용 VOA 영어 코스로 듣고 따라 말하기부터 시작합니다. 수학은 수 세기·덧셈·뺄셈. 하루 2시간, 26주.',
    fnd2Desc: '영어 기초 (A1→A2). VOA 초급 후반 과정과 품사, 짧은 글 읽기를 배웁니다. 수학은 곱셈·나눗셈·분수·소수. 하루 2시간, 26주.',
    fnd3Desc: 'GED 준비 (A2→B1). 글의 요지·근거·추론을 찾는 읽기 전략과 중학 과학을 영어로 배웁니다. 수학은 분수·소수 계산과 음수. 하루 2시간, 26주.',
    fndPath: '기초1 → 기초2 → 기초3 → GED 과정 순서로 올라갑니다. 각 과정을 마치면 다음 과정이 열립니다.',
    fndNext: (c: string) => `${c} 과정으로 올라가기`,
    fndRescreen: '기초 과정을 모두 마쳤습니다. 영어 선별을 다시 보고 GED 과정으로 올라가세요.',
    fndRescreenBtn: '영어 선별 다시 보기',
    reviewBadge: '복습',
    quizPending: '이 단계의 연습 문항은 아직 준비 중입니다. 영상을 다시 보며 따라 말해 보고, 준비되면 완료를 누르세요.',
    scrCount: (a: number, b: number) => `${a} / ${b}`,
    scrReading: '읽기', scrLesson: '강의 이해', scrVocab: '학술 어휘',
    scrResultTitle: '선별 결과',
    scrBreakdown: '영역별 결과',
    scrPass: (band: string) => `${band} 수준입니다. 이 프로그램으로 시작할 수 있습니다.`,
    scrHold: '지금 시작하면 강의를 따라가기 어렵습니다. 영어를 먼저 올리는 편이 훨씬 빠릅니다.',
    scrLessonGate: '강의 이해 영역이 기준에 못 미쳤습니다. 모든 수업이 영어 영상이라 이 부분은 총점과 별개로 봅니다.',
    scrForce1y: 'B1 수준이라 6개월 과정(하루 4시간)은 권하지 않습니다. 1년 과정으로 배정했습니다 — 같은 범위를 하루 3시간으로 나눠 갑니다.',
    scrContinue: '다음 단계로',
    scrNextTitle: '먼저 영어부터',
    scrNextDesc: '아래는 모두 무료입니다. 영어가 B1 수준에 닿으면 다시 선별 테스트를 보고 시작하세요.',
    scrVoa: '미국 정부 운영. 일반 속도보다 1/3 느리게 읽어주고 초중급 어휘로 쓰여 입문에 적합합니다',
    scrBbc: '1943년부터 운영된 무료 영어 학습 자료 — 영상·음성·텍스트',
    scrEfset: '무료 CEFR 공인 테스트 (수료증 발급). 공식 증명이 필요할 때',
    scrRetry: '언제든 다시 응시할 수 있습니다.',
    scrNotCert: '이 테스트는 공인 CEFR 시험이 아니라, 이 프로그램을 따라갈 수 있는지 보는 배치 도구입니다.',
    entryTitle: '입학 기준 — 영어 CEFR B1 이상',
    entryDesc: 'GED 과학·사회는 암기가 아니라 영어 지문 분석 시험입니다. B1(중급) 이상이어야 4과목을 동시에 따라갈 수 있어 이를 입학 기준으로 둡니다. 배치 테스트에서 B1 미만으로 나오면 먼저 영어를 올리는 편이 빠릅니다.',
    essayBlockTitle: '서술형 작성 — GED Extended Response',
    essayGo: '에세이 쓰러 가기', essayNote: '제출하면 AI가 3항목 루브릭으로 채점합니다',
    calTitle: '학습 달력', calStart: '시작', calEnd: '수료 예정', calDayOf: '일차',
    calWeekdays: ['월', '화', '수', '목', '금', '토', '일'],
    calLocked: '아직 잠김 — 앞의 날을 먼저 끝내세요',
    planTitle: '앞으로 배울 내용', planThisWeek: '이번 주', planNextWeek: '다음 주', planNextMonth: '다음 달',
    planWeeksRange: (a: number, b: number) => `${a}~${b}주차`,
    planUnits: (n: number) => `단원 ${n}개`,
    planVideos: (n: number) => `영상 ${n}편`,
    planEmpty: '이 구간에는 예정된 강의가 없습니다.',
    planLockNote: '미리보기입니다. 해당 날짜가 되면 열립니다.',
    planMore: (n: number) => `외 ${n}편`,
    trTitle: '강의 요약 번역',
    trNote: '칸 아카데미 공식 강의 설명(영어)을 한국어·중국어·태국어·미얀마어로 번역해 저장합니다. 번역 전에는 학생에게 영어 원문이 보입니다.',
    trRun: (n: number) => `${n}편 번역`,
    trRunning: '번역 중…',
    trProgress: (a: number, b: number, p: number) => `${a} / ${b}편 완료 (${p}%)`,
    trResult: (a: number, b: number) => `${a}편 번역 완료${b ? `, ${b}편은 이미 되어 있어 건너뜀` : ''}`,
    trDoneAll: '모든 강의의 번역이 끝났습니다.',
    trFailed: '번역 실패',
    railToday: '오늘 한눈에', railWeekNav: '이번 주', railRemaining: '남은 블록',
    railNextUp: '다음 순서', railNothingNext: '오늘 과제를 모두 마쳤습니다.',
    railJumpProgress: '진도 상세 보기', railWeekProgress: '이번 주 진행',
    railAllWeeks: '전체 여정', railBlocksToday: '오늘 블록',
    doneDaysLabel: '완료한 학습일', streakLabel: '연속 학습', videosLabel: '완료한 영상',
    watchedLabel: '누적 시청 시간', accuracyLabel: '전체 정답률',
    unitDays: '일', unitCount: '개', unitMin: '분',
    overallTitle: '전체 진행률',
    courseOf: (label: string, p: number) => `${label} 과정 · ${p}%`,
    weakTitle: '취약 스킬 Top 3',
    weakEmpty: '아직 데이터가 부족합니다. 문항을 더 풀어보세요.',
    weakRow: (p: number, w: number, t: number) => `오답률 ${p}% (${w}/${t})`,
    weakHint: ' → 보충 계획 추천 대상',
    levelsNote: '수학 레벨과 영어 레벨은 관리자가 조정할 수 있습니다.',

    // 관리자
    adminTitle: '관리자 대시보드',
    adminDemoNote: '데모 모드: 이 브라우저의 학생 데이터 기준. Supabase 연결 시 전체 학생 목록·집계로 확장됩니다.',
    enrolled: '등록 학생 (데모)', totalAttempts: '총 풀이 문항', avgAccuracy: '평균 정답률',
    attendance14: '최근 14일 출석', riskTitle: '⚠️ 이탈 위험 알림', noAlerts: '현재 알림 없음',
    risk3days: '3일 이상 미접속', riskAccuracy: '정답률 급락 (40% 미만)',
    studentsTitle: '학생 (데모)', thisBrowser: '이 브라우저의 학생',
    thName: '이름', thDuration: '기간', thMath: '수학', thEnglish: '영어', thDays: '완료일', thAccuracy: '정답률',
    studentsReal: '학생 목록', enrolledReal: '등록 학생', thLastActive: '최근 활동',
    loadFailed: '데이터를 불러오지 못했습니다', noStudents: '아직 등록된 학생이 없습니다.',
    notAdminNote: '이 계정은 관리자 권한이 없습니다. Supabase에서 profiles.role 을 admin 으로 변경하세요.',

    // 문항 검수
    navReview: '문항 검수',
    reviewTitle: 'AI 생성 문항 검수',
    reviewIntro: 'AI가 GED 공식 출제 기준으로 생성한 문항입니다. 정답·해설을 확인하고 승인하면 학생에게 노출됩니다.',
    reviewPending: (n: number) => `검수 대기 ${n}문항`,
    reviewEmpty: '검수 대기 중인 문항이 없습니다.',
    reviewApprove: '✅ 승인 (학생에게 공개)', reviewReject: '❌ 반려',
    reviewSkip: '건너뛰기', reviewMemo: '메모 (선택)',
    reviewAnswer: '정답', reviewTarget: 'GED 출제기준', reviewDok: '사고수준', reviewExplain: '해설',
    reviewDone: '검수 완료!', reviewOf: (a: number, b: number) => `${a} / ${b}`,
    reviewSubjectAll: '전체 과목',
    genTitle: '문항 생성', genCount: '생성 개수',
    genRun: '🤖 AI로 문항 생성', genRunning: '생성 중… (1~3분)',
    genDone: (n: number, r: number) => `${n}문항 생성 완료 (자동 검증 반려 ${r}건)`,
    genFailed: '생성에 실패했습니다.', genRefresh: '목록 새로고침',
    genNote: '공식 GED 출제 기준으로 생성되며, 검수 승인 후에만 학생에게 노출됩니다.',

    // 에세이
    navEssay: '에세이',
    essayTitle: 'GED 에세이 (Extended Response)',
    essayIntro: '지문을 읽고 어느 입장이 더 잘 뒷받침되는지 45분 안에 논증하세요. 제출하면 AI가 GED 공식 채점 기준(논증·구성·문법)으로 채점하고, 부족한 부분을 모국어로 설명해 줍니다.',
    essayPick: '주제 선택', essayPassage: '지문', essayTask: '과제',
    essayPlaceholder: '여기에 에세이를 작성하세요 (영어로)…',
    essayWords: (n: number) => `${n} 단어`,
    essayMinWords: '최소 20단어 이상 작성해야 제출할 수 있어요. 4~7문단을 권장합니다.',
    essaySubmit: 'AI 채점 받기', essayGrading: 'AI가 채점 중입니다… (30초~1분)',
    essayNeedsSupabase: '에세이 AI 채점은 Supabase 로그인 상태에서 사용할 수 있습니다.',
    essayGradeFailed: '채점에 실패했습니다. 잠시 후 다시 시도해 주세요.',
    essayRateLimited: '채점 요청이 잠시 몰렸어요. 1분 후 다시 제출해 주세요.',
    essayResultTitle: '채점 결과',
    essayTotal: (n: number) => `총점 ${n} / 6`,
    trait1: '논증·근거 사용', trait2: '전개·글의 구성', trait3: '문장·문법 정확성',
    essayStrengths: '잘한 점', essayImprovements: '보완할 점',
    essayGrammarNotes: '문법 교정', essayNextSteps: '다음 연습 방향',
    essayTryAgain: '새 에세이 쓰기', essayTimer: '남은 시간',
    essayTimeUp: '시간 종료! 지금까지 쓴 내용을 제출해 보세요.',

    // 랜딩
    lpTagline: 'INTO GLOBAL과 함께 하는 GED 자율학습',
    lpTitle1: '매일 정해진 것만 따라가면', lpTitle2: 'GED에 도착합니다',
    lpSub: '영어가 처음인 학생도 시작할 수 있습니다. 영어 선별 테스트로 출발점을 정하고, 기초 과정에서 영어와 수학을 올린 뒤 GED 4과목으로 넘어갑니다. 오늘 할 일은 매일 자동으로 정해집니다.',
    lpCta: '지금 시작하기', lpCtaLogin: '로그인', lpCtaContinue: '이어서 학습하기',
    lpStat1n: '2,139편', lpStat1: '강의 영상 · Khan Academy + VOA',
    lpStat2n: '5과정', lpStat2: '과정 · 기초1에서 GED까지',
    lpStat3n: '4과목', lpStat3: 'GED 과목 · 영어 수학 과학 사회',
    lpStat4n: '하루 2~4시간', lpStat4: '시간 · 하루 학습량 (주 5일)',
    lpFeatTitle: '길을 잃지 않게 설계했습니다',
    lpF1t: '단계별 자동 로드맵', lpF1d: '기초1·2·3과 GED 1년·6개월, 다섯 과정이 이어져 있습니다. 출발점이 정해지면 오늘 할 일이 매일 자동으로 나옵니다. 고민할 것은 "오늘 하기"뿐.',
    lpF2t: '두 번의 테스트', lpF2d: '영어 선별 테스트로 어느 과정에서 시작할지 정합니다. GED 과정에 들어갈 때는 수학·영어 배치 테스트로 기초/중급/상급을 나누고, 이미 아는 단원은 건너뜁니다.',
    lpF3t: '검증된 무료 강의', lpF3d: '영어 기초는 VOA Learning English, 교과는 칸 아카데미. 필요한 범위만 골라 순서대로 배치했습니다. 90% 이상 시청해야 완료됩니다.',
    lpF4t: '문제 중심 학습', lpF4d: '영상만 보고 넘어가지 않습니다. 강의 뒤에 문항이 열리고 즉시 채점과 해설이 나옵니다. 틀린 문제는 1·3·7·21일 간격으로 워밍업에 다시 나옵니다.',
    lpF5t: '모국어 지원', lpF5d: '화면을 미얀마어·태국어·영어·한국어 네 가지로 볼 수 있습니다. 기초 과정 문제 해설은 미얀마어와 태국어로도 나오고, 강의 요약은 모국어 번역을 지원합니다.',
    lpF6t: '진도 관리', lpF6d: '연속 학습일, 취약 스킬, 시청 시간이 자동 기록됩니다. 관리자가 이탈 위험을 조기에 발견합니다.',
    lpF7t: 'AI 에세이 채점', lpF7d: 'GED 과정에서는 금요일마다 서술형(Extended Response)을 쓰고 실제 3항목 루브릭으로 채점받습니다. 점수만이 아니라 강점·보완점·문법 교정·다음 단계까지 설명합니다.',
    lpF8t: '영어 수준별 시작점', lpF8d: '강의가 모두 영어라, 시작 전 선별 테스트로 출발점을 정합니다. 영어가 처음인 학생은 VOA 초급 코스로 듣고 따라 말하기부터 시작해 단계별로 올라갑니다.',
    lpF9t: '학습 달력', lpF9d: '시작일을 넣으면 요일별 학습일과 수료 예정일이 계산됩니다. 이번 주·다음 주·다음 달에 배울 단원을 미리 볼 수 있고, 과정을 마치면 다음 과정이 열립니다.',
    lpDayTitle: '하루는 이렇게 흘러갑니다',
    lpDaySub: '매일 같은 리듬입니다. 앞 블록을 끝내야 다음이 열리므로 순서를 고민할 일이 없습니다. 아래는 기초 과정(하루 2시간) 기준입니다. GED 1년 과정은 같은 구조로 3시간(15·155·10분), 6개월 과정은 4시간(15·215·10분)입니다.',
    lpDayWarm: '워밍업', lpDayWarmD: '날짜가 된 오답 복습 + 새 문항, 5문항',
    lpDayTrack: '과목 학습', lpDayTrackD: '기초 과정은 영어 · 수학, GED 과정은 영어 · 수학 · 과학 · 사회',
    lpDayCheck: '체크인', lpDayCheckD: '이해도 자가평가 · 질문 등록',
    lpDayMin: (n: number) => `${n}분`,
    lpRatioTitle: '학습 트랙 안에서',
    lpRatioVideo: '영상 40%', lpRatioQuiz: '문항 풀이 60%',
    lpRatioNote: '영상만 보고 넘어가지 않도록 정한 비율입니다. 영상은 90% 이상 시청해야 완료로 처리되고, 그 뒤에 문항이 열립니다. 영어는 영상 비중을 더 낮춰(기초 과정 30%, GED 과정 20%) 따라 말하기·읽기·문항에 시간을 더 씁니다.',
    lpReviewTitle: '영어는 보고, 다음 날 다시 봅니다',
    lpReviewNote: '기초 과정 영어는 새 강의와 복습이 번갈아 나옵니다. 복습일에는 전날 강의를 다시 보며 따라 말합니다. 금요일에는 위클리 테스트가 있습니다.',
    lpReviewGrad: '테스트',
    lpRhythmNew: '새 강의', lpRhythmReview: '복습',
    lpSpacedTitle: '틀린 문제는 사라지지 않습니다', lpSpacedGrad: '졸업',
    lpSpacedDay: (n: number) => `${n}일`,
    lpSpacedNote: '틀린 문항은 다음 날 워밍업에 다시 나오고, 맞힐 때마다 간격이 벌어집니다. 네 번 연속 맞히면 큐에서 빠지고, 중간에 틀리면 처음 간격으로 돌아갑니다.',
    lpPipeTitle: '이 커리큘럼은 이렇게 만들어졌습니다',
    lpPipeSub: '강의를 임의로 모아둔 것이 아닙니다. 공개된 전체 목록에서 필요한 범위만 남기고, 과정별 하루 분량에 맞춰 일자별로 배치했습니다.',
    lpPipe1t: '공개 강의 수집', lpPipe1d: '칸 아카데미 공식 공개 목록과 VOA Learning English 초급 코스를 통째로 받습니다', lpPipe1n: '35만여 행 + VOA 121레슨',
    lpPipe2t: '필요한 범위로 선별', lpPipe2d: 'GED 출제 범위 밖 단원, 교사용 자료, 중복 영상을 제외 사유와 함께 제거합니다', lpPipe2n: '2,139편 확보',
    lpPipe3t: '일자별 배치', lpPipe3d: '과정·레벨별로 하루 분량에 맞춰 순서대로 채웁니다', lpPipe3n: '9종 로드맵',
    lpPipe4t: '강의 요약 준비', lpPipe4d: '칸이 직접 쓴 강의 설명을 정리해 모국어로 옮깁니다', lpPipe4n: '1,996편',
    lpPipe5t: '문항 검수', lpPipe5d: 'AI가 만든 문항은 사람이 승인해야 학생에게 나갑니다', lpPipe5n: '사람 승인 필수',
    lpKick1: '프로그램', lpKick2: '과정 설계', lpKick3: '시작하기',
    lpSlipTitle: '오늘의 계획표', lpSlipDay: '일차', lpSlipNow: '지금',
    lpSlipDone: '완료', lpSlipLock: '대기',
    lpPlanTitle: '영어가 처음이어도 GED까지 가는 길',
    lpPlanSub: '시작할 때 영어 선별 테스트로 출발점을 정합니다. 영어가 처음이면 기초1부터, 어느 정도 되면 중간 단계부터, B1 이상이면 바로 GED 과정으로 들어갑니다. 기초 과정은 영어(VOA 초급 코스)와 기초 수학을 하루 2시간씩 배웁니다.',
    lpColDur: '과정', lpColWeeks: '주차', lpColDays: '학습일', lpColVideos: '강의 영상', lpColTopics: '다루는 주제', lpColDaily: '하루 분량', lpColScope: '학습 범위',
    lpScopeF1: '영어 첫걸음 A0→A1 · 수 세기와 덧셈·뺄셈',
    lpScopeF2: '영어 기초 A1→A2 · 곱셈·나눗셈·분수',
    lpScopeF3: 'GED 준비 A2→B1 · 읽기 전략 · 중학 과학',
    lpScope6m: 'GED 4과목 정규 · 하루 4시간 (B2 이상)',
    lpScope1y: 'GED 4과목 + 심화 · 하루 3시간 (B1 이상)',
    lpDurUnitW: '주', lpDurUnitD: '일', lpDurUnitV: '개 레슨', lpDurUnitM: '분',
    lpPlanFoot: '모든 과정은 주 5일(월~금) 기준입니다. 기초1부터 시작하면 기초 과정 78주 + GED 1년으로 약 2년 반 여정입니다. GED 과정은 레벨(기초·중급·상급)에 따라 이미 아는 단원이 자동으로 빠지고, 금요일 영어 시간은 서술형 작성입니다.',
    lpHowTitle: '시작은 3단계',
    lpH1t: '계정 만들기', lpH1d: '이메일로 가입하고 모국어를 고릅니다.',
    lpH2t: '영어 선별 테스트', lpH2d: '쉬운 문제부터 풀며 출발점을 정합니다. 탈락은 없습니다 — 기초1·2·3 또는 GED 과정 중 맞는 곳에서 시작합니다.',
    lpH3t: '오늘의 과제', lpH3d: '매일 정해진 영상과 문제만 따라갑니다.',
    lpQuote: '"영어가 먼저입니다. 강의를 알아들을 수 있어야 GED 공부가 시작됩니다. 그래서 출발점은 학생마다 다르고, 도착점은 같습니다."',
    lpBadge1: '다국어 지원', lpBadge2: '설치 없이 브라우저로', lpBadge3: 'PC · 모바일',
    lpPh1: '오늘도 같이 공부', lpPh2: '졸업, 그 다음까지', lpPh3: '미국 고졸 학력 인증',
    lpBandTitle: '오늘 시작하면, 오늘 1일차가 끝납니다',
    lpBandSub: '가입하고 영어 선별 테스트를 마치면 바로 1일차가 열립니다.',
    lpFootNote: 'GED® is a registered trademark of the American Council on Education. 본 서비스는 ACE·GED Testing Service와 무관한 독립 학습 프로그램입니다. 강의 영상: Khan Academy (CC BY-NC-SA), VOA Learning English — YouTube 임베드.',
  },

  en: {
    appName: 'GED Self-Study',
    navToday: "Today's Tasks", navProgress: 'My Progress', navDashboard: 'Dashboard', logout: 'Log out',
    langToggle: '한국어',

    demoNote: 'Demo mode — pilot preview before Supabase connection',
    name: 'Name', namePh: 'Enter your name', nativeLang: 'Native language', role: 'Role',
    student: 'Student', admin: 'Admin', start: 'Get started',
    email: 'Email', password: 'Password (6+ characters)',
    signIn: 'Sign in', signUp: 'Create account',
    toSignUp: "No account? Sign up", toSignIn: 'Already have an account? Sign in',
    checkEmail: 'Confirmation email sent — please check your inbox. (For the pilot, the admin may disable email confirmation)',
    authWorking: 'Working…',

    setupStep: 'Step 1 · Your timeline',
    setupTitle: 'Choose your study duration',
    setupDesc: 'Duration determines how much you cover (not how fast). Next, a placement test sets your level.',
    df1: 'Foundation 1', df2: 'Foundation 2', df3: 'Foundation 3',
    d6m: '6-month intensive', d1y: '1-year standard',
    d6mDesc: 'Covers the GED scope in six months', d6mDaily: '4 hours/day · 5 days/week · 26 weeks',
    d6mScope: 'English · Math · Science · Social Studies',
    d1yDesc: 'The same scope at a steadier pace, plus advanced work', d1yDaily: '3 hours/day · 5 days/week · 52 weeks',
    d1yScope: 'Core + Algebra 1 · SAT Math · AP US History · Macroeconomics',

    placementTitle: 'Placement Test',
    placementIntro: (m: number, e: number) => `You'll answer ${m} math questions, then ${e} English questions. Your level (Basic/Intermediate/Advanced) is set per subject.`,
    cutBasic: 'Below 50% → Basic: start from the beginning',
    cutInter: '50–79% → Intermediate: skip foundational units',
    cutAdv: '80%+ → Advanced: skip intro courses + extra content',
    placementTip: "Don't guess randomly — pick the most plausible answer. An admin may adjust your level afterwards.",
    startTest: 'Start test',
    resultTitle: 'Placement Results',
    scienceNote: 'Science & Social Studies follow your English level (the bottleneck is reading, not background knowledge).',
    generateRoadmap: 'Generate my roadmap',

    math: 'Math', english: 'English', rla: 'English (RLA)', science: 'Science', social: 'Social Studies', t0: 'Foundations',
    basic: 'Basic', inter: 'Intermediate', adv: 'Advanced',

    warmupTitle: 'Warm-up — 5 review questions', checkinTitle: 'Check-in — self-assessment',
    studySuffix: ' study', integrationTitle: 'Integrated review', mockTitle: 'Mock exam',
    weeklyTest: 'Weekly test', monthlyTest: 'Monthly test',
    minutes: (n: number) => `${n} min`,

    todayTitle: (w: number, d: number) => `Today's Tasks — Week ${w}, Day ${d}`,
    doneOf: (a: number, b: number) => `${a} / ${b} done`,
    weekTitle: (w: number) => `Week ${w}`,
    dayOfTotal: (a: number, b: number) => `Day ${a} of ${b}`,
    allDone: '🎓 You completed the entire program!',
    dayDone: "🎉 Today's study is done! See you tomorrow.",
    videosFirst: 'Watch all videos to unlock the questions',
    solve: 'Solve questions', solveMin: (n: number) => `Solve questions (${n} min)`, complete: 'Done',
    checkinHard: '😵 It was hard', checkinOk: '🙂 It was okay', checkinEasy: '😄 It was easy',
    attribution: 'Videos: Khan Academy (CC BY-NC-SA) · VOA Learning English — embedded from youtube.com',
    loading: 'Loading…', roadmapLoading: 'Loading roadmap…',

    backToday: "← Today's Tasks", playerLoading: 'Loading player…',
    videoNotFound: 'Video not found.', toToday: "Go to Today's Tasks",
    watchDone: '✅ Watched', watchPct: (p: number) => `Watched ${p}%`,
    watchLeft: (s: number) => s >= 60 ? `${Math.ceil(s / 60)} min left to complete` : `${s}s left to complete`,
    watchHint: 'Skipped sections don’t count. Pick up where you left off — your progress carries over.',
    nextVideo: 'Next video →', backToTasks: 'Back to tasks',
    summary: 'Summary', summaryPending: 'No summary for this lesson yet. Watch the video first — if anything is unclear, the practice questions below include explanations in your language.',
    summaryEnOnly: 'Showing the original English — a translation isn’t ready yet.',
    source: 'Source', watchOnYt: 'Watch on YouTube',

    blockNotFound: 'Block not found.', noQuestions: 'No questions available for this subject yet.',
    correct: '✅ Correct!', wrong: '❌ Incorrect',
    nextQ: 'Next question →', seeResults: 'See results',
    quizDone: (t: string) => `${t} — complete`,
    accuracy: (p: number) => `Accuracy ${p}%`,
    reviewNote: ' — missed questions are now in your review queue (1·3·7·21-day intervals)',
    rvBadge: 'Review',
    rvAdded: 'Added to your review queue. It returns in tomorrow’s warm-up.',
    rvReset: 'Missed again. The interval resets and it returns tomorrow.',
    rvAdvanced: (n: number) => `Well remembered. Next review in ${n} days.`,
    rvGraduated: 'Four in a row — this question has left your review queue.',
    railReview: 'Review queue', railReviewDue: 'Due today', railReviewTotal: 'Waiting',
    railReviewEmpty: 'No missed questions yet. Anything you miss collects here and returns in your warm-up.',
    railReviewNote: 'Up to five due questions appear in each warm-up. Four correct at 1 → 3 → 7 → 21 days and a question leaves.',
    completeBlock: 'Complete block',
    engExplain: 'English explanation', nativeExplain: 'Show native-language explanation',

    progressTitle: 'My Progress',
    styleStep: 'Step 2 · Curriculum style',
    styleTitle: 'How would you like to study?',
    styleDesc: 'Same timeline, same workload. The only difference is *when* you meet each of the four subjects. An admin can change this later.',
    styleFocus: 'Focused',
    styleFocusTag: 'One subject at a time, in depth',
    styleFocusHow: 'Build math and English first, then take on Science and Social Studies as focused blocks once your English is ready.',
    styleFocusPro1: 'Staying with one subject longer builds deeper understanding',
    styleFocusPro2: 'GED Science and Social Studies test passage analysis, not recall — they get much easier once your English is up',
    styleFocusPro3: 'Only two subjects a day, so your attention stays in one place',
    styleFocusCon: 'It takes a while before you first touch Science and Social Studies',
    styleParallel: 'Parallel',
    styleParallelTag: 'All four together',
    styleParallelHow: 'All four subjects from day one. English and math every day; Science and Social Studies split across weekdays so you meet all four every week.',
    styleParallelPro1: 'You experience all four GED subjects from week one',
    styleParallelPro2: 'No subject sits untouched for long, so you forget less',
    styleParallelPro3: 'If your test date moves, you’re evenly prepared across all four at any point',
    styleParallelCon: 'Less time per subject each day, so each one advances more slowly',
    styleHowLabel: 'How it runs', styleProLabel: 'What’s good about it', styleConLabel: 'Trade-off',
    styleFirstWeek: 'Subjects in your first week',
    stylePick: 'Start with this',
    styleRecommend: 'Recommended',
    styleLabel: 'Curriculum',
    styleLater: (n: number) => `${n} more subject${n > 1 ? 's' : ''} join later`,
    scrStep: 'Before you start · English screening',
    scrTitle: 'Can you follow lessons in English?',
    scrIntro: 'Every lesson and question here is in English. We start with easy questions to find where you should begin. This is not pass or fail — it only picks your starting point.',
    scrIntro2: 'You passed the first stage. Now we check whether you can follow the GED course directly — 20 items on reading, a real lesson video, and academic vocabulary.',
    scrTier1: 'Beginner (A1)', scrTier2: 'Elementary (A2)', scrTier3: 'Pre-intermediate (B1 threshold)',
    scrFoundation: (c: string) => `You start with ${c}. Building your English first is the fastest route to the GED.`,
    scrStartCourse: (c: string) => `Start ${c}`,
    fnd1Desc: 'First steps in English (A0→A1). Start by listening and repeating with VOA’s course for children. Math: counting, adding, subtracting. Two hours a day, 26 weeks.',
    fnd2Desc: 'Basic English (A1→A2). The second half of VOA’s beginner course, parts of speech, and short texts. Math: multiplication, division, fractions, decimals. Two hours a day, 26 weeks.',
    fnd3Desc: 'GED preparation (A2→B1). Reading strategies — main idea, evidence, inference — and middle-school science in English. Math: fraction and decimal operations, negative numbers. Two hours a day, 26 weeks.',
    fndPath: 'The path is Foundation 1 → 2 → 3 → GED course. Each one unlocks the next.',
    fndNext: (c: string) => `Move up to ${c}`,
    fndRescreen: 'You have finished the foundation courses. Retake the English screening to move up to the GED course.',
    fndRescreenBtn: 'Retake the screening',
    reviewBadge: 'Review',
    quizPending: 'Practice questions for this stage are not ready yet. Watch the video again and repeat aloud, then mark it done.',
    scrCount: (a: number, b: number) => `${a} / ${b}`,
    scrReading: 'Reading', scrLesson: 'Following a lesson', scrVocab: 'Academic vocabulary',
    scrResultTitle: 'Screening result',
    scrBreakdown: 'By section',
    scrPass: (band: string) => `You are at ${band}. You can start this program.`,
    scrHold: 'Starting now would mean struggling through every lesson. Building your English first is the faster route.',
    scrLessonGate: 'You did not reach the bar on following a lesson. Every class here is an English video, so we check this separately from the total.',
    scrForce1y: 'At B1 we do not recommend the six-month course (four hours a day). You have been placed in the one-year course — the same scope at three hours a day.',
    scrContinue: 'Continue',
    scrNextTitle: 'English first',
    scrNextDesc: 'All free. Come back and retake the screening once your English reaches B1.',
    scrVoa: 'Run by the US government. Read a third slower than normal speed, in upper-beginner vocabulary',
    scrBbc: 'Free English learning since 1943 — video, audio and text',
    scrEfset: 'Free CEFR-aligned test with a certificate, if you need formal proof',
    scrRetry: 'You can retake this at any time.',
    scrNotCert: 'This is a placement tool for this program, not a certified CEFR exam.',
    entryTitle: 'Entry requirement — English at CEFR B1 or above',
    entryDesc: 'GED Science and Social Studies test passage analysis, not recall. B1 (intermediate) is the floor for keeping up with all four subjects at once, so we set it as the entry bar. If the placement test puts you below B1, raising your English first is the faster route.',
    essayBlockTitle: 'Extended Response — timed essay',
    essayGo: 'Write the essay', essayNote: 'Scored on the three-trait rubric when you submit',
    calTitle: 'Study calendar', calStart: 'Start', calEnd: 'Expected finish', calDayOf: 'Day',
    calWeekdays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    calLocked: 'Locked — finish the earlier days first',
    planTitle: 'What’s coming up', planThisWeek: 'This week', planNextWeek: 'Next week', planNextMonth: 'Next month',
    planWeeksRange: (a: number, b: number) => `Weeks ${a}–${b}`,
    planUnits: (n: number) => `${n} units`,
    planVideos: (n: number) => `${n} videos`,
    planEmpty: 'Nothing scheduled in this range.',
    planLockNote: 'Preview only — unlocks when you reach these days.',
    planMore: (n: number) => `+${n} more`,
    trTitle: 'Translate lesson summaries',
    trNote: 'Translates Khan Academy’s official English lesson descriptions into Korean, Chinese, Thai, and Burmese. Until translated, students see the English original.',
    trRun: (n: number) => `Translate ${n}`,
    trRunning: 'Translating…',
    trProgress: (a: number, b: number, p: number) => `${a} / ${b} done (${p}%)`,
    trResult: (a: number, b: number) => `Translated ${a}${b ? `, skipped ${b} already done` : ''}`,
    trDoneAll: 'Every lesson has been translated.',
    trFailed: 'Translation failed',
    railToday: 'Today at a glance', railWeekNav: 'This week', railRemaining: 'Blocks left',
    railNextUp: 'Up next', railNothingNext: 'You’ve finished everything for today.',
    railJumpProgress: 'See full progress', railWeekProgress: 'This week',
    railAllWeeks: 'Whole journey', railBlocksToday: 'Blocks today',
    doneDaysLabel: 'Study days completed', streakLabel: 'Day streak', videosLabel: 'Videos completed',
    watchedLabel: 'Total watch time', accuracyLabel: 'Overall accuracy',
    unitDays: ' days', unitCount: '', unitMin: ' min',
    overallTitle: 'Overall progress',
    courseOf: (label: string, p: number) => `${label} track · ${p}%`,
    weakTitle: 'Weakest skills (Top 3)',
    weakEmpty: 'Not enough data yet — solve more questions.',
    weakRow: (p: number, w: number, t: number) => `${p}% incorrect (${w}/${t})`,
    weakHint: ' → candidate for remediation plan',
    levelsNote: 'An admin can adjust your Math and English levels.',

    adminTitle: 'Admin Dashboard',
    adminDemoNote: "Demo mode: showing this browser's student data. With Supabase connected, this expands to all students.",
    enrolled: 'Enrolled students (demo)', totalAttempts: 'Questions attempted', avgAccuracy: 'Avg. accuracy',
    attendance14: 'Attendance (last 14 days)', riskTitle: '⚠️ At-risk alerts', noAlerts: 'No alerts',
    risk3days: 'No activity for 3+ days', riskAccuracy: 'Accuracy dropped below 40%',
    studentsTitle: 'Students (demo)', thisBrowser: 'Student on this browser',
    thName: 'Name', thDuration: 'Duration', thMath: 'Math', thEnglish: 'English', thDays: 'Days done', thAccuracy: 'Accuracy',
    studentsReal: 'Students', enrolledReal: 'Enrolled students', thLastActive: 'Last active',
    loadFailed: 'Failed to load data', noStudents: 'No students enrolled yet.',
    notAdminNote: "This account isn't an admin. Set profiles.role to 'admin' in Supabase.",

    // 문항 검수
    navReview: 'Review items',
    reviewTitle: 'Review AI-generated items',
    reviewIntro: 'These items were generated against the official GED blueprint. Approve to make them visible to students.',
    reviewPending: (n: number) => `${n} awaiting review`,
    reviewEmpty: 'No items awaiting review.',
    reviewApprove: '✅ Approve (publish)', reviewReject: '❌ Reject',
    reviewSkip: 'Skip', reviewMemo: 'Note (optional)',
    reviewAnswer: 'Answer', reviewTarget: 'GED target', reviewDok: 'DOK', reviewExplain: 'Explanation',
    reviewDone: 'All reviewed!', reviewOf: (a: number, b: number) => `${a} / ${b}`,
    reviewSubjectAll: 'All subjects',
    genTitle: 'Generate items', genCount: 'How many',
    genRun: '🤖 Generate with AI', genRunning: 'Generating… (1-3 min)',
    genDone: (n: number, r: number) => `${n} items generated (${r} rejected by validation)`,
    genFailed: 'Generation failed.', genRefresh: 'Refresh list',
    genNote: 'Generated against the official GED blueprint; students see them only after approval.',

    // 에세이
    navEssay: 'Essay',
    essayTitle: 'GED Essay (Extended Response)',
    essayIntro: 'Read the passage and argue which position is better supported — in 45 minutes. When you submit, AI scores it on the official GED rubric (arguments · organization · conventions) and explains your weak spots in your native language.',
    essayPick: 'Choose a topic', essayPassage: 'Passage', essayTask: 'Your task',
    essayPlaceholder: 'Write your essay here (in English)…',
    essayWords: (n: number) => `${n} words`,
    essayMinWords: 'Write at least 20 words to submit. 4–7 paragraphs recommended.',
    essaySubmit: 'Get AI feedback', essayGrading: 'AI is scoring your essay… (30–60s)',
    essayNeedsSupabase: 'AI essay grading requires signing in with Supabase.',
    essayGradeFailed: 'Grading failed. Please try again in a moment.',
    essayRateLimited: 'The grader is busy right now. Please resubmit in about a minute.',
    essayResultTitle: 'Your results',
    essayTotal: (n: number) => `Total ${n} / 6`,
    trait1: 'Arguments & evidence', trait2: 'Development & organization', trait3: 'Clarity & conventions',
    essayStrengths: 'What you did well', essayImprovements: 'What to improve',
    essayGrammarNotes: 'Grammar corrections', essayNextSteps: 'What to practice next',
    essayTryAgain: 'Write a new essay', essayTimer: 'Time left',
    essayTimeUp: "Time's up! Submit what you have written.",

    // 랜딩
    lpTagline: 'GED self-study with INTO GLOBAL',
    lpTitle1: 'Follow what’s set each day —', lpTitle2: 'arrive at the GED',
    lpSub: 'Students who are new to English can start here. An English screening sets your starting point, the foundation courses build English and math, and then you move on to the four GED subjects. Each day’s work is set for you.',
    lpCta: 'Get started', lpCtaLogin: 'Sign in', lpCtaContinue: 'Continue studying',
    lpStat1n: '2,139', lpStat1: 'Lesson videos · Khan Academy + VOA',
    lpStat2n: '5 courses', lpStat2: 'Courses · Foundation 1 to the GED',
    lpStat3n: '4 subjects', lpStat3: 'GED subjects · RLA, Math, Science, Social Studies',
    lpStat4n: '2–4 hours a day', lpStat4: 'Hours a day · five days a week',
    lpFeatTitle: 'Designed so you never get lost',
    lpF1t: 'A roadmap that builds stage by stage', lpF1d: 'Five connected courses: Foundation 1, 2, 3, then the one-year or six-month GED course. Once your starting point is set, each day’s work appears automatically. The only decision left is to show up.',
    lpF2t: 'Two tests, two decisions', lpF2d: 'The English screening decides which course you start in. On entering the GED course, a math and English placement test sets Basic, Intermediate, or Advanced, and units you already know drop out.',
    lpF3t: 'Proven free lessons', lpF3d: 'Beginner English comes from VOA Learning English; school subjects come from Khan Academy. We kept only what is needed and put it in order. Watch 90% or more to complete a lesson.',
    lpF4t: 'Practice-first learning', lpF4d: 'Watching is not enough. Questions open after each lesson, with instant grading and an explanation. Anything you miss returns in your warm-up at 1·3·7·21-day intervals.',
    lpF5t: 'Native-language support', lpF5d: 'The interface comes in four languages: Burmese, Thai, English, and Korean. Foundation-course question explanations are also in Burmese and Thai, and lesson summaries can be translated into your native language.',
    lpF6t: 'Progress tracking', lpF6d: 'Streaks, weak skills, and watch time are recorded automatically. Admins spot at-risk students early.',
    lpF7t: 'AI essay scoring', lpF7d: 'In the GED course you write an Extended Response every Friday, graded on the real three-trait rubric. You get strengths, fixes, grammar corrections, and a next step — not only a score.',
    lpF8t: 'A starting point for every level', lpF8d: 'Every lesson is in English, so a screening test sets where you begin. Students new to English start by listening and repeating with VOA’s beginner course, then move up stage by stage.',
    lpF9t: 'Study calendar', lpF9d: 'Enter a start date and the calendar works out your study days and finish date. Preview this week, next week, and next month — and when you finish a course, the next one opens.',
    lpDayTitle: 'What a day looks like',
    lpDaySub: 'Every day has the same rhythm. Each block unlocks the next, so there is no order to think about. Shown here: a foundation course at two hours a day. The one-year GED course uses the same structure at three hours (15·155·10 min), the six-month course at four (15·215·10 min).',
    lpDayWarm: 'Warm-up', lpDayWarmD: 'Due review questions plus new ones — five in all',
    lpDayTrack: 'Subject study', lpDayTrackD: 'Foundation: English and math. GED: English, math, science, social studies',
    lpDayCheck: 'Check-in', lpDayCheckD: 'Rate your understanding · ask a question',
    lpDayMin: (n: number) => `${n} min`,
    lpRatioTitle: 'Inside a study track',
    lpRatioVideo: '40% video', lpRatioQuiz: '60% questions',
    lpRatioNote: 'The ratio keeps you from only watching. A video counts as done at 90% watched, and then the questions open. English uses even less video (30% in foundation, 20% in the GED course), leaving more time for repeating aloud, reading, and practice.',
    lpReviewTitle: 'English: watch it, then watch it again',
    lpReviewNote: 'In the foundation courses, new English lessons alternate with review days. On a review day you watch the previous lesson again and repeat aloud. Fridays end with a weekly test.',
    lpReviewGrad: 'Test',
    lpRhythmNew: 'New lesson', lpRhythmReview: 'Review',
    lpSpacedTitle: 'Missed questions don’t disappear', lpSpacedGrad: 'Done',
    lpSpacedDay: (n: number) => (n === 1 ? '1 day' : `${n} days`),
    lpSpacedNote: 'A missed question returns in the next day’s warm-up, and the gap widens each time you get it right. Four in a row and it leaves the queue; miss it again and the gap resets.',
    lpPipeTitle: 'How this curriculum was built',
    lpPipeSub: 'These lessons are not a loose collection. We started from the full public catalogues, kept only what is needed, and placed it day by day to fit each course’s daily load.',
    lpPipe1t: 'Collect the public catalogues', lpPipe1d: 'Khan Academy’s official public export, plus VOA Learning English’s beginner courses', lpPipe1n: '350,000+ rows + 121 VOA lessons',
    lpPipe2t: 'Filter to what is needed', lpPipe2d: 'Units outside the GED scope, teacher resources, and duplicate videos are removed, each with a recorded reason', lpPipe2n: '2,139 videos kept',
    lpPipe3t: 'Lay out day by day', lpPipe3d: 'Filled in order to fit the daily load of each course and level', lpPipe3n: '9 roadmaps',
    lpPipe4t: 'Prepare lesson summaries', lpPipe4d: 'Khan’s own lesson descriptions, cleaned up and translated into your language', lpPipe4n: '1,996 videos',
    lpPipe5t: 'Review every question', lpPipe5d: 'AI-drafted questions reach students only after a person approves them', lpPipe5n: 'human approval required',
    lpKick1: 'The program', lpKick2: 'Timeline design', lpKick3: 'Getting started',
    lpSlipTitle: 'Today’s plan', lpSlipDay: 'Day', lpSlipNow: 'Now',
    lpSlipDone: 'Done', lpSlipLock: 'Up next',
    lpPlanTitle: 'A path to the GED, even from zero English',
    lpPlanSub: 'An English screening sets your starting point. New to English? Start at Foundation 1. Some English? Start partway up. At B1 or above, go straight into the GED course. Foundation courses teach English (VOA’s beginner courses) and basic math, two hours a day.',
    lpColDur: 'Course', lpColWeeks: 'Weeks', lpColDays: 'Study days', lpColVideos: 'Lesson videos', lpColTopics: 'Topics covered', lpColDaily: 'Per day', lpColScope: 'Coverage',
    lpScopeF1: 'First steps A0→A1 · counting, adding, subtracting',
    lpScopeF2: 'Basic English A1→A2 · multiplication, division, fractions',
    lpScopeF3: 'GED prep A2→B1 · reading strategies · middle-school science',
    lpScope6m: 'GED, all four subjects · 4 hours a day (B2+)',
    lpScope1y: 'GED plus advanced work · 3 hours a day (B1+)',
    lpDurUnitW: 'wk', lpDurUnitD: 'days', lpDurUnitV: 'lessons', lpDurUnitM: 'min',
    lpPlanFoot: 'Every course runs Monday to Friday. Starting from Foundation 1, the full journey is 78 weeks of foundation plus a one-year GED course — about two and a half years. In the GED course your placement level drops units you already know, and Friday’s English time is essay writing.',
    lpHowTitle: 'Three steps to start',
    lpH1t: 'Create an account', lpH1d: 'Sign up with your email and choose your native language.',
    lpH2t: 'Take the English screening', lpH2d: 'Starts with easy questions to find your starting point. Nobody is turned away — you begin at Foundation 1, 2, 3, or the GED course.',
    lpH3t: 'Do today’s tasks', lpH3d: 'Just follow the videos and questions set for each day.',
    lpQuote: '"English comes first. GED study begins when you can follow the lesson. So every student starts in a different place — and arrives at the same one."',
    lpBadge1: 'Multilingual support', lpBadge2: 'No install — runs in the browser', lpBadge3: 'PC · mobile',
    lpPh1: 'Studying together, today', lpPh2: 'To graduation & beyond', lpPh3: 'A U.S. HS credential',
    lpBandTitle: 'Start today, and Day 1 is done today',
    lpBandSub: 'Sign up, take the English screening, and Day 1 opens right away.',
    lpFootNote: 'GED® is a registered trademark of the American Council on Education. This independent study program is not affiliated with ACE or GED Testing Service. Lesson videos: Khan Academy (CC BY-NC-SA), embedded from YouTube.',
  },
} as const

/** 사전의 모양 — 문자열은 string으로, 함수는 같은 인자의 문자열 함수로 넓힌다 */
type Widen<T> = {
  [K in keyof T]: T[K] extends (...a: infer A) => unknown ? (...a: A) => string
    : T[K] extends readonly unknown[] ? readonly string[] : string
}
export type Dict = Widen<typeof dict.ko>

// 번역이 없는 키는 영어로 대체
const tables: Record<UiLang, Dict> = {
  ko: dict.ko as Dict,
  en: dict.en as unknown as Dict,
  my: { ...(dict.en as unknown as Dict), ...my },
  th: { ...(dict.en as unknown as Dict), ...th },
}

export function useT(): { t: Dict; lang: UiLang } {
  const lang = useUiLang()
  return { t: tables[lang], lang }
}

/** 트랙 이름(name) → 표시 라벨. 실라버스 JSON의 한국어 label 대신 UI 언어를 따른다. */
export function trackLabel(t: Dict, track?: string): string {
  switch (track) {
    case 'math': return t.math
    case 'english': return t.english
    case 'science': return t.science
    case 'social': return t.social
    case 't0': return t.t0
    default: return track ?? ''
  }
}

export function styleLabel(t: Dict, s: string): string {
  return ({ parallel: t.styleParallel } as Record<string, string>)[s] ?? s
}

export function durationLabel(t: Dict, d: string): string {
  return ({ f1: t.df1, f2: t.df2, f3: t.df3, '6m': t.d6m, '1y': t.d1y } as Record<string, string>)[d] ?? d
}

export function levelLabel(t: Dict, l: string): string {
  return ({ basic: t.basic, inter: t.inter, adv: t.adv } as Record<string, string>)[l] ?? l
}

export function subjectLabel(t: Dict, s: string): string {
  return ({ math: t.math, rla: t.rla, science: t.science, social: t.social } as Record<string, string>)[s] ?? s
}
