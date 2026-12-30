// 선생님 화면 — 학생 한 명의 학습 기록과 설정.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { useAppState } from '../lib/useStore'
import { useT, durationLabel, levelLabel, type Dict } from '../lib/i18n'
import { supabaseEnabled } from '../lib/supabase'
import { getQuestions } from '../lib/store'
import { questionId } from '../lib/review'
import { useRoadmap } from '../lib/roadmap'
import { toISO } from '../lib/schedule'
import { skillBreakdown } from '../lib/classStats'
import { isFoundation, isStaff, type Duration, type Level } from '../lib/types'
import {
  apiCode, deleteStudent, fetchRoster, resetPassword, updateStudent,
  type ApiCode, type ClassRow, type NewAccount, type StudentRow,
} from '../lib/teacher'
import { apiMessage, Credentials, flagLabel, TodayPill } from './Teacher'

const CHECKIN = ['😵', '🙂', '😄']
const COURSES: Duration[] = ['f1', 'f2', 'f3', '1y', '6m']
const LEVELS: Level[] = ['basic', 'inter', 'adv']

function Calendar({ attendance }: { attendance: Record<string, boolean> }) {
  const { t } = useT()
  // 이번 주 일요일까지 4주 — 학생 달력과 같이 월요일부터 한 줄에 7칸
  const end = new Date()
  end.setDate(end.getDate() + ((7 - end.getDay()) % 7))
  const today = toISO(new Date())
  const cells = [...Array(28)].map((_, i) => {
    const d = new Date(end)
    d.setDate(end.getDate() - (27 - i))
    const iso = toISO(d)
    return { iso, day: d.getDate(), on: !!attendance[iso], future: iso > today, today: iso === today }
  })
  return (
    <div className="mini-cal">
      {t.calWeekdays.map((w) => <div key={w} className="mc-head">{w}</div>)}
      {cells.map((c) => (
        <div key={c.iso} title={c.iso}
          className={`mc ${c.on ? 'on' : ''} ${c.future ? 'future' : ''} ${c.today ? 'today' : ''}`}>{c.day}</div>
      ))}
    </div>
  )
}

function SettingsForm({ s, classes, onSaved }: { s: StudentRow; classes: ClassRow[]; onSaved: (msg: string) => void }) {
  const { t } = useT()
  const [duration, setDuration] = useState<Duration | ''>(s.settings.duration ?? '')
  const [levelMath, setLevelMath] = useState<Level>(s.settings.levelMath ?? 'basic')
  const [levelEnglish, setLevelEnglish] = useState<Level>(s.settings.levelEnglish ?? 'basic')
  const [startedAt, setStartedAt] = useState(s.settings.startedAt?.slice(0, 10) ?? '')
  const [classId, setClassId] = useState(s.classId ?? '')
  const [name, setName] = useState(s.name)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const ged = !!duration && !isFoundation(duration)

  async function save(e: React.FormEvent) {
    e.preventDefault()
    // 바뀐 것만 보낸다 — 손대지 않은 항목이 예전 값으로 되돌아가는 일이 없도록
    const settings: NonNullable<Parameters<typeof updateStudent>[1]['settings']> = {}
    const courseChanged = !!duration && duration !== s.settings.duration
    if (courseChanged) settings.duration = duration as Duration
    if (ged && (courseChanged || levelMath !== s.settings.levelMath)) settings.levelMath = levelMath
    if (ged && (courseChanged || levelEnglish !== s.settings.levelEnglish)) settings.levelEnglish = levelEnglish
    if (startedAt && startedAt !== s.settings.startedAt?.slice(0, 10)) settings.startedAt = startedAt
    const patch: Parameters<typeof updateStudent>[1] = {}
    if (Object.keys(settings).length) patch.settings = settings
    if (name.trim() && name.trim() !== s.name) patch.name = name.trim()
    if (classId && classId !== s.classId) patch.class_id = classId
    if (Object.keys(patch).length === 0) return
    if (courseChanged && s.settings.duration && !window.confirm(t.tsCourseConfirm)) return
    setBusy(true); setErr(null)
    try { await updateStudent(s.id, patch); onSaved(patch.settings ? t.tsSavedPending : t.tsSaved) }
    catch (x) { setErr(apiMessage(t, apiCode(x))) }
    finally { setBusy(false) }
  }

  return (
    <form className="card form-card" onSubmit={save}>
      <h3>{t.tsSettings}</h3>
      <div className="form-grid">
        <label>{t.name}
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
        </label>
        <label>{t.tsClass}
          <select value={classId} onChange={(e) => setClassId(e.target.value)}>
            {!s.classId && <option value="">{t.tcUnassigned}</option>}
            {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label>{t.tcColCourse}
          <select value={duration} onChange={(e) => setDuration(e.target.value as Duration)}>
            {!s.settings.duration && <option value="">{t.tcNoCourse}</option>}
            {COURSES.map((d) => <option key={d} value={d}>{durationLabel(t, d)}</option>)}
          </select>
        </label>
        <label>{t.tsStartDate}
          <input type="date" value={startedAt} onChange={(e) => setStartedAt(e.target.value)} />
        </label>
        {ged && (
          <>
            <label>{t.tsLevelMath}
              <select value={levelMath} onChange={(e) => setLevelMath(e.target.value as Level)}>
                {LEVELS.map((l) => <option key={l} value={l}>{levelLabel(t, l)}</option>)}
              </select>
            </label>
            <label>{t.tsLevelEnglish}
              <select value={levelEnglish} onChange={(e) => setLevelEnglish(e.target.value as Level)}>
                {LEVELS.map((l) => <option key={l} value={l}>{levelLabel(t, l)}</option>)}
              </select>
            </label>
          </>
        )}
      </div>
      <p className="muted small">{t.tsSettingsHint}</p>
      {err && <p className="form-err">{err}</p>}
      <div className="row-actions">
        <button type="submit" className="primary" disabled={busy}>{t.tsSave}</button>
      </div>
    </form>
  )
}

function Detail({ s, classes, reload }: { s: StudentRow; classes: ClassRow[]; reload: () => void }) {
  const { t } = useT()
  const { profile } = useAppState()
  const navigate = useNavigate()
  const [note, setNote] = useState(s.note ?? '')
  const [msg, setMsg] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [newPw, setNewPw] = useState<NewAccount | null>(null)
  const { roadmap } = useRoadmap(s.settings.duration, s.settings.levelMath, s.settings.levelEnglish)
  const sum = s.summary
  const cls = classes.find((c) => c.id === s.classId)
  const back = `/teacher${s.classId ? `?c=${s.classId}` : ''}`

  const skills = useMemo(() => skillBreakdown(s.activity.attempts), [s.activity.attempts])
  const wrong = useMemo(() => {
    const byId = new Map(getQuestions().map((q) => [questionId(q), q]))
    return Object.entries(s.activity.reviewQueue)
      .map(([id, item]) => ({ id, item, q: byId.get(id) }))
      .filter((x) => x.q)
      .sort((a, b) => b.item.lapses - a.item.lapses || (a.item.due < b.item.due ? -1 : 1))
      .slice(0, 12)
  }, [s.activity.reviewQueue])
  const recentDays = useMemo(() => Object.entries(s.activity.dayStates)
    .filter(([, d]) => d.finished && d.finishedAt)
    .sort((a, b) => (a[1].finishedAt! < b[1].finishedAt! ? 1 : -1))
    .slice(0, 10), [s.activity.dayStates])
  const watchedMin = Math.round(Object.values(s.videoProgress).reduce((n, v) => n + (v.watchedSeconds ?? 0), 0) / 60)

  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    setErr(null); setMsg(null)
    try { await fn(); if (ok) setMsg(ok); reload() } catch (x) { setErr(apiMessage(t, apiCode(x))) }
  }
  const pw = () => {
    if (!window.confirm(t.tsResetConfirm(s.name))) return
    run(async () => setNewPw({ id: s.id, name: s.name, login_id: s.loginId!, password: await resetPassword(s.id) }))
  }
  const rescreen = () => {
    if (!window.confirm(t.tsRescreenConfirm(s.name))) return
    run(() => updateStudent(s.id, { settings: { rescreen: true } }), t.tsSavedPending)
  }
  const detach = () => {
    if (!window.confirm(t.tsDetachConfirm(s.name))) return
    setErr(null)
    updateStudent(s.id, { class_id: null }).then(() => navigate(back)).catch((x) => setErr(apiMessage(t, apiCode(x))))
  }
  const remove = () => {
    if (window.prompt(t.tsDeleteConfirm(s.name)) !== s.name) return
    setErr(null)
    deleteStudent(s.id).then(() => navigate(back)).catch((x) => setErr(apiMessage(t, apiCode(x))))
  }
  // 선생님이 만든 계정은 선생님이 지울 수 있고, 이메일로 가입한 계정은 관리자만 지울 수 있다
  const canDelete = !!s.loginId || profile?.role === 'admin'

  return (
    <div className="page wide teacher-page">
      <Link to={back} className="backlink">← {cls?.name ?? t.tcTitle}</Link>
      <div className="class-head">
        <div>
          <h1>{s.name}</h1>
          <p className="muted small">
            {s.loginId ? <>{t.tcLoginId} <code>{s.loginId}</code></> : t.tsEmailAccount}
            {' · '}{s.settings.duration ? durationLabel(t, s.settings.duration) : t.tcNoCourse}
            {s.settings.startedAt && s.settings.duration ? ` · ${t.tsStarted(s.settings.startedAt.slice(0, 10))}` : ''}
            {' · '}{s.lastActive ? t.tsLastActive(s.lastActive.slice(0, 10)) : t.tsNeverActive}
          </p>
        </div>
        <div className="head-pills">
          <TodayPill t={t} today={sum.today} />
          {sum.flags.map((f) => <span key={f} className={`pill ${f === 'notStarted' ? 'off' : 'bad'}`}>{flagLabel(t, f)}</span>)}
        </div>
      </div>
      {s.pending && <p className="pending-note">{t.tsPendingNote}</p>}
      {msg && <p className="form-ok">{msg}</p>}
      {err && <p className="form-err">{err}</p>}
      {newPw && <Credentials accounts={[newPw]} className={cls?.name ?? ''} onClose={() => setNewPw(null)} />}

      <div className="stat-grid">
        <div className="card stat"><div className="score">{sum.doneDays}<span className="unit">{roadmap ? `/${roadmap.days.length}` : ''}{t.unitDays}</span></div><div className="muted">{t.doneDaysLabel}</div></div>
        <div className={`card stat ${sum.behind >= 5 ? 'alert' : ''}`}><div className="score">{sum.expectedDays === null ? '—' : sum.behind}<span className="unit">{sum.expectedDays === null ? '' : t.unitDays}</span></div><div className="muted">{t.tsBehind}</div></div>
        <div className="card stat"><div className="score">{sum.streak}<span className="unit">{t.unitDays}</span></div><div className="muted">{t.streakLabel}</div></div>
        <div className="card stat"><div className="score">{sum.recentPct !== null ? `${sum.recentPct}%` : '—'}</div><div className="muted">{t.tsRecentAccuracy(sum.attempts)}</div></div>
        <div className="card stat"><div className="score">{watchedMin}<span className="unit">{t.unitMin}</span></div><div className="muted">{t.watchedLabel}</div></div>
      </div>

      <div className="detail-grid">
        <div>
          <div className="card">
            <h3>{t.tsCalendar}</h3>
            <Calendar attendance={s.activity.attendance} />
          </div>

          <div className="card">
            <h3>{t.tsRecentDays}</h3>
            {recentDays.length === 0 ? <p className="muted">{t.tsNoDays}</p> : (
              <table className="table">
                <thead><tr><th>{t.tsDay}</th><th>{t.tsFinishedOn}</th><th>{t.tsCheckin}</th></tr></thead>
                <tbody>
                  {recentDays.map(([i, d]) => (
                    <tr key={i}>
                      <td>{t.tsDayN(Number(i) + 1)}</td>
                      <td>{toISO(new Date(d.finishedAt!))}</td>
                      <td>{typeof d.checkin === 'number' ? `${CHECKIN[d.checkin]} ${[t.tsCheckinHard, t.tsCheckinOk, t.tsCheckinEasy][d.checkin]}` : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="card">
            <h3>{t.tsSkills}</h3>
            {skills.length === 0 ? <p className="muted">{t.tsNoAttempts}</p> : (
              <table className="table">
                <thead><tr><th>{t.tsSkill}</th><th className="num">{t.tsSolved}</th><th className="num">{t.thAccuracy}</th><th /></tr></thead>
                <tbody>
                  {skills.slice(0, 12).map((k) => (
                    <tr key={k.tag}>
                      <td>{k.tag.replace(/^foundation-/, '')}</td>
                      <td className="num">{k.total}</td>
                      <td className="num">{k.pct}%</td>
                      <td className="bar-cell"><div className="progressbar thin"><div className={k.pct < 50 ? 'low' : ''} style={{ width: `${k.pct}%` }} /></div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="card">
            <h3>{t.tsWrong(Object.keys(s.activity.reviewQueue).length)}</h3>
            {wrong.length === 0 ? <p className="muted">{t.tsNoWrong}</p> : (
              <ul className="wrong-list">
                {wrong.map(({ id, item, q }) => (
                  <li key={id}>
                    <div>{q!.stem_i18n.en}</div>
                    <div className="muted small">
                      {q!.skill_tag.replace(/^foundation-/, '')} · {t.tsLapses(item.lapses)} · {t.tsNextReview(item.due)}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div>
          <SettingsForm key={`${s.id}:${s.settings.duration}:${s.settings.startedAt}:${s.classId}:${s.name}`} s={s} classes={classes}
            onSaved={(m) => { setMsg(m); setErr(null); reload() }} />

          <div className="card form-card">
            <h3>{t.tsNote}</h3>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={4} maxLength={2000} placeholder={t.tsNotePh} />
            <div className="row-actions">
              <button disabled={note === (s.note ?? '')} onClick={() => run(() => updateStudent(s.id, { note }), t.tsSaved)}>{t.tsSaveNote}</button>
            </div>
          </div>

          <div className="card form-card">
            <h3>{t.tsAccount}</h3>
            <div className="action-list">
              {s.loginId && (
                <div><button onClick={pw}>{t.tsResetPw}</button><span className="muted small">{t.tsResetPwHint}</span></div>
              )}
              <div><button onClick={rescreen}>{t.tsRescreen}</button><span className="muted small">{t.tsRescreenHint}</span></div>
              {s.classId && !s.loginId && (
                <div><button onClick={detach}>{t.tsDetach}</button><span className="muted small">{t.tsDetachHint}</span></div>
              )}
              {canDelete && (
                <div><button className="danger" onClick={remove}>{t.tsDelete}</button><span className="muted small">{t.tsDeleteHint}</span></div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default function TeacherStudent() {
  const { profile } = useAppState()
  const { t } = useT()
  const { id } = useParams()
  const [data, setData] = useState<{ classes: ClassRow[]; student: StudentRow | null } | null>(null)
  const [error, setError] = useState<ApiCode | null>(null)

  const load = useCallback(() => {
    fetchRoster()
      .then((r) => { setData({ classes: r.classes, student: r.students.find((x) => x.id === id) ?? null }); setError(null) })
      .catch((e) => setError(apiCode(e)))
  }, [id])
  useEffect(() => { if (supabaseEnabled) load() }, [load])

  if (!profile) return <Navigate to="/login" replace />
  if (!isStaff(profile)) return <Navigate to="/today" replace />
  if (!supabaseEnabled) return <Navigate to="/teacher" replace />
  if (error) return <div className="page"><div className="card setup-note"><p>{apiMessage(t as Dict, error)}</p></div></div>
  if (!data) return <div className="page muted">{t.loading}</div>
  if (!data.student) return <div className="page"><Link to="/teacher" className="backlink">← {t.tcTitle}</Link><p className="muted">{t.tsNotFound}</p></div>
  return <Detail s={data.student} classes={data.classes} reload={load} />
}
