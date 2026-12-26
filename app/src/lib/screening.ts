// 영어 선별 테스트 — 어느 과정에서 시작할지 정한다.
// 1단계(기초 가늠) → 통과 시 2단계(GED 과정 가능 여부). 일반 CEFR 시험이 아니라
// 우리 콘텐츠(GED형 지문 + 실제 칸 아카데미 강의)로 직접 검증한다.
import raw from '../data/screening_test.json'
import type { Duration, Level } from './types'

export interface Choice { id: string; text: string }
export interface Item {
  id: string
  stem: string
  choices: Choice[]
  answer: string
  tier?: number
  passage?: string
  passage_id?: string
  video_id?: string
}
export interface Section {
  id: 'reading' | 'lesson' | 'vocabulary'
  weight: number
  gate_min_pct?: number
  items: Item[]
}
export interface Band {
  id: string
  max_pct: number
  cefr: string
  allow: boolean
  foundation?: Duration
  force_duration?: Duration
  level_hint?: Level
}
export interface Passage { title: string; text: string }

export const TEST = raw as unknown as {
  version: number
  time_limit_min: number
  starter: { pass_per_tier: number; place: Record<string, Duration>; items: Item[] }
  sections: Section[]
  passages: Record<string, Passage>
  bands: Band[]
}

export const starterItems = (): Item[] => TEST.starter.items
export const mainItems = (): Item[] => TEST.sections.flatMap((s) => s.items)

/** 보기 순서를 섞는다. 정답 위치가 한쪽에 몰려 있으면 한 줄로 찍어도 통과하기 때문. */
export function shuffled<T>(xs: T[]): T[] {
  const a = [...xs]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export interface StarterResult {
  tiers: { tier: number; correct: number; total: number }[]
  /** 통과하지 못한 첫 티어에 해당하는 기초 과정. 모두 통과하면 null → 2단계로 */
  place: Duration | null
  cefr: string
  band: string
}

const STARTER_BAND: Record<string, { cefr: string; band: string }> = {
  f1: { cefr: 'A1 미만', band: 'pre_a1' },
  f2: { cefr: 'A1', band: 'a1' },
  f3: { cefr: 'A2', band: 'a2' },
}

export function scoreStarter(answers: Record<string, string>): StarterResult {
  const tiers = [1, 2, 3].map((tier) => {
    const items = TEST.starter.items.filter((i) => i.tier === tier)
    return { tier, total: items.length, correct: items.filter((i) => answers[i.id] === i.answer).length }
  })
  const failed = tiers.find((t) => t.correct < TEST.starter.pass_per_tier)
  const place = failed ? TEST.starter.place[String(failed.tier)] : null
  const meta = place ? STARTER_BAND[place] : { cefr: 'A2+', band: 'a2' }
  return { tiers, place, ...meta }
}

export interface SectionScore { id: string; correct: number; total: number; pct: number }
export interface Result {
  pct: number
  band: Band
  sections: SectionScore[]
  /** 강의 이해 구간을 통과하지 못해 총점과 무관하게 막힌 경우 */
  blockedByLesson: boolean
  /** GED 과정 진입 가능 */
  allow: boolean
  /** GED 과정이 안 되면 들어갈 기초 과정 */
  foundation: Duration | null
}

export function score(answers: Record<string, string>): Result {
  let got = 0
  let max = 0
  const sections: SectionScore[] = []
  let blockedByLesson = false

  for (const s of TEST.sections) {
    const correct = s.items.filter((i) => answers[i.id] === i.answer).length
    const pct = s.items.length ? Math.round((correct / s.items.length) * 100) : 0
    sections.push({ id: s.id, correct, total: s.items.length, pct })
    got += correct * s.weight
    max += s.items.length * s.weight
    // 강의를 못 따라가면 영상 기반 프로그램 자체가 성립하지 않는다 — 총점과 별개의 관문
    if (s.gate_min_pct != null && pct < s.gate_min_pct) blockedByLesson = true
  }

  const pct = max ? Math.round((got / max) * 100) : 0
  const band = TEST.bands.find((b) => pct <= b.max_pct) ?? TEST.bands[TEST.bands.length - 1]
  const allow = band.allow && !blockedByLesson
  return { pct, band, sections, blockedByLesson, allow, foundation: allow ? null : 'f3' }
}
