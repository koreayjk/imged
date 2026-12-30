import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAppState } from '../lib/useStore'
import { isFoundation } from '../lib/types'
import { store, practiceQuestions, warmupItems, asQuizItems, type QuizItem } from '../lib/store'
import type { ReviewOutcome } from '../lib/review'
import { useRoadmap, blockTitle } from '../lib/roadmap'
import { useT } from '../lib/i18n'

function txt(i18n: Record<string, string>, lang: string) {
  return i18n[lang] ?? i18n.en ?? Object.values(i18n)[0] ?? ''
}

export default function Quiz() {
  const { dayIndex = '0', blockIndex = '0' } = useParams()
  const nav = useNavigate()
  const state = useAppState()
  const { t } = useT()
  const p = state.profile!
  const { roadmap } = useRoadmap(p.duration, p.levelMath, p.levelEnglish, p.style)

  const di = Number(dayIndex); const bi = Number(blockIndex)
  const block = roadmap?.days[di]?.blocks[bi]

  const items: QuizItem[] = useMemo(() => {
    if (!block) return []
    // 워밍업은 복습 큐에서 날짜가 된 오답을 먼저 낸다 (풀기 시작한 시점의 큐로 고정)
    if (block.type === 'warmup') return warmupItems(5, p.duration)
    const n = block.type === 'study' ? 5 : 10
    const subject = block.type === 'study'
      ? (block.track === 'english' ? 'rla' : block.track === 't0' || block.track === 'math' ? 'math' : block.track!)
      : block.subject ?? 'math'
    // 기초 과정은 과목별 자체 문항을 쓴다 (기초3 과학 포함; 없으면 그 단계 영어 문항으로 대체된다).
    // GED 과정은 과학·사회 자체 문항이 아직 없어 영어(지문분석) 문항으로 대체한다.
    const foundation = !!p.duration && isFoundation(p.duration)
    return asQuizItems(practiceQuestions(!foundation && (subject === 'science' || subject === 'social') ? 'rla' : subject, n, p.duration))
  }, [block, p.duration])
  const questions = items.map((x) => x.q)

  const [idx, setIdx] = useState(0)
  const [chosen, setChosen] = useState<string | null>(null)
  const [results, setResults] = useState<boolean[]>([])
  const [showEnglish, setShowEnglish] = useState(false)
  const [outcome, setOutcome] = useState<ReviewOutcome | null>(null)
  const [startTime] = useState(Date.now())

  if (!roadmap) return <div className="page muted">{t.loading}</div>
  if (!block) return <div className="page">{t.blockNotFound} <Link to="/today">{t.toToday}</Link></div>
  if (questions.length === 0) {
    // 문항이 없다고 블록을 못 끝내면 그날 과제가 영영 막힌다
    return (
      <div className="page narrow">
        <div className="card">
          <p>{t.quizPending}</p>
          <button
            className="primary"
            onClick={() => { store.completeBlock(di, bi, roadmap.days[di].blocks.length); nav('/today') }}
          >{t.completeBlock}</button>
        </div>
      </div>
    )
  }

  const lang = p.nativeLang
  const q = questions[idx]
  const finished = results.length === questions.length

  function pick(id: string) {
    if (chosen) return
    setChosen(id)
    const correct = id === q.answer.choice
    setResults([...results, correct])
    store.recordAttempt({
      skillTag: q.skill_tag, correct,
      seconds: Math.round((Date.now() - startTime) / 1000),
      at: new Date().toISOString(), source: `d${di}-b${bi}`,
    })
    setOutcome(store.reviewAnswer(items[idx].id, correct))
  }

  function next() {
    setChosen(null)
    setOutcome(null)
    if (idx + 1 < questions.length) setIdx(idx + 1)
  }

  function finish() {
    const total = roadmap!.days[di].blocks.length
    store.completeBlock(di, bi, total)
    nav('/today')
  }

  if (finished && chosen === null) {
    const correct = results.filter(Boolean).length
    return (
      <div className="page narrow">
        <h1>{t.quizDone(blockTitle(t, block))}</h1>
        <div className="card center">
          <div className="score">{correct} / {questions.length}</div>
          <p className="muted">{t.accuracy(Math.round((correct / questions.length) * 100))}
            {correct < questions.length && t.reviewNote}
          </p>
          <button className="primary" onClick={finish}>{t.completeBlock}</button>
        </div>
      </div>
    )
  }

  const isCorrect = chosen !== null && chosen === q.answer.choice

  return (
    <div className="page narrow">
      <div className="quiz-head">
        <span className="badge">{blockTitle(t, block)}</span>
        {items[idx].review && <span className="badge review">{t.rvBadge}</span>}
        <span className="muted">{idx + 1} / {questions.length}</span>
      </div>
      <div className="progressbar"><div style={{ width: `${(results.length / questions.length) * 100}%` }} /></div>

      <div className="card">
        <p className="stem">{txt(q.stem_i18n, 'en')}</p>
        {lang !== 'en' && q.stem_i18n[lang] && q.stem_i18n[lang] !== q.stem_i18n.en && <p className="muted small">{q.stem_i18n[lang]}</p>}
        <div className="choices">
          {q.choices.map((c) => {
            let cls = 'choice'
            if (chosen) {
              if (c.id === q.answer.choice) cls += ' correct'
              else if (c.id === chosen) cls += ' wrong'
            }
            return (
              <button key={c.id} className={cls} onClick={() => pick(c.id)} disabled={!!chosen}>
                <b>{c.id.toUpperCase()}.</b> {txt(c.text_i18n, 'en')}
              </button>
            )
          })}
        </div>

        {chosen && (
          <div className={`explain ${isCorrect ? 'ok' : 'no'}`}>
            <div className="explain-head">{isCorrect ? t.correct : t.wrong}</div>
            <p>{txt(q.explanation_i18n, showEnglish ? 'en' : lang)}</p>
            {outcome && outcome.kind !== 'none' && outcome.kind !== 'early' && (
              <p className="review-note">
                {outcome.kind === 'added' ? t.rvAdded
                  : outcome.kind === 'reset' ? t.rvReset
                  : outcome.kind === 'advanced' ? t.rvAdvanced(outcome.inDays)
                  : t.rvGraduated}
              </p>
            )}
            {lang !== 'en' && q.explanation_i18n.en && (
              <button className="ghost small" onClick={() => setShowEnglish(!showEnglish)}>
                {showEnglish ? t.nativeExplain : t.engExplain}
              </button>
            )}
            <div className="right">
              {idx + 1 < questions.length
                ? <button className="primary" onClick={next}>{t.nextQ}</button>
                : <button className="primary" onClick={() => { setChosen(null); setOutcome(null) }}>{t.seeResults}</button>}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
