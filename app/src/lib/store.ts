// 데모 모드 데이터 레이어 — localStorage 기반.
// Supabase 키(VITE_SUPABASE_URL 등)가 설정되면 lib/supabase.ts 로 교체 연결한다 (Phase 2).
import type {
  AttemptRecord, CurriculumStyle, DayState, Duration, Level, Profile, Question,
  SyllabusTemplate, VideoProgress,
} from './types'
import { isFoundation } from './types'
import { applyAnswer, dueIds, pickWarmup, questionId, type ReviewOutcome, type ReviewQueue, type WarmupPick } from './review'
import { toISO } from './schedule'
import { applyTeacherSet, type TeacherSet } from './directives'
import sampleQuestions from '../data/sample_questions.json'
import bankMath from '../data/question_bank_math.json'
import bankRla from '../data/question_bank_rla.json'
import bankFoundation from '../data/question_bank_foundation.json'

const KEY = 'ged-app-v1'

/** 완료 기준 — 영상 구간의 90% 이상 (또는 끝까지 재생) */
export const COMPLETE_RATIO = 0.9

export interface AppState {
  profile: Profile | null
  videoProgress: Record<string, VideoProgress>
  dayStates: Record<number, DayState>   // dayIndex → state
  currentDayIndex: number
  attempts: AttemptRecord[]
  attendance: Record<string, boolean>   // 'YYYY-MM-DD' → 학습함
  /** 틀린 문항의 간격 복습 큐 (문항 ID → 다음 복습 일정) */
  reviewQueue: ReviewQueue
  /** 선생님이 바꾼 설정 중 마지막으로 반영한 것의 시각 */
  teacherSetApplied?: string
}

const empty: AppState = {
  profile: null, videoProgress: {}, dayStates: {}, currentDayIndex: 0,
  attempts: [], attendance: {}, reviewQueue: {},
}

function load(): AppState {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? { ...empty, ...JSON.parse(raw) } : { ...empty }
  } catch {
    return { ...empty }
  }
}

let state: AppState = load()
const listeners = new Set<() => void>()

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* 무시 */ }
  listeners.forEach((fn) => fn())
}

export const store = {
  get: () => state,
  subscribe(fn: () => void) {
    listeners.add(fn)
    return () => { listeners.delete(fn) }
  },

  setProfile(p: Profile) { state = { ...state, profile: p }; save() },

  /**
   * 다른 과정으로 넘어간다 (기초1 → 기초2 → 기초3 → 재선별 후 GED 과정).
   * 일차·블록 진행은 과정마다 따로이므로 초기화하고, 시청·풀이 기록은 남긴다.
   * next가 null이면 영어 선별부터 다시 본다.
   */
  startCourse(next: Duration | null) {
    if (!state.profile) return
    state = {
      ...state,
      dayStates: {}, currentDayIndex: 0,
      profile: next
        ? { ...state.profile, duration: next, style: 'parallel', levelMath: 'basic',
            levelEnglish: 'basic', startedAt: toISO(new Date()) }
        : { ...state.profile, duration: null, cefrBand: null, cefrPct: null,
            levelMath: null, levelEnglish: null },
    }
    save()
  },

  /** 서버 상태로 로컬 전체 교체 (Supabase 로그인 시) */
  hydrate(partial: Partial<AppState>) {
    state = { ...empty, ...partial }
    save()
  },
  logout() { state = { ...empty }; localStorage.removeItem(KEY); save() },
  reset() { this.logout() },

  /** 선생님이 바꾼 설정(과정·레벨·시작일·선별 재응시)을 반영한다. 반영한 것이 있으면 true */
  applyDirectives(set: TeacherSet | null | undefined): boolean {
    if (!state.profile) return false
    const next = applyTeacherSet(state as AppState & { profile: NonNullable<AppState['profile']> }, set, toISO(new Date()))
    if (!next) return false
    state = next
    save()
    return true
  },

  markAttendanceToday() {
    // 학생이 있는 곳의 날짜로 기록한다 (UTC로 적으면 아침 7시 전 학습이 전날로 들어간다)
    const today = toISO(new Date())
    if (!state.attendance[today]) {
      state = { ...state, attendance: { ...state.attendance, [today]: true } }
      save()
    }
  },

  /**
   * 시청 구간 기록. Lesson 화면이 5초 버킷 비트맵을 넘기면 본 구간 길이를 다시 계산한다.
   * `ended`(영상 끝까지 재생)는 비율과 무관하게 완료로 인정한다 — 끝까지 봤는데
   * 완료가 안 되는 상황을 만들지 않기 위함.
   */
  recordWatch(
    videoRef: string,
    { seen, watchedSeconds, durationSec, lastPos, ended }: {
      seen: string; watchedSeconds: number; durationSec: number; lastPos: number; ended?: boolean
    },
  ) {
    const prev = state.videoProgress[videoRef] ?? { watchedSeconds: 0, completed: false }
    const watched = Math.max(prev.watchedSeconds, watchedSeconds)
    const completed = prev.completed || ended === true || watched >= durationSec * COMPLETE_RATIO
    state = {
      ...state,
      videoProgress: {
        ...state.videoProgress,
        [videoRef]: {
          watchedSeconds: watched, completed, seen, durationSec,
          lastPos: Math.max(prev.lastPos ?? 0, Math.round(lastPos)),
          completedAt: completed && !prev.completed ? new Date().toISOString() : prev.completedAt,
        },
      },
    }
    if (completed && !prev.completed) this.markAttendanceToday()   // 영상 하나를 끝까지 봤으면 그날 학습한 것이다
    save()
  },

  completeBlock(dayIndex: number, blockIndex: number, totalRequired: number) {
    const ds = state.dayStates[dayIndex] ?? { doneBlocks: [], finished: false }
    if (ds.doneBlocks.includes(blockIndex)) return
    const doneBlocks = [...ds.doneBlocks, blockIndex]
    const finished = doneBlocks.length >= totalRequired
    const next: DayState = {
      doneBlocks, finished,
      finishedAt: finished ? new Date().toISOString() : ds.finishedAt,
    }
    state = {
      ...state,
      dayStates: { ...state.dayStates, [dayIndex]: next },
      currentDayIndex: finished ? Math.max(state.currentDayIndex, dayIndex + 1) : state.currentDayIndex,
    }
    this.markAttendanceToday()
    save()
  },

  /** 체크인 자가평가를 남긴다 (0 어려움 · 1 보통 · 2 쉬움) */
  setCheckin(dayIndex: number, value: number) {
    const ds = state.dayStates[dayIndex] ?? { doneBlocks: [], finished: false }
    state = { ...state, dayStates: { ...state.dayStates, [dayIndex]: { ...ds, checkin: value } } }
    save()
  },

  advanceDay() {
    state = { ...state, currentDayIndex: state.currentDayIndex + 1 }
    save()
  },

  recordAttempt(a: AttemptRecord) {
    state = { ...state, attempts: [...state.attempts, a] }
    // 블록을 다 끝내지 못했어도 문제를 풀었으면 그날 학습한 것이다 (선생님 화면의 '하는 중')
    this.markAttendanceToday()
    save()
  },

  /** 문항 풀이 결과를 간격 복습 큐에 반영하고, 학생에게 보여줄 결과를 돌려준다. */
  reviewAnswer(questionKey: string, correct: boolean): ReviewOutcome {
    const { queue, outcome } = applyAnswer(state.reviewQueue ?? {}, questionKey, correct, toISO(new Date()))
    if (queue !== state.reviewQueue) { state = { ...state, reviewQueue: queue }; save() }
    return outcome
  },
}

// ───────────────────────── 실라버스 로딩 (12개 JSON, 코드 스플리팅)
const templates = import.meta.glob<SyllabusTemplate>('../data/syllabus/*.json', { import: 'default' })

export async function loadTemplate(
  duration: Duration, level: Level, style: CurriculumStyle = 'parallel',
): Promise<SyllabusTemplate> {
  const key = `../data/syllabus/${duration}_${level}_${style}.json`
  const loader = templates[key]
  if (!loader) throw new Error(`실라버스 템플릿 없음: ${duration}_${level}_${style}`)
  return loader()
}

// ───────────────────────── 문항
export function getQuestions(): Question[] {
  return [
    ...(sampleQuestions as { questions: Question[] }).questions,
    ...(bankMath as { questions: Question[] }).questions,
    ...(bankRla as { questions: Question[] }).questions,
    ...(bankFoundation as { questions: Question[] }).questions,
  ]
}

export function placementQuestions(subject: 'math' | 'rla'): Question[] {
  return getQuestions().filter((q) => q.purpose === 'placement' && q.subject === subject)
}

export function practiceQuestions(subject: string, n: number, stage?: Duration | null): Question[] {
  const all = getQuestions()
  if (stage && isFoundation(stage)) {
    // 기초 과정 학생에게 GED 수준 문항을 내면 읽지도 못한다. 그 단계 문항만 쓰고,
    // 없으면 빈 배열을 돌려준다 (호출부가 '준비 중'으로 처리).
    const own = all.filter((q) => q.stage === stage && q.subject === subject)
    const src = own.length > 0 ? own : all.filter((q) => q.stage === stage && q.subject === 'rla')
    return [...src].sort(() => Math.random() - 0.5).slice(0, n)
  }
  const ged = all.filter((q) => !q.stage)
  const pool = ged.filter((q) => q.purpose === 'practice' && q.subject === subject)
  const fallback = ged.filter((q) => q.subject === subject)
  const src = pool.length > 0 ? pool : fallback
  return [...src].sort(() => Math.random() - 0.5).slice(0, n)
}

export function scoreToLevel(pct: number): Level {
  if (pct >= 80) return 'adv'
  if (pct >= 50) return 'inter'
  return 'basic'
}

// ───────────────────────── 간격 복습 (워밍업)
export type QuizItem = WarmupPick<Question>

export function asQuizItems(qs: Question[]): QuizItem[] {
  return qs.map((q) => ({ q, id: questionId(q), review: false }))
}

/**
 * 워밍업 문항: 복습 날짜가 된 오답을 먼저 내고, 남는 자리는 영어·수학 새 문항을 섞어 채운다.
 * 큐에는 이전 과정에서 틀린 문항도 남아 있으므로 과정이 바뀌어도 복습은 이어진다.
 */
export function warmupItems(n: number, stage?: Duration | null): QuizItem[] {
  const byId = new Map(getQuestions().map((q) => [questionId(q), q]))
  const math = practiceQuestions('math', n, stage)
  const rla = practiceQuestions('rla', n, stage)
  // 기초3은 과학도 배우므로 새 문항에 과학을 섞는다
  const sci = stage === 'f3' ? practiceQuestions('science', n, stage) : []
  const filler: Question[] = []
  for (let i = 0; i < n; i++) {
    if (math[i]) filler.push(math[i])
    if (rla[i]) filler.push(rla[i])
    if (sci[i]) filler.push(sci[i])
  }
  return pickWarmup(state.reviewQueue ?? {}, toISO(new Date()), n, byId, filler, questionId)
}

/** 복습 큐 현황 — 오늘 낼 문항 수와 전체 대기 수 */
export function reviewCounts(queue: ReviewQueue | undefined): { due: number; total: number } {
  const q = queue ?? {}
  return { due: dueIds(q, toISO(new Date())).length, total: Object.keys(q).length }
}
