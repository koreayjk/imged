import { useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAppState } from '../lib/useStore'
import { store } from '../lib/store'
import { useT, durationLabel } from '../lib/i18n'
import { loadYouTubeApi } from '../lib/youtube'
import {
  TEST, starterItems, mainItems, score, scoreStarter, shuffled,
  type Item, type Result, type StarterResult,
} from '../lib/screening'
import type { Duration } from '../lib/types'

/** 강의 이해 문항에 딸린 실제 칸 아카데미 영상 */
function LessonVideo({ videoId }: { videoId: string }) {
  const host = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let dead = false
    let player: { destroy?: () => void } | null = null
    loadYouTubeApi().then((YT) => {
      if (dead || !host.current) return
      player = new YT.Player(host.current, { videoId, playerVars: { rel: 0, modestbranding: 1 } })
    })
    return () => { dead = true; player?.destroy?.() }
  }, [videoId])
  return <div className="scr-video"><div ref={host} /></div>
}

/** 기초 과정 배치 결과 — 탈락 통보가 아니라 시작점을 알려준다 */
function FoundationReport({ course, cefr, starter, main, onStart }: {
  course: Duration; cefr: string; starter: StarterResult | null; main: Result | null; onStart: () => void
}) {
  const { t } = useT()
  const desc: Record<string, string> = { f1: t.fnd1Desc, f2: t.fnd2Desc, f3: t.fnd3Desc }
  return (
    <div className="page narrow">
      <p className="step-label">{t.scrStep}</p>
      <h1>{t.scrResultTitle}</h1>
      <div className="card scr-verdict hold">
        <div className="scr-band">{cefr}</div>
        <div className="scr-course">{durationLabel(t, course)}</div>
        <p>{t.scrFoundation(durationLabel(t, course))}</p>
      </div>
      <div className="card">
        <h3>{durationLabel(t, course)}</h3>
        <p className="muted">{desc[course]}</p>
        <p className="muted small">{t.fndPath}</p>
      </div>
      {starter && (
        <div className="card">
          <h3>{t.scrBreakdown}</h3>
          <ul className="scr-sections">
            {starter.tiers.map((x) => (
              <li key={x.tier}>
                <span>{[t.scrTier1, t.scrTier2, t.scrTier3][x.tier - 1]}</span>
                <span className="scr-bar"><i style={{ width: `${(x.correct / x.total) * 100}%` }} /></span>
                <b>{x.correct}/{x.total}</b>
              </li>
            ))}
          </ul>
        </div>
      )}
      {main?.blockedByLesson && <p className="muted small">{t.scrLessonGate}</p>}
      <button className="primary" onClick={onStart}>{t.scrStartCourse(durationLabel(t, course))}</button>
      <p className="muted small">{t.scrNotCert}</p>
    </div>
  )
}

function GedReport({ result, onContinue }: { result: Result; onContinue: () => void }) {
  const { t } = useT()
  const label: Record<string, string> = { reading: t.scrReading, lesson: t.scrLesson, vocabulary: t.scrVocab }
  return (
    <div className="page narrow">
      <p className="step-label">{t.scrStep}</p>
      <h1>{t.scrResultTitle}</h1>
      <div className="card scr-verdict pass">
        <div className="scr-band">{result.band.cefr}</div>
        <div className="scr-pct">{result.pct}%</div>
        <p>{t.scrPass(result.band.cefr)}</p>
      </div>
      <div className="card">
        <h3>{t.scrBreakdown}</h3>
        <ul className="scr-sections">
          {result.sections.map((s) => (
            <li key={s.id}>
              <span>{label[s.id] ?? s.id}</span>
              <span className="scr-bar"><i style={{ width: `${s.pct}%` }} /></span>
              <b>{s.correct}/{s.total}</b>
            </li>
          ))}
        </ul>
      </div>
      {result.band.force_duration === '1y' && <div className="card scr-note"><p>{t.scrForce1y}</p></div>}
      <button className="primary" onClick={onContinue}>{t.scrContinue}</button>
      <p className="muted small">{t.scrNotCert}</p>
    </div>
  )
}

export default function Screening() {
  const { profile } = useAppState()
  const { t } = useT()
  const nav = useNavigate()

  const [phase, setPhase] = useState<'starter' | 'main'>('starter')
  const [idx, setIdx] = useState(0)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [starter, setStarter] = useState<StarterResult | null>(null)
  const [main, setMain] = useState<Result | null>(null)
  const [done, setDone] = useState(false)

  const items = useMemo(() => (phase === 'starter' ? starterItems() : mainItems()), [phase])
  const item: Item | undefined = items[idx]
  // 응시할 때마다 보기 순서를 섞는다
  const choices = useMemo(() => (item ? shuffled(item.choices) : []), [item])

  if (!profile) return <Navigate to="/login" replace />
  if (profile.role === 'admin') return <Navigate to="/admin" replace />

  function finishFoundation(course: Duration, band: string, pct: number | null) {
    store.setProfile({ ...profile!, cefrBand: band, cefrPct: pct })
    store.startCourse(course)
    nav('/today')
  }

  if (done) {
    const course = main ? main.foundation : starter?.place
    if (course) {
      const cefr = main ? main.band.cefr : starter!.cefr
      // 강의 관문에 걸려 내려온 경우 총점 밴드(B1)를 그대로 쓰면 안 된다 → A2로 기록
      const band = main ? (main.band.allow ? 'a2' : main.band.id) : starter!.band
      return (
        <FoundationReport
          course={course} cefr={cefr} starter={main ? null : starter} main={main}
          onStart={() => finishFoundation(course, band, main ? main.pct : null)}
        />
      )
    }
    return (
      <GedReport
        result={main!}
        onContinue={() => {
          store.setProfile({
            ...profile!, cefrBand: main!.band.id, cefrPct: main!.pct,
            duration: main!.band.force_duration ?? null,
          })
          nav('/setup')
        }}
      />
    )
  }

  function choose(choiceId: string) {
    const next = { ...answers, [item!.id]: choiceId }
    setAnswers(next)
    if (idx + 1 < items.length) { setIdx(idx + 1); return }
    if (phase === 'starter') {
      const r = scoreStarter(next)
      setStarter(r)
      if (r.place) { setDone(true); return }      // 기초 과정 배치 — 여기서 끝
      setPhase('main'); setIdx(0)                 // 통과 — GED 과정 가능 여부를 본다
      return
    }
    setMain(score(next))
    setDone(true)
  }

  if (!item) return null
  const section = phase === 'main' ? TEST.sections.find((s) => s.items.some((i) => i.id === item.id)) : null
  const passage = item.passage_id ? TEST.passages[item.passage_id] : null
  const total = starterItems().length + (phase === 'main' ? mainItems().length : 0)
  const at = (phase === 'main' ? starterItems().length : 0) + idx + 1
  const sectionName = phase === 'starter'
    ? [t.scrTier1, t.scrTier2, t.scrTier3][(item.tier ?? 1) - 1]
    : section?.id === 'reading' ? t.scrReading : section?.id === 'lesson' ? t.scrLesson : t.scrVocab

  return (
    <div className="page narrow">
      <p className="step-label">{t.scrStep}</p>
      <h1>{t.scrTitle}</h1>
      <p className="muted">{phase === 'starter' ? t.scrIntro : t.scrIntro2}</p>

      <div className="progressbar thin"><div style={{ width: `${((at - 1) / total) * 100}%` }} /></div>
      <div className="muted small scr-count">{t.scrCount(at, total)} · {sectionName}</div>

      {item.passage && <div className="card scr-passage"><p>{item.passage}</p></div>}
      {passage && (
        <div className="card scr-passage">
          <h3>{passage.title}</h3>
          {passage.text.split('\n\n').map((para, i) => <p key={i}>{para}</p>)}
        </div>
      )}
      {item.video_id && <LessonVideo videoId={item.video_id} />}

      <div className="card">
        <p className="scr-stem">{section?.id === 'vocabulary' ? <b>{item.stem}</b> : item.stem}</p>
        <div className="choices">
          {choices.map((c) => (
            <button key={c.id} className="choice" data-choice={c.id} onClick={() => choose(c.id)}>{c.text}</button>
          ))}
        </div>
      </div>
    </div>
  )
}
