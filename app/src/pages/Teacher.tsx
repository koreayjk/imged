// 선생님 화면 — 반 현황판. 오늘 누가 했는지, 누가 도움이 필요한지 한눈에 본다.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { useAppState } from '../lib/useStore'
import { useT, durationLabel, type Dict } from '../lib/i18n'
import { supabaseEnabled } from '../lib/supabase'
import { isStaff, type Duration, type Lang } from '../lib/types'
import type { Flag } from '../lib/classStats'
import {
  apiCode, createClass, createStudents, deleteClass, fetchRoster, renameClass, updateStudent,
  type ApiCode, type ClassRow, type NewAccount, type Roster, type StudentRow,
} from '../lib/teacher'

const UNASSIGNED = 'none'

export function apiMessage(t: Dict, code: ApiCode): string {
  const map: Partial<Record<ApiCode, string>> = {
    SETUP: t.tcSetupNeeded, NOT_ALLOWED: t.tcErrNotAllowed, CODE_TAKEN: t.tcErrCodeTaken, BAD_CODE: t.tcErrBadCode,
    BAD_NAME: t.tcErrBadName, TOO_MANY: t.tcErrTooMany, NO_NAMES: t.tcErrNoNames, USER_NOT_FOUND: t.tcErrUserNotFound,
    IS_ADMIN: t.tcErrIsAdmin, CLASS_NOT_FOUND: t.tcErrClassNotFound, BAD_EMAIL: t.tcErrBadEmail,
  }
  return map[code] ?? t.tcErrUnknown
}

export function flagLabel(t: Dict, f: Flag): string {
  return { notStarted: t.tcFlagNotStarted, inactive: t.tcFlagInactive, behind: t.tcFlagBehind,
    lowAccuracy: t.tcFlagLowAccuracy, struggling: t.tcFlagStruggling }[f]
}

export function TodayPill({ t, today }: { t: Dict; today: StudentRow['summary']['today'] }) {
  if (today === 'done') return <span className="pill ok">✓ {t.tcTodayDone}</span>
  if (today === 'partial') return <span className="pill warn">◐ {t.tcTodayPartial}</span>
  return <span className="pill off">{t.tcTodayNone}</span>
}

export function WeekDots({ week }: { week: StudentRow['summary']['week'] }) {
  return (
    <span className="weekdots" aria-hidden="true">
      {week.map((d) => <i key={d.date} className={`${d.on ? 'on' : ''} ${d.weekend ? 'weekend' : ''}`} title={d.date} />)}
    </span>
  )
}

/** 방금 만든(또는 재설정한) 계정의 아이디·비밀번호. 인쇄하면 학생에게 나눠 줄 카드가 된다. */
export function Credentials({ accounts, className, onClose }: { accounts: NewAccount[]; className: string; onClose: () => void }) {
  const { t } = useT()
  const [copied, setCopied] = useState(false)
  const url = `${window.location.host}${import.meta.env.BASE_URL}`.replace(/\/$/, '')
  const text = accounts.map((a) => `${a.name}\t${a.login_id}\t${a.password}`).join('\n')
  return (
    <div className="card cred-card">
      <h3>{t.tcCredTitle(accounts.length)}</h3>
      <p className="cred-warn">{t.tcCredWarn}</p>
      <table className="table cred-table">
        <thead><tr><th>{t.thName}</th><th>{t.tcLoginId}</th><th>{t.tcPassword}</th></tr></thead>
        <tbody>
          {accounts.map((a) => (
            <tr key={a.id}><td>{a.name}</td><td><code>{a.login_id}</code></td><td><code>{a.password}</code></td></tr>
          ))}
        </tbody>
      </table>
      <div className="row-actions">
        <button className="primary" onClick={() => window.print()}>{t.tcPrintCards}</button>
        <button onClick={() => { navigator.clipboard?.writeText(text).then(() => setCopied(true)).catch(() => {}) }}>
          {copied ? t.tcCopied : t.tcCopy}
        </button>
        <button className="ghost" onClick={onClose}>{t.tcCredClose}</button>
      </div>

      <div className="print-area">
        {accounts.map((a) => (
          <div className="login-ticket" key={a.id}>
            <div className="ticket-app">{t.appName} · {className}</div>
            <div className="ticket-name">{a.name}</div>
            <dl>
              <dt>ID</dt><dd>{a.login_id}</dd>
              <dt>Password</dt><dd>{a.password}</dd>
            </dl>
            <div className="ticket-url">{url}</div>
          </div>
        ))}
      </div>
    </div>
  )
}

function CreateClass({ onDone, onCancel }: { onDone: (c: ClassRow) => void; onCancel?: () => void }) {
  const { t } = useT()
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const cleanCode = code.toLowerCase().replace(/[^a-z]/g, '').slice(0, 8)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true); setErr(null)
    try { onDone(await createClass(name.trim(), cleanCode)) }
    catch (x) { setErr(apiMessage(t, apiCode(x))) }
    finally { setBusy(false) }
  }
  return (
    <form className="card form-card" onSubmit={submit}>
      <h3>{t.tcNewClass}</h3>
      <div className="form-grid">
        <label>{t.tcClassName}
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder={t.tcClassNamePh} maxLength={60} required autoFocus />
        </label>
        <label>{t.tcClassCode}
          <input value={cleanCode} onChange={(e) => setCode(e.target.value)} placeholder="mango" minLength={2} maxLength={8} required
            autoCapitalize="none" autoCorrect="off" spellCheck={false} />
        </label>
      </div>
      <p className="muted small">{t.tcClassCodeHint(cleanCode || 'mango')}</p>
      {err && <p className="form-err">{err}</p>}
      <div className="row-actions">
        <button type="submit" className="primary" disabled={busy || !name.trim() || cleanCode.length < 2}>{t.tcCreate}</button>
        {onCancel && <button type="button" className="ghost" onClick={onCancel}>{t.tcCancel}</button>}
      </div>
    </form>
  )
}

function AddStudents({ cls, onDone, onCancel }: { cls: ClassRow; onDone: (a: NewAccount[]) => void; onCancel: () => void }) {
  const { t } = useT()
  const [text, setText] = useState('')
  const [lang, setLang] = useState<Lang>('my')
  const [course, setCourse] = useState<Duration | 'screen'>('screen')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const names = text.split('\n').map((s) => s.trim()).filter(Boolean)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true); setErr(null)
    try {
      const made = await createStudents(cls.id, names, lang)
      // 선생님이 과정을 정해 주면 학생은 선별 테스트 없이 바로 그 과정으로 시작한다
      if (course !== 'screen') await Promise.all(made.map((a) => updateStudent(a.id, { settings: { duration: course } })))
      onDone(made)
    } catch (x) { setErr(apiMessage(t, apiCode(x))) }
    finally { setBusy(false) }
  }
  return (
    <form className="card form-card" onSubmit={submit}>
      <h3>{t.tcAddStudents}</h3>
      <p className="muted small">{t.tcAddHint(cls.code)}</p>
      <label>{t.tcNames}
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={7} placeholder={t.tcNamesPh} autoFocus />
      </label>
      <div className="form-grid">
        <label>{t.nativeLang}
          <select value={lang} onChange={(e) => setLang(e.target.value as Lang)}>
            <option value="my">မြန်မာ (Burmese)</option>
            <option value="th">ไทย (Thai)</option>
            <option value="en">English</option>
            <option value="ko">한국어</option>
            <option value="zh">中文</option>
          </select>
        </label>
        <label>{t.tcStartCourse}
          <select value={course} onChange={(e) => setCourse(e.target.value as Duration | 'screen')}>
            <option value="screen">{t.tcStartByScreening}</option>
            {(['f1', 'f2', 'f3', '1y', '6m'] as Duration[]).map((d) => <option key={d} value={d}>{durationLabel(t, d)}</option>)}
          </select>
        </label>
      </div>
      <p className="muted small">{t.tcStartCourseHint}</p>
      {err && <p className="form-err">{err}</p>}
      <div className="row-actions">
        <button type="submit" className="primary" disabled={busy || names.length === 0 || names.length > 60}>
          {busy ? t.authWorking : t.tcCreateAccounts(names.length)}
        </button>
        <button type="button" className="ghost" onClick={onCancel}>{t.tcCancel}</button>
      </div>
    </form>
  )
}

function ClassBoard({ cls, students, onChanged }: { cls: ClassRow | null; students: StudentRow[]; onChanged: () => void }) {
  const { t } = useT()
  const navigate = useNavigate()
  const [adding, setAdding] = useState(false)
  const [made, setMade] = useState<NewAccount[] | null>(null)
  const [err, setErr] = useState<string | null>(null)

  // 도움이 필요한 학생이 위로 온다
  const sorted = useMemo(
    () => [...students].sort((a, b) => b.summary.flags.length - a.summary.flags.length || a.name.localeCompare(b.name)),
    [students],
  )
  const active = students.filter((s) => s.summary.today !== 'none').length
  const done = students.filter((s) => s.summary.today === 'done').length
  const flagged = students.filter((s) => s.summary.flags.some((f) => f !== 'notStarted'))
  const withPct = students.filter((s) => s.summary.recentPct !== null)
  const avgPct = withPct.length ? Math.round(withPct.reduce((n, s) => n + (s.summary.recentPct ?? 0), 0) / withPct.length) : null

  async function rename() {
    if (!cls) return
    const name = window.prompt(t.tcRenamePrompt, cls.name)?.trim()
    if (!name || name === cls.name) return
    try { await renameClass(cls.id, name); onChanged() } catch (x) { setErr(apiMessage(t, apiCode(x))) }
  }
  async function remove() {
    if (!cls || !window.confirm(t.tcDeleteClassConfirm(cls.name))) return
    try { await deleteClass(cls.id); onChanged() } catch (x) { setErr(apiMessage(t, apiCode(x))) }
  }

  return (
    <>
      <div className="class-head">
        <div>
          <h2>{cls ? cls.name : t.tcUnassigned}</h2>
          <p className="muted small">
            {cls
              ? <>{t.tcClassCode} <code>{cls.code}</code>{cls.teacherName ? ` · ${t.tcTeacherOf(cls.teacherName)}` : ''}</>
              : t.tcUnassignedHint}
          </p>
        </div>
        {cls && (
          <div className="row-actions">
            <button className="primary" onClick={() => { setAdding(true); setMade(null) }}>{t.tcAddStudents}</button>
            <button className="ghost" onClick={rename}>{t.tcRename}</button>
            {students.length === 0 && <button className="ghost" onClick={remove}>{t.tcDeleteClass}</button>}
          </div>
        )}
      </div>
      {err && <p className="form-err">{err}</p>}

      {adding && cls && (
        <AddStudents cls={cls} onCancel={() => setAdding(false)}
          onDone={(a) => { setAdding(false); setMade(a); onChanged() }} />
      )}
      {made && cls && <Credentials accounts={made} className={cls.name} onClose={() => setMade(null)} />}

      {students.length > 0 && (
        <div className="stat-grid">
          <div className="card stat"><div className="score">{students.length}<span className="unit">{t.tcUnitPeople}</span></div><div className="muted">{t.tcStatStudents}</div></div>
          <div className="card stat"><div className="score">{active}<span className="unit">/{students.length}</span></div><div className="muted">{t.tcStatActiveToday}</div></div>
          <div className="card stat"><div className="score">{done}<span className="unit">/{students.length}</span></div><div className="muted">{t.tcStatDoneToday}</div></div>
          <div className="card stat"><div className="score">{avgPct !== null ? `${avgPct}%` : '—'}</div><div className="muted">{t.tcStatAccuracy}</div></div>
          <div className={`card stat ${flagged.length ? 'alert' : ''}`}><div className="score">{flagged.length}<span className="unit">{t.tcUnitPeople}</span></div><div className="muted">{t.tcStatNeedHelp}</div></div>
        </div>
      )}

      <div className="card board-card">
        {students.length === 0 ? (
          <p className="muted empty-note">{cls ? t.tcNoStudents : t.tcNoUnassigned}</p>
        ) : (
          <div className="table-scroll">
            <table className="table board">
              <thead>
                <tr>
                  <th>{t.thName}</th><th>{t.tcColCourse}</th><th>{t.tcColToday}</th><th className="wide-only">{t.tcColWeek}</th>
                  <th className="num">{t.tcColProgress}</th><th className="num wide-only">{t.thAccuracy}</th>
                  <th className="num wide-only">{t.tcColReview}</th><th className="wide-only">{t.tcColFlags}</th>
                </tr>
              </thead>
              <tbody>
                {sorted.map((s) => (
                  <tr key={s.id} className="rowlink" onClick={() => navigate(`/teacher/student/${s.id}`)}>
                    <td>
                      <Link to={`/teacher/student/${s.id}`} onClick={(e) => e.stopPropagation()}><b>{s.name}</b></Link>
                      {s.loginId && <div className="muted small"><code>{s.loginId}</code></div>}
                      {s.summary.flags.length > 0 && (
                        <div className="flags-inline">
                          {s.summary.flags.map((f) => (
                            <span key={f} className={`pill ${f === 'notStarted' ? 'off' : 'bad'}`}>{flagLabel(t, f)}</span>
                          ))}
                        </div>
                      )}
                    </td>
                    <td>
                      {s.settings.duration ? durationLabel(t, s.settings.duration) : <span className="muted">{t.tcNoCourse}</span>}
                      {s.pending && <div className="muted small">{t.tcPendingShort}</div>}
                    </td>
                    <td><TodayPill t={t} today={s.summary.today} /></td>
                    <td className="wide-only"><WeekDots week={s.summary.week} /></td>
                    <td className="num">
                      {s.summary.expectedDays === null ? '—' : (
                        <>{t.tcDaysDone(s.summary.doneDays)}{s.summary.behind > 0 && <span className="behind"> −{s.summary.behind}</span>}</>
                      )}
                    </td>
                    <td className="num wide-only">{s.summary.recentPct !== null ? `${s.summary.recentPct}%` : '—'}</td>
                    <td className="num wide-only">{s.summary.reviewDue || '—'}</td>
                    <td className="wide-only">
                      {s.summary.flags.map((f) => (
                        <span key={f} className={`pill ${f === 'notStarted' ? 'off' : 'bad'}`}>{flagLabel(t, f)}</span>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {students.length > 0 && <p className="muted small">{t.tcBoardLegend}</p>}
    </>
  )
}

export default function Teacher() {
  const { profile } = useAppState()
  const { t } = useT()
  const [params, setParams] = useSearchParams()
  const [roster, setRoster] = useState<Roster | null>(null)
  const [error, setError] = useState<ApiCode | null>(null)
  const [creating, setCreating] = useState(false)

  const load = useCallback(() => {
    fetchRoster().then((r) => { setRoster(r); setError(null) }).catch((e) => setError(apiCode(e)))
  }, [])
  useEffect(() => { if (supabaseEnabled) load() }, [load])

  if (!profile) return <Navigate to="/login" replace />
  if (!isStaff(profile)) return <Navigate to="/today" replace />
  if (!supabaseEnabled) return <div className="page"><h1>{t.tcTitle}</h1><p className="muted">{t.tcDemoNote}</p></div>
  if (error) return <div className="page"><h1>{t.tcTitle}</h1><div className="card setup-note"><p>{apiMessage(t, error)}</p></div></div>
  if (!roster) return <div className="page muted">{t.loading}</div>

  const unassigned = roster.students.filter((s) => !s.classId || !roster.classes.some((c) => c.id === s.classId))
  const tabs: { id: string; label: string; count: number }[] = [
    ...roster.classes.map((c) => ({ id: c.id, label: c.name, count: roster.students.filter((s) => s.classId === c.id).length })),
    ...(unassigned.length ? [{ id: UNASSIGNED, label: t.tcUnassigned, count: unassigned.length }] : []),
  ]
  const selectedId = tabs.some((x) => x.id === params.get('c')) ? params.get('c')! : tabs[0]?.id
  const cls = roster.classes.find((c) => c.id === selectedId) ?? null
  const students = selectedId === UNASSIGNED ? unassigned : roster.students.filter((s) => s.classId === selectedId)

  return (
    <div className="page wide teacher-page">
      <div className="class-bar">
        <h1>{t.tcTitle}</h1>
        <div className="class-tabs">
          {tabs.map((x) => (
            <button key={x.id} className={`tab ${x.id === selectedId ? 'active' : ''}`} onClick={() => setParams({ c: x.id })}>
              {x.label} <span className="tab-n">{x.count}</span>
            </button>
          ))}
          {!creating && <button className="tab add" onClick={() => setCreating(true)}>+ {t.tcNewClass}</button>}
        </div>
      </div>

      {(creating || tabs.length === 0) && (
        <>
          {tabs.length === 0 && <p className="muted">{t.tcNoClasses}</p>}
          <CreateClass
            onCancel={tabs.length ? () => setCreating(false) : undefined}
            onDone={(c) => { setCreating(false); setParams({ c: c.id }); load() }}
          />
        </>
      )}

      {selectedId && <ClassBoard key={selectedId} cls={cls} students={students} onChanged={load} />}
    </div>
  )
}
