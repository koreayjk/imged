import { useState } from 'react'
import { store } from '../lib/store'
import { useT, setUiLang, isUiLang } from '../lib/i18n'
import LangSelect from '../lib/LangSelect'
import { supabaseEnabled } from '../lib/supabase'
import { signIn, signUp, startSync } from '../lib/sync'
import { joinClass } from '../lib/teacher'
import type { Lang } from '../lib/types'

export default function Login() {
  const { t } = useT()
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [nativeLang, setNativeLang] = useState<Lang>('ko')
  const [classCode, setClassCode] = useState('')
  const [role, setRole] = useState<'student' | 'admin'>('student')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  async function submitSupabase(e: React.FormEvent) {
    e.preventDefault()
    setMsg(null)
    setBusy(true)
    try {
      if (mode === 'signup') {
        if (!name.trim()) { setMsg(t.namePh); return }
        const { session } = await signUp(email.trim(), password, name.trim(), nativeLang)
        if (!session) { setMsg(t.checkEmail); return }
        // 반 코드를 적었으면 그 반에 들어간다. 코드가 틀려도 가입은 된 상태이므로 알리고 넘어간다.
        if (classCode.trim()) {
          try { await joinClass(classCode) } catch { window.alert(t.classCodeBad) }
        }
        await startSync(session.user.id)
        // 가입 때 고른 모국어를 프로필에 반영 (DB 제약 때문에 가입 메타데이터에는 안전한 값만 넣는다)
        const mine = store.get().profile
        if (mine && mine.nativeLang !== nativeLang) store.setProfile({ ...mine, nativeLang })
      } else {
        const { session } = await signIn(email.trim(), password)
        if (session) await startSync(session.user.id)
      }
    } catch (err: unknown) {
      const text = err instanceof Error ? err.message : String(err)
      // 인증 서버의 영어 문구 대신 학생이 읽을 수 있는 말로 알려 준다
      setMsg(/invalid login credentials/i.test(text) ? t.loginFailed : text)
    } finally {
      setBusy(false)
    }
  }

  function submitDemo(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    store.setProfile({
      name: name.trim(), role, nativeLang,
      duration: null, style: null, cefrBand: null, cefrPct: null,
      levelMath: null, levelEnglish: null, startedAt: null,
    })
  }

  const langSelect = (
    <label>
      {t.nativeLang}
      <select
        value={nativeLang}
        onChange={(e) => {
          const v = e.target.value as Lang
          setNativeLang(v)
          if (isUiLang(v)) setUiLang(v)     // 모국어가 화면 언어로 지원되면 화면도 바꾼다
        }}
      >
        <option value="my">မြန်မာ (Burmese)</option>
        <option value="ko">한국어</option>
        <option value="en">English</option>
        <option value="zh">中文</option>
        <option value="th">ไทย</option>
      </select>
    </label>
  )

  return (
    <div className="center-page">
      <form className="card login-card" onSubmit={supabaseEnabled ? submitSupabase : submitDemo}>
        <div className="login-lang">
          <LangSelect />
        </div>
        <h1>{t.appName}</h1>

        {supabaseEnabled ? (
          <>
            {mode === 'signup' && (
              <label>
                {t.name}
                <input value={name} onChange={(e) => setName(e.target.value)} placeholder={t.namePh} />
              </label>
            )}
            <label>
              {mode === 'signup' ? t.email : t.loginIdOrEmail}
              <input
                type={mode === 'signup' ? 'email' : 'text'} value={email} onChange={(e) => setEmail(e.target.value)}
                required autoFocus autoCapitalize="none" autoCorrect="off" spellCheck={false}
                autoComplete={mode === 'signup' ? 'email' : 'username'}
              />
            </label>
            <label>
              {t.password}
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={6} required />
            </label>
            {mode === 'signup' && langSelect}
            {mode === 'signup' && (
              <label>
                {t.classCodeOptional}
                <input value={classCode} onChange={(e) => setClassCode(e.target.value)} autoCapitalize="none" autoCorrect="off" spellCheck={false} />
              </label>
            )}
            {mode === 'signin' && <p className="muted small login-hint">{t.loginIdHint}</p>}
            {msg && <p className="form-err">{msg}</p>}
            <button type="submit" className="primary" disabled={busy}>
              {busy ? t.authWorking : mode === 'signup' ? t.signUp : t.signIn}
            </button>
            <button type="button" className="ghost small" onClick={() => { setMode(mode === 'signup' ? 'signin' : 'signup'); setMsg(null) }}>
              {mode === 'signup' ? t.toSignIn : t.toSignUp}
            </button>
          </>
        ) : (
          <>
            <p className="muted">{t.demoNote}</p>
            <label>
              {t.name}
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder={t.namePh} autoFocus />
            </label>
            {langSelect}
            <label>
              {t.role}
              <select value={role} onChange={(e) => setRole(e.target.value as 'student' | 'admin')}>
                <option value="student">{t.student}</option>
                <option value="admin">{t.admin}</option>
              </select>
            </label>
            <button type="submit" className="primary">{t.start}</button>
          </>
        )}
      </form>
    </div>
  )
}
