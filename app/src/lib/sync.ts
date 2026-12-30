// Supabase 동기화 레이어.
// - 로그인 시: profiles + student_state 를 불러와 로컬 스토어를 서버 상태로 교체
// - 이후: 스토어 변경을 디바운스(2초)로 student_state 에 업서트, 프로필 필드는 profiles 에 반영
import { supabase } from './supabase'
import { store } from './store'
import { adoptNativeLang } from './i18n'
import type { Profile } from './types'

let syncedUserId: string | null = null
let pushTimer: ReturnType<typeof setTimeout> | null = null
let unsubscribe: (() => void) | null = null
let applyingRemote = false

export function currentUserId() {
  return syncedUserId
}

export async function signUp(email: string, password: string, name: string, nativeLang: string) {
  const { data, error } = await supabase!.auth.signUp({
    email, password,
    // DB의 native_lang 제약에 아직 'my'가 없을 수 있다(마이그레이션 0008 이전).
    // 제약에 걸리면 가입 자체가 실패하므로 안전한 값으로 넣고, 실제 값은 가입 직후 프로필에 저장한다.
    options: { data: { name, native_lang: nativeLang === 'my' ? 'en' : nativeLang } },
  })
  if (error) throw error
  return data
}

export async function signIn(email: string, password: string) {
  const { data, error } = await supabase!.auth.signInWithPassword({ email, password })
  if (error) throw error
  return data
}

export async function signOut() {
  stopSync()
  await supabase!.auth.signOut()
  store.logout()
}

/** 세션 확보 후 호출: 서버 상태로 로컬 스토어를 초기화하고 푸시 동기화 시작 */
export async function startSync(userId: string) {
  if (syncedUserId === userId) return
  stopSync()
  syncedUserId = userId

  const [{ data: prof }, { data: st }] = await Promise.all([
    supabase!.from('profiles').select('*').eq('id', userId).maybeSingle(),
    supabase!.from('student_state').select('state').eq('user_id', userId).maybeSingle(),
  ])

  // 학습 설정은 student_state(JSON)에도 함께 저장한다. profiles 컬럼에는 값 제약이 있어
  // DB 마이그레이션이 늦으면 새 과정 키(f1~f3)나 미얀마어가 저장되지 않는데,
  // 그러면 로그인할 때마다 선별 테스트를 다시 보게 된다. JSON 쪽이 있으면 그것을 우선한다.
  const saved = ((st?.state as { profileExtra?: Partial<Profile> } | null)?.profileExtra) ?? null
  const profile: Profile = {
    name: prof?.name ?? '학생',
    role: (prof?.role as Profile['role']) ?? 'student',   // 권한은 항상 DB 값만 쓴다
    nativeLang: saved?.nativeLang ?? (prof?.native_lang as Profile['nativeLang']) ?? 'ko',
    duration: saved ? saved.duration ?? null : (prof?.target_duration as Profile['duration']) ?? null,
    style: saved?.style ?? (prof?.curriculum_style as Profile['style']) ?? 'parallel',
    cefrBand: saved ? saved.cefrBand ?? null : (prof?.cefr_band as string | null) ?? null,
    cefrPct: saved ? saved.cefrPct ?? null : (prof?.cefr_pct as number | null) ?? null,
    levelMath: saved ? saved.levelMath ?? null : (prof?.placement_math as Profile['levelMath']) ?? null,
    levelEnglish: saved ? saved.levelEnglish ?? null : (prof?.placement_english as Profile['levelEnglish']) ?? null,
    startedAt: saved?.startedAt ?? prof?.enrolled_at ?? null,
  }

  adoptNativeLang(profile.nativeLang)
  applyingRemote = true
  const { profileExtra: _drop, ...remote } = (st?.state ?? {}) as Record<string, unknown>
  void _drop
  store.hydrate({ ...remote, profile })
  applyingRemote = false

  unsubscribe = store.subscribe(() => {
    if (applyingRemote) return
    schedulePush()
  })
}

export function stopSync() {
  if (pushTimer) { clearTimeout(pushTimer); pushTimer = null }
  unsubscribe?.()
  unsubscribe = null
  syncedUserId = null
}

function schedulePush() {
  if (!syncedUserId) return
  if (pushTimer) clearTimeout(pushTimer)
  pushTimer = setTimeout(pushNow, 2000)
}

async function pushNow() {
  const uid = syncedUserId
  if (!uid) return
  const s = store.get()
  if (!s.profile) return
  const { videoProgress, dayStates, currentDayIndex, attempts, attendance, reviewQueue } = s
  try {
    await Promise.all([
      supabase!.from('student_state').upsert({
        user_id: uid,
        state: {
          videoProgress, dayStates, currentDayIndex, attempts, attendance, reviewQueue,
          profileExtra: {
            nativeLang: s.profile.nativeLang, duration: s.profile.duration, style: s.profile.style,
            cefrBand: s.profile.cefrBand, cefrPct: s.profile.cefrPct,
            levelMath: s.profile.levelMath, levelEnglish: s.profile.levelEnglish,
            startedAt: s.profile.startedAt,
          },
        },
        updated_at: new Date().toISOString(),
      }),
      supabase!.from('profiles').update({
        name: s.profile.name,
        native_lang: s.profile.nativeLang,
        target_duration: s.profile.duration,
        curriculum_style: s.profile.style ?? 'parallel',
        cefr_band: s.profile.cefrBand,
        cefr_pct: s.profile.cefrPct,
        placement_math: s.profile.levelMath,
        placement_english: s.profile.levelEnglish,
      }).eq('id', uid),
    ])
  } catch (e) {
    console.warn('sync push failed', e)
  }
}

/** 관리자용: 전체 학생 + 상태 요약 */
export interface StudentSummary {
  id: string
  name: string
  duration: string | null
  levelMath: string | null
  levelEnglish: string | null
  doneDays: number
  attempts: number
  correctPct: number | null
  lastActive: string | null
  attendance: Record<string, boolean>
}

export async function fetchStudents(): Promise<StudentSummary[]> {
  const [{ data: profs, error: e1 }, { data: states, error: e2 }] = await Promise.all([
    supabase!.from('profiles').select('*').eq('role', 'student'),
    supabase!.from('student_state').select('user_id, state, updated_at'),
  ])
  if (e1) throw e1
  if (e2) throw e2
  const stById = new Map((states ?? []).map((r) => [r.user_id, r]))
  return (profs ?? []).map((p) => {
    const row = stById.get(p.id)
    const st = (row?.state ?? {}) as {
      dayStates?: Record<string, { finished?: boolean }>
      attempts?: { correct: boolean }[]
      attendance?: Record<string, boolean>
    }
    const attempts = st.attempts ?? []
    const doneDays = Object.values(st.dayStates ?? {}).filter((d) => d.finished).length
    return {
      id: p.id, name: p.name,
      duration: p.target_duration, style: p.curriculum_style ?? 'parallel',
      levelMath: p.placement_math, levelEnglish: p.placement_english,
      doneDays,
      attempts: attempts.length,
      correctPct: attempts.length
        ? Math.round((attempts.filter((a) => a.correct).length / attempts.length) * 100) : null,
      lastActive: row?.updated_at ?? null,
      attendance: st.attendance ?? {},
    }
  })
}
