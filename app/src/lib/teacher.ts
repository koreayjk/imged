// 선생님·관리자용 데이터 계층 — 반, 학생 명단, 계정 만들기, 설정 변경.
// 누가 무엇을 볼 수 있는지는 DB(RLS와 함수)가 정한다. 선생님 계정으로 조회하면
// 자기 반 학생만 돌아오므로 여기서는 따로 거르지 않는다.
import { supabase } from './supabase'
import { applyTeacherSet, type DirectiveState, type TeacherSet } from './directives'
import { summarize, type StudentActivity, type StudentSummary } from './classStats'
import { toISO } from './schedule'
import type { ReviewQueue } from './review'
import type { AttemptRecord, DayState, Duration, Lang, Level, VideoProgress } from './types'

export interface ClassRow {
  id: string
  name: string
  code: string
  teacherId: string | null
  /** 관리자 화면에서만 채워진다 */
  teacherName?: string
}

export interface StudentSettings {
  duration: Duration | null
  levelMath: Level | null
  levelEnglish: Level | null
  startedAt: string | null
  cefrBand: string | null
  cefrPct: number | null
}

export interface StudentRow {
  id: string
  name: string
  loginId: string | null
  classId: string | null
  nativeLang: Lang
  note: string | null
  /** 마지막으로 학습 기록이 저장된 시각 */
  lastActive: string | null
  /** 지금 적용되어 있거나, 학생이 다음에 접속하면 적용될 설정 */
  settings: StudentSettings
  /** 선생님이 바꾼 설정 중 아직 학생 앱에 반영되지 않은 것이 있다 */
  pending: boolean
  activity: StudentActivity
  videoProgress: Record<string, VideoProgress>
  currentDayIndex: number
  summary: StudentSummary
}

export interface Roster {
  classes: ClassRow[]
  students: StudentRow[]
}

export interface NewAccount { id: string; name: string; login_id: string; password: string }

/** DB 설정(0009 마이그레이션)이 아직 안 된 경우 */
export class SetupNeeded extends Error {}

const KNOWN = ['NOT_ALLOWED', 'CODE_TAKEN', 'BAD_CODE', 'BAD_NAME', 'CLASS_NOT_FOUND', 'USER_NOT_FOUND',
  'IS_ADMIN', 'TOO_MANY', 'NO_NAMES', 'NOT_FOUND', 'ALREADY_IN_CLASS', 'BAD_DATE', 'BAD_EMAIL'] as const
export type ApiCode = typeof KNOWN[number] | 'SETUP' | 'UNKNOWN'

/** 서버 오류를 화면에 보여줄 코드로 바꾼다 */
export function apiCode(e: unknown): ApiCode {
  if (e instanceof SetupNeeded) return 'SETUP'
  const msg = e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e)
  return KNOWN.find((k) => msg.includes(k)) ?? 'UNKNOWN'
}

function fail(error: { message: string; code?: string } | null): void {
  if (!error) return
  // 테이블·함수가 아직 없다 = SQL을 실행하지 않았다
  if (['PGRST205', 'PGRST202', '42P01', '42883', '42703'].includes(error.code ?? '')) throw new SetupNeeded(error.message)
  throw new Error(error.message)
}

interface RemoteState {
  dayStates?: Record<number, DayState>
  attempts?: AttemptRecord[]
  attendance?: Record<string, boolean>
  reviewQueue?: ReviewQueue
  videoProgress?: Record<string, VideoProgress>
  currentDayIndex?: number
  teacherSetApplied?: string
  profileExtra?: Partial<StudentSettings>
}

/** 프로필 행 + 저장된 학습 상태 → 현황판에 쓰는 학생 한 줄 */
export function toStudentRow(
  p: Record<string, unknown>, stateRow: { state: unknown; updated_at: string } | undefined, now = new Date(),
): StudentRow {
  const st = (stateRow?.state ?? {}) as RemoteState
  const x = st.profileExtra
  // 학생 앱이 저장한 값이 우선이다 (sync.ts의 startSync와 같은 규칙)
  const base: StudentSettings = {
    duration: (x ? x.duration ?? null : (p.target_duration as Duration | null)) ?? null,
    levelMath: (x ? x.levelMath ?? null : (p.placement_math as Level | null)) ?? null,
    levelEnglish: (x ? x.levelEnglish ?? null : (p.placement_english as Level | null)) ?? null,
    startedAt: x?.startedAt ?? (stateRow ? (p.enrolled_at as string | null) : null) ?? null,
    cefrBand: (x ? x.cefrBand ?? null : (p.cefr_band as string | null)) ?? null,
    cefrPct: (x ? x.cefrPct ?? null : (p.cefr_pct as number | null)) ?? null,
  }
  const before: DirectiveState = {
    profile: { ...base, style: 'parallel' },
    dayStates: st.dayStates ?? {},
    currentDayIndex: st.currentDayIndex ?? 0,
    teacherSetApplied: st.teacherSetApplied,
  }
  // 선생님이 방금 바꾼 설정은 학생이 접속하기 전이라도 바뀐 모습으로 보여준다
  const after = applyTeacherSet(before, p.teacher_set as TeacherSet | null, toISO(now))
  const eff = after ?? before
  const settings: StudentSettings = {
    duration: eff.profile.duration, levelMath: eff.profile.levelMath, levelEnglish: eff.profile.levelEnglish,
    startedAt: eff.profile.startedAt, cefrBand: eff.profile.cefrBand, cefrPct: eff.profile.cefrPct,
  }
  const activity: StudentActivity = {
    startedAt: settings.startedAt,
    placed: !!settings.duration && !!settings.cefrBand,
    dayStates: eff.dayStates,
    attempts: st.attempts ?? [],
    attendance: st.attendance ?? {},
    reviewQueue: st.reviewQueue ?? {},
  }
  return {
    id: p.id as string,
    name: p.name as string,
    loginId: (p.login_id as string | null) ?? null,
    classId: (p.class_id as string | null) ?? null,
    nativeLang: p.native_lang as Lang,
    note: (p.teacher_note as string | null) ?? null,
    lastActive: stateRow?.updated_at ?? null,
    settings,
    // 한 번도 접속하지 않은 학생은 어차피 그 설정으로 시작하므로 '적용 대기'로 표시하지 않는다
    pending: !!after && !!stateRow,
    activity,
    videoProgress: st.videoProgress ?? {},
    currentDayIndex: eff.currentDayIndex,
    summary: summarize(activity, now),
  }
}

/** 내가 볼 수 있는 반과 학생 전부 */
export async function fetchRoster(): Promise<Roster> {
  const sb = supabase!
  const [cls, profs, states] = await Promise.all([
    sb.from('classes').select('*').order('created_at'),
    sb.from('profiles').select('*').eq('role', 'student').order('name'),
    sb.from('student_state').select('user_id, state, updated_at'),
  ])
  fail(cls.error); fail(profs.error); fail(states.error)
  const stById = new Map((states.data ?? []).map((r) => [r.user_id as string, r as { state: unknown; updated_at: string }]))
  const now = new Date()
  // 관리자는 다른 선생님의 반도 보므로 담임 이름을 붙인다 (선생님에게는 자기 프로필만 돌아온다)
  const me = (await sb.auth.getUser()).data.user?.id
  const others = [...new Set((cls.data ?? []).map((c) => c.teacher_id as string | null).filter((id): id is string => !!id && id !== me))]
  const names = new Map<string, string>()
  if (others.length) {
    const t = await sb.from('profiles').select('id, name').in('id', others)
    for (const r of t.data ?? []) names.set(r.id, r.name)
  }
  return {
    classes: (cls.data ?? []).map((c) => ({ id: c.id, name: c.name, code: c.code, teacherId: c.teacher_id, teacherName: names.get(c.teacher_id) })),
    students: (profs.data ?? []).map((p) => toStudentRow(p, stById.get(p.id), now)),
  }
}

export async function createClass(name: string, code: string): Promise<ClassRow> {
  const { data, error } = await supabase!.rpc('create_class', { p_name: name, p_code: code })
  fail(error)
  return { id: data.id, name: data.name, code: data.code, teacherId: data.teacher_id }
}

export async function renameClass(id: string, name: string): Promise<void> {
  fail((await supabase!.from('classes').update({ name: name.trim() }).eq('id', id)).error)
}

export async function deleteClass(id: string): Promise<void> {
  fail((await supabase!.from('classes').delete().eq('id', id)).error)
}

/** 이름마다 아이디·비밀번호를 만든다. 비밀번호는 이때 한 번만 받을 수 있다. */
export async function createStudents(classId: string, names: string[], nativeLang: Lang): Promise<NewAccount[]> {
  const { data, error } = await supabase!.rpc('create_students', { p_class: classId, p_names: names, p_native_lang: nativeLang })
  fail(error)
  return (data ?? []) as NewAccount[]
}

export async function resetPassword(studentId: string): Promise<string> {
  const { data, error } = await supabase!.rpc('reset_student_password', { p_student: studentId })
  fail(error)
  return data as string
}

export interface StudentPatch {
  name?: string
  note?: string
  class_id?: string | null
  settings?: { duration?: Duration; levelMath?: Level; levelEnglish?: Level; startedAt?: string; rescreen?: boolean }
}

export async function updateStudent(studentId: string, patch: StudentPatch): Promise<void> {
  fail((await supabase!.rpc('teacher_update_student', { p_student: studentId, p_patch: patch })).error)
}

export async function deleteStudent(studentId: string): Promise<void> {
  fail((await supabase!.rpc('delete_student', { p_student: studentId })).error)
}

// ───────────────────────── 관리자: 선생님 지정
export interface TeacherRow { id: string; name: string; classes: string[] }

export async function fetchTeachers(): Promise<TeacherRow[]> {
  const sb = supabase!
  const [t, c] = await Promise.all([
    sb.from('profiles').select('id, name').eq('role', 'teacher').order('name'),
    sb.from('classes').select('name, teacher_id'),
  ])
  fail(t.error); fail(c.error)
  return (t.data ?? []).map((p) => ({
    id: p.id, name: p.name,
    classes: (c.data ?? []).filter((x) => x.teacher_id === p.id).map((x) => x.name),
  }))
}

/**
 * 이메일로 선생님을 지정한다. 이미 가입한 계정이면 바로 선생님이 되고(name),
 * 아직 가입 전이면 등록만 해 둔다(pending) — 그 이메일로 가입하는 순간 선생님이 된다.
 */
export async function addTeacherByEmail(email: string): Promise<{ pending: boolean; name?: string; email: string }> {
  const { data, error } = await supabase!.rpc('set_teacher', { p_email: email, p_on: true })
  fail(error)
  const d = (data ?? {}) as { pending?: boolean; name?: string; email?: string }
  return { pending: !!d.pending, name: d.name, email: d.email ?? email }
}

/** 등록해 두고 아직 가입하지 않은 선생님 이메일. 0010 SQL 실행 전에는 빈 목록. */
export async function fetchTeacherInvites(): Promise<string[]> {
  const { data, error } = await supabase!.from('teacher_invites').select('email').order('created_at')
  if (error) return []
  return (data ?? []).map((r) => r.email as string)
}

export async function cancelTeacherInvite(email: string): Promise<void> {
  fail((await supabase!.rpc('set_teacher', { p_email: email, p_on: false })).error)
}

export async function revokeTeacher(userId: string): Promise<void> {
  fail((await supabase!.rpc('revoke_teacher', { p_user: userId })).error)
}

/** 이메일로 가입한 학생이 반 코드로 반에 들어간다. 반 이름을 돌려준다. */
export async function joinClass(code: string): Promise<string> {
  const { data, error } = await supabase!.rpc('join_class', { p_code: code })
  fail(error)
  return data as string
}
