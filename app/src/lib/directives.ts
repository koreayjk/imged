// 선생님이 바꾼 설정(profiles.teacher_set)을 학생 상태에 반영한다.
//
// 선생님이 학생의 저장 데이터를 직접 고치면, 그때 접속해 있던 학생 앱이 자기 상태를
// 통째로 다시 저장하면서 덮어써 버린다. 그래서 선생님은 '무엇을 바꾸라'는 지시만 남기고,
// 학생 앱이 접속할 때 스스로 반영한다. 지시는 키마다 시각(at)이 붙어 있고,
// 학생 쪽은 마지막으로 반영한 시각(teacherSetApplied)보다 새로운 것만 적용한다.
// 선생님 화면도 같은 함수로 '반영된 뒤의 모습'을 미리 계산한다.
import type { DayState, Duration, Level, Profile } from './types'

export type DirectiveKey = 'duration' | 'levelMath' | 'levelEnglish' | 'startedAt' | 'rescreen'
export type TeacherSet = Partial<Record<DirectiveKey, { v: unknown; at: string }>>

/** 지시가 적용되는 부분만 뽑은 학생 상태 */
export interface DirectiveState {
  profile: Pick<Profile, 'duration' | 'style' | 'cefrBand' | 'cefrPct' | 'levelMath' | 'levelEnglish' | 'startedAt'>
  dayStates: Record<number, DayState>
  currentDayIndex: number
  teacherSetApplied?: string
}

const DURATIONS: Duration[] = ['f1', 'f2', 'f3', '6m', '1y']
const LEVELS: Level[] = ['basic', 'inter', 'adv']
const FOUNDATION = new Set<Duration>(['f1', 'f2', 'f3'])
/** 선별 테스트 없이 선생님이 과정을 정해 준 학생에게 남기는 밴드 (과정 진입 조건을 통과시키기 위함) */
const BAND_FOR: Record<Duration, string> = { f1: 'pre_a1', f2: 'a1', f3: 'a2', '1y': 'b1', '6m': 'b2' }

const isDuration = (v: unknown): v is Duration => DURATIONS.includes(v as Duration)
const isLevel = (v: unknown): v is Level => LEVELS.includes(v as Level)
const isDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)

/** 아직 반영하지 않은 지시를 시각순으로, 같은 시각(=선생님이 한 번에 저장한 것)끼리 묶는다. */
export function pendingGroups(set: TeacherSet | null | undefined, applied?: string): { at: string; keys: Partial<Record<DirectiveKey, unknown>> }[] {
  const groups = new Map<string, Partial<Record<DirectiveKey, unknown>>>()
  for (const [key, entry] of Object.entries(set ?? {})) {
    if (!entry || typeof entry.at !== 'string') continue
    if (applied && entry.at <= applied) continue
    const g = groups.get(entry.at) ?? {}
    g[key as DirectiveKey] = entry.v
    groups.set(entry.at, g)
  }
  return [...groups.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([at, keys]) => ({ at, keys }))
}

/** 반영할 지시가 없으면 null, 있으면 반영한 새 상태. */
export function applyTeacherSet<S extends DirectiveState>(s: S, set: TeacherSet | null | undefined, today: string): S | null {
  const groups = pendingGroups(set, s.teacherSetApplied)
  if (groups.length === 0) return null

  let profile = { ...s.profile }
  let dayStates = s.dayStates
  let currentDayIndex = s.currentDayIndex

  for (const { keys } of groups) {
    if (keys.rescreen === true) {
      // 영어 선별부터 다시 — 일차 진행은 과정마다 따로이므로 초기화한다 (시청·풀이 기록은 남는다)
      profile = { ...profile, duration: null, cefrBand: null, cefrPct: null, levelMath: null, levelEnglish: null }
      dayStates = {}
      currentDayIndex = 0
    }
    if (isDuration(keys.duration) && keys.duration !== profile.duration) {
      profile = {
        ...profile, duration: keys.duration, style: 'parallel',
        levelMath: 'basic', levelEnglish: 'basic', startedAt: today,
        cefrBand: profile.cefrBand ?? BAND_FOR[keys.duration],
      }
      dayStates = {}
      currentDayIndex = 0
    }
    if (isLevel(keys.levelMath)) profile.levelMath = keys.levelMath
    if (isLevel(keys.levelEnglish)) profile.levelEnglish = keys.levelEnglish
    if (isDate(keys.startedAt)) profile.startedAt = keys.startedAt
  }
  // 기초 과정은 기초 레벨 템플릿만 있다
  if (profile.duration && FOUNDATION.has(profile.duration)) {
    profile.levelMath = 'basic'
    profile.levelEnglish = 'basic'
  }
  return {
    ...s, profile: { ...s.profile, ...profile }, dayStates, currentDayIndex,
    teacherSetApplied: groups[groups.length - 1].at,
  }
}
