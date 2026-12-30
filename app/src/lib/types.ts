/** 과정 키. f1~f3 = 기초 과정(영어 B1 미만), 6m·1y = GED 과정 */
export type Duration = 'f1' | 'f2' | 'f3' | '6m' | '1y'
export const FOUNDATION: Duration[] = ['f1', 'f2', 'f3']
export const isFoundation = (d: Duration | null | undefined): boolean => !!d && FOUNDATION.includes(d)
export type Level = 'basic' | 'inter' | 'adv'
export type Subject = 'math' | 'rla' | 'science' | 'social'
export type Lang = 'en' | 'ko' | 'zh' | 'th' | 'my'

export interface Video {
  title: string
  slug: string
  youtube_id: string | null
  youtube_url: string | null
  duration_sec: number
  course: string
  course_title: string
  unit: string
  lesson: string
  subject: Subject
  /** 영상 출처 — 저작권 표기가 다르다 (khan: CC BY-NC-SA, voa: 퍼블릭 도메인) */
  source?: 'khan' | 'voa'
}

export interface Block {
  type: 'warmup' | 'study' | 'essay' | 'integration' | 'mock' | 'weekly_test' | 'monthly_test' | 'checkin'
  minutes?: number
  note?: string
  track?: string
  label?: string
  subject?: Subject
  videos?: Video[]
  practice_minutes?: number
  /** 새 영상 없이 직전 레슨을 다시 보는 복습 블록 */
  review?: boolean
}

export interface SyllabusDay {
  week: number
  day: number
  blocks: Block[]
}

export interface SyllabusTemplate {
  duration: Duration
  label: string
  level: Level
  level_label: string
  days: SyllabusDay[]
}

export interface Question {
  subject: Subject | 'rla'
  /** 기초 과정 전용 문항이면 그 단계 */
  stage?: 'f1' | 'f2' | 'f3'
  skill_tag: string
  difficulty: number
  format: string
  purpose: 'placement' | 'practice'
  stem_i18n: Record<string, string>
  choices: { id: string; text_i18n: Record<string, string> }[]
  answer: { choice: string }
  explanation_i18n: Record<string, string>
}

/** 입학 기준이 CEFR B1 이상이라 4과목을 첫날부터 병행한다. 단일 방식. */
export type CurriculumStyle = 'parallel'

export interface Profile {
  name: string
  /** teacher = 자기 반 학생만 보는 담임 선생님, admin = 전체 관리자 */
  role: 'student' | 'teacher' | 'admin'
  nativeLang: Lang
  duration: Duration | null
  style: CurriculumStyle | null
  /** 영어 선별 결과 — 과정 진입 가능 여부와 추천 레벨을 좌우한다 */
  cefrBand: string | null
  cefrPct: number | null
  levelMath: Level | null
  levelEnglish: Level | null
  startedAt: string | null
  /** 속한 반 (없으면 null) */
  classId?: string | null
  /** 선생님이 만들어 준 계정의 로그인 아이디 (이메일 가입자는 없음) */
  loginId?: string | null
}

export const isStaff = (p: Pick<Profile, 'role'> | null | undefined): boolean =>
  p?.role === 'teacher' || p?.role === 'admin'

export interface VideoProgress {
  /** 실제로 본 구간의 길이(초). 같은 구간을 반복 재생해도 늘지 않는다. */
  watchedSeconds: number
  completed: boolean
  completedAt?: string
  /** 5초 버킷 비트맵(base64) — 여러 번 나눠 봐도 본 구간이 누적된다. */
  seen?: string
  /** 마지막 재생 위치(초) — 이어보기 지점. */
  lastPos?: number
  /** 플레이어가 실제 길이를 알려준 경우의 값. 메타데이터가 틀려도 완료 판정이 어긋나지 않는다. */
  durationSec?: number
}

export interface AttemptRecord {
  skillTag: string
  correct: boolean
  seconds: number
  at: string
  source: string
}

export interface DayState {
  /** 완료한 블록 인덱스들 */
  doneBlocks: number[]
  finished: boolean
  finishedAt?: string
  /** 체크인 자가평가 — 0 어려웠어요 · 1 보통이에요 · 2 쉬웠어요 (선생님 화면에 보인다) */
  checkin?: number
}

export const DURATION_LABEL: Record<Duration, string> = {
  f1: '기초1', f2: '기초2', f3: '기초3', '6m': '6개월', '1y': '1년',
}
export const LEVEL_LABEL: Record<Level, string> = {
  basic: '기초', inter: '중급', adv: '상급',
}
export const SUBJECT_LABEL: Record<string, string> = {
  math: '수학', rla: '영어(RLA)', science: '과학', social: '사회',
}
