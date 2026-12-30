// 선생님 현황판용 계산 — 학생 한 명의 저장 상태에서 '오늘 했는지, 뒤처졌는지, 도움이 필요한지'를 뽑는다.
import type { AttemptRecord, DayState } from './types'
import type { ReviewQueue } from './review'
import { toISO } from './schedule'

export interface StudentActivity {
  startedAt: string | null
  /** 과정이 정해졌는지 (선별 테스트를 마쳤거나 선생님이 정해 줬는지) */
  placed: boolean
  dayStates: Record<number, DayState>
  attempts: AttemptRecord[]
  attendance: Record<string, boolean>
  reviewQueue: ReviewQueue
}

export type Flag = 'notStarted' | 'inactive' | 'behind' | 'lowAccuracy' | 'struggling'

export interface StudentSummary {
  today: 'done' | 'partial' | 'none'
  /** 오늘까지 최근 7일 (오래된 날 → 오늘) */
  week: { date: string; on: boolean; weekend: boolean }[]
  doneDays: number
  /** 시작일부터 어제까지의 학습일(월~금) 수. 시작 전이면 null */
  expectedDays: number | null
  behind: number
  /** 최근 20문항 정답률 */
  recentPct: number | null
  attempts: number
  reviewDue: number
  /** 최근 체크인 응답 (0 어려움 · 1 보통 · 2 쉬움), 최신순 */
  checkins: number[]
  streak: number
  flags: Flag[]
}

export const BEHIND_DAYS = 5
export const INACTIVE_STUDY_DAYS = 3
export const LOW_ACCURACY_PCT = 50

const isWeekday = (d: Date) => d.getDay() >= 1 && d.getDay() <= 5
const at0 = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00`)
const shift = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x }

/** from부터 to까지(양끝 포함) 월~금 날짜 수 */
export function weekdaysBetween(fromISO: string, toISODate: string): number {
  const end = at0(toISODate)
  let n = 0
  for (let d = at0(fromISO), guard = 0; d <= end && guard < 4000; d = shift(d, 1), guard++) if (isWeekday(d)) n++
  return n
}

export function summarize(a: StudentActivity, now = new Date()): StudentSummary {
  const today = toISO(now)
  const days = Object.values(a.dayStates ?? {})
  const doneDays = days.filter((d) => d.finished).length
  const finishedToday = days.some((d) => d.finished && d.finishedAt && toISO(new Date(d.finishedAt)) === today)
  const attendance = a.attendance ?? {}

  const week = [...Array(7)].map((_, i) => {
    const d = shift(now, i - 6)
    return { date: toISO(d), on: !!attendance[toISO(d)], weekend: !isWeekday(d) }
  })

  let streak = 0
  for (let i = 0; i < 400; i++) {
    if (attendance[toISO(shift(now, -i))]) streak++
    else if (i > 0) break
  }

  const started = a.placed && !!a.startedAt && a.startedAt.slice(0, 10) <= today
  const yesterday = toISO(shift(now, -1))
  const expectedDays = started ? weekdaysBetween(a.startedAt!, yesterday) : null
  const behind = expectedDays === null ? 0 : Math.max(0, expectedDays - doneDays)

  const recent = (a.attempts ?? []).slice(-20)
  const recentPct = recent.length ? Math.round((recent.filter((x) => x.correct).length / recent.length) * 100) : null

  const checkins = days
    .filter((d) => typeof d.checkin === 'number' && d.finishedAt)
    .sort((x, y) => (x.finishedAt! < y.finishedAt! ? 1 : -1))
    .map((d) => d.checkin as number)

  const flags: Flag[] = []
  if (!a.placed) flags.push('notStarted')
  if (started) {
    // 오늘을 뺀 직전 학습일 3일 동안 한 번도 안 했고, 오늘도 아직이면 '미학습'
    const lastStudyDays: string[] = []
    for (let i = 1; lastStudyDays.length < INACTIVE_STUDY_DAYS && i < 15; i++) {
      const d = shift(now, -i)
      if (isWeekday(d)) lastStudyDays.push(toISO(d))
    }
    const oldest = lastStudyDays[lastStudyDays.length - 1]
    if (a.startedAt!.slice(0, 10) <= oldest && !attendance[today] && lastStudyDays.every((d) => !attendance[d])) flags.push('inactive')
    if (behind >= BEHIND_DAYS) flags.push('behind')
  }
  if (recent.length >= 10 && recentPct !== null && recentPct < LOW_ACCURACY_PCT) flags.push('lowAccuracy')
  if (checkins.slice(0, 3).filter((c) => c === 0).length >= 2) flags.push('struggling')

  const queue = Object.values(a.reviewQueue ?? {})
  return {
    today: finishedToday ? 'done' : attendance[today] ? 'partial' : 'none',
    week, doneDays, expectedDays, behind, recentPct,
    attempts: (a.attempts ?? []).length,
    reviewDue: queue.filter((q) => q.due <= today).length,
    checkins, streak, flags,
  }
}

/** 스킬별 정답률 — 약한 순 */
export function skillBreakdown(attempts: AttemptRecord[]): { tag: string; total: number; wrong: number; pct: number }[] {
  const by = new Map<string, { total: number; wrong: number }>()
  for (const x of attempts ?? []) {
    const s = by.get(x.skillTag) ?? { total: 0, wrong: 0 }
    s.total++
    if (!x.correct) s.wrong++
    by.set(x.skillTag, s)
  }
  return [...by.entries()]
    .map(([tag, s]) => ({ tag, ...s, pct: Math.round(((s.total - s.wrong) / s.total) * 100) }))
    .sort((x, y) => x.pct - y.pct || y.total - x.total)
}
