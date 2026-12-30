// 간격 복습 큐 — 틀린 문항을 1·3·7·21일 간격으로 워밍업에 다시 낸다.
//
// 규칙
//  · 틀리면 큐에 넣고 다음 날 다시 낸다 (이미 큐에 있던 문항을 또 틀리면 처음 간격으로 되돌린다).
//  · 복습 날짜가 된 문항을 맞히면 간격이 1 → 3 → 7 → 21일로 벌어진다.
//  · 네 번 연속 맞히면(= 21일 뒤 복습까지 맞히면) 큐에서 졸업한다.
//  · 복습 날짜가 되기 전에 우연히 맞힌 것은 세지 않는다 — 간격을 두고 떠올리는 것이 핵심이라서다.
//
// 날짜는 학생의 현지 달력 날짜('YYYY-MM-DD')다. 순수 함수만 두어 Node에서 그대로 검증한다.
import type { Question } from './types'

export const INTERVALS = [1, 3, 7, 21] as const

export interface ReviewItem {
  /** 지금까지 연속으로 맞힌 복습 횟수 (0~3). INTERVALS[step]일 간격으로 대기 중 */
  step: number
  /** 다음 복습 날짜 */
  due: string
  /** 처음 틀린 날짜 */
  addedAt: string
  /** 틀린 횟수 — 여러 번 틀린 문항을 먼저 낸다 */
  lapses: number
}
export type ReviewQueue = Record<string, ReviewItem>

export type ReviewOutcome =
  | { kind: 'none' }                       // 큐에 없는 문항을 맞힘
  | { kind: 'early' }                      // 복습 날짜 전에 맞힘 — 변화 없음
  | { kind: 'added'; inDays: number }      // 처음 틀림 → 큐에 등록
  | { kind: 'reset'; inDays: number }      // 복습 중 다시 틀림 → 처음 간격으로
  | { kind: 'advanced'; inDays: number }   // 복습 정답 → 간격 늘어남
  | { kind: 'graduated' }                  // 네 번 연속 정답 → 졸업

export function addDays(iso: string, n: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(y, m - 1, d + n)
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
}

/** 문항의 고정 ID. 문제은행에 id 필드가 없어 과목·스킬·문제 본문으로 만든다. */
export function questionId(q: Pick<Question, 'subject' | 'skill_tag' | 'stem_i18n'>): string {
  const s = `${q.subject}|${q.skill_tag}|${q.stem_i18n.en ?? Object.values(q.stem_i18n)[0] ?? ''}`
  let h = 5381
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0
  return h.toString(36)
}

/** 한 문항에 답한 결과를 큐에 반영한다. 원본은 건드리지 않고 새 큐를 돌려준다. */
export function applyAnswer(
  queue: ReviewQueue, id: string, correct: boolean, today: string,
): { queue: ReviewQueue; outcome: ReviewOutcome } {
  const item = queue[id]
  if (!correct) {
    const next: ReviewItem = {
      step: 0, due: addDays(today, INTERVALS[0]),
      addedAt: item?.addedAt ?? today, lapses: (item?.lapses ?? 0) + 1,
    }
    return {
      queue: { ...queue, [id]: next },
      outcome: { kind: item ? 'reset' : 'added', inDays: INTERVALS[0] },
    }
  }
  if (!item) return { queue, outcome: { kind: 'none' } }
  if (today < item.due) return { queue, outcome: { kind: 'early' } }
  const step = item.step + 1
  if (step >= INTERVALS.length) {
    const rest = { ...queue }
    delete rest[id]
    return { queue: rest, outcome: { kind: 'graduated' } }
  }
  return {
    queue: { ...queue, [id]: { ...item, step, due: addDays(today, INTERVALS[step]) } },
    outcome: { kind: 'advanced', inDays: INTERVALS[step] },
  }
}

/** 오늘 복습할 문항 ID. 오래 밀린 것, 많이 틀린 것부터. */
export function dueIds(queue: ReviewQueue, today: string): string[] {
  return Object.keys(queue)
    .filter((id) => queue[id].due <= today)
    .sort((a, b) =>
      queue[a].due.localeCompare(queue[b].due) || queue[b].lapses - queue[a].lapses || a.localeCompare(b))
}

export interface WarmupPick<Q> { q: Q; id: string; review: boolean }

/**
 * 워밍업 문항을 고른다. 복습 날짜가 된 문항을 먼저 넣고, 남는 자리는 새 문항으로 채운다.
 * 문제은행에서 사라진 문항은 건너뛴다.
 */
export function pickWarmup<Q>(
  queue: ReviewQueue, today: string, n: number,
  byId: Map<string, Q>, filler: Q[], idOf: (q: Q) => string,
): WarmupPick<Q>[] {
  const out: WarmupPick<Q>[] = []
  const used = new Set<string>()
  for (const id of dueIds(queue, today)) {
    if (out.length >= n) break
    const q = byId.get(id)
    if (!q) continue
    out.push({ q, id, review: true })
    used.add(id)
  }
  for (const q of filler) {
    if (out.length >= n) break
    const id = idOf(q)
    if (used.has(id)) continue
    used.add(id)
    out.push({ q, id, review: false })
  }
  return out
}
