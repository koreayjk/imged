// 반·담임 권한 검증 — 실제 Supabase(로컬 스택: Postgres + GoTrue + PostgREST)에 대고 돌린다.
//   SB_URL=http://localhost:54321 SB_ANON=… SB_PSQL="psql …" node scripts/test_classes_api.mjs
// 관리자 지정처럼 대시보드에서 손으로 하는 일은 SB_PSQL로 대신한다.
//
// 로컬 스택 (Docker):
//   docker network create sbnet
//   docker run -d --name sb-db --network sbnet -p 127.0.0.1:54322:5432 -e POSTGRES_PASSWORD=localpw supabase/postgres:17.12.0.013
//   supabase/migrations/*.sql 을 번호순으로 postgres 역할로 적용
//   docker run -d --name sb-auth --network sbnet -p 127.0.0.1:9999:9999 … supabase/gotrue   (GOTRUE_MAILER_AUTOCONFIRM=true)
//   docker run -d --name sb-rest --network sbnet -p 127.0.0.1:3000:3000 … postgrest/postgrest (PGRST_DB_ANON_ROLE=anon)
//   /auth/v1 → :9999, /rest/v1 → :3000 으로 넘기는 프록시를 SB_URL로 쓴다. SB_ANON은 같은 JWT 비밀키로 서명한 role=anon 토큰.
import { createRequire } from 'node:module'
import { execSync } from 'node:child_process'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'app')
const { createClient } = createRequire(join(root, 'package.json'))('@supabase/supabase-js')
const { SB_URL, SB_ANON, SB_PSQL } = process.env
if (!SB_URL || !SB_ANON || !SB_PSQL) { console.error('SB_URL, SB_ANON, SB_PSQL 필요'); process.exit(2) }

const sql = (q) => execSync(`${SB_PSQL} -Atc "${q.replace(/"/g, '\\"')}"`, { encoding: 'utf8' }).trim()
const client = () => createClient(SB_URL, SB_ANON, { auth: { persistSession: false, autoRefreshToken: false } })
const DOMAIN = '@students.imged.invalid'
let pass = 0, fail = 0
const t = (name, cond, extra = '') => { if (cond) { pass++; console.log('  ✓', name) } else { fail++; console.log('  ✗', name, extra) } }
const errOf = (r) => r.error?.message ?? ''
const tag = Date.now().toString(36)
const mail = (n) => `${n}-${tag}@example.org`
const code = (p) => (p + tag.replace(/[^a-z]/g, '')).slice(0, 8).padEnd(3, 'x')

async function signup(name) {
  const c = client()
  const r = await c.auth.signUp({ email: mail(name), password: 'pw-' + name + '-123', options: { data: { name, native_lang: 'ko' } } })
  if (r.error || !r.data.session) throw new Error(`가입 실패 ${name}: ${errOf(r)}`)
  return { c, id: r.data.user.id, email: mail(name) }
}
async function login(loginId, pw) {
  const c = client()
  const r = await c.auth.signInWithPassword({ email: loginId + DOMAIN, password: pw })
  return { c, ok: !!r.data.session, id: r.data.user?.id, error: errOf(r) }
}

console.log('준비: 관리자·선생님 2명·이메일 가입 학생')
const admin = await signup('admin'), ta = await signup('teachera'), tb = await signup('teacherb'), emailStu = await signup('emailstu')
sql(`update public.profiles set role = 'admin' where id = '${admin.id}'`)

console.log('선생님 지정')
t('학생 권한으로는 반을 만들 수 없다', /NOT_ALLOWED/.test(errOf(await ta.c.rpc('create_class', { p_name: 'X', p_code: code('aa') }))))
t('학생은 선생님을 지정할 수 없다', /NOT_ALLOWED/.test(errOf(await ta.c.rpc('set_teacher', { p_email: ta.email, p_on: true }))))
let r = await admin.c.rpc('set_teacher', { p_email: ta.email.toUpperCase(), p_on: true })
t('관리자가 이메일로 선생님을 지정한다', r.data?.role === 'teacher', errOf(r))
await admin.c.rpc('set_teacher', { p_email: tb.email, p_on: true })

console.log('선생님 이메일 미리 등록 (0010)')
const invited = mail('invited'), cancelled = mail('cancelled')
r = await admin.c.rpc('set_teacher', { p_email: ' ' + invited.toUpperCase() + ' ', p_on: true })
t('아직 가입 안 한 이메일은 등록해 둔다', r.data?.pending === true && r.data?.email === invited, errOf(r) || JSON.stringify(r.data))
t('같은 이메일을 두 번 등록해도 오류가 없다', (await admin.c.rpc('set_teacher', { p_email: invited, p_on: true })).data?.pending === true)
await admin.c.rpc('set_teacher', { p_email: cancelled, p_on: true })
let inv = ((await admin.c.from('teacher_invites').select('email')).data ?? []).map((x) => x.email)
t('관리자는 등록 목록을 본다', inv.includes(invited) && inv.includes(cancelled))
t('선생님·학생은 등록 목록을 못 본다', ((await ta.c.from('teacher_invites').select('email')).data ?? []).length === 0 && ((await emailStu.c.from('teacher_invites').select('email')).data ?? []).length === 0)
t('등록 목록에 직접 써넣을 수 없다', !!(await emailStu.c.from('teacher_invites').insert({ email: emailStu.email })).error && !!(await ta.c.from('teacher_invites').insert({ email: 'x@example.org' })).error)
t('선생님은 등록할 수 없다', /NOT_ALLOWED/.test(errOf(await ta.c.rpc('set_teacher', { p_email: 'x@example.org', p_on: true }))))
t('이메일 모양이 아니면 거절', /BAD_EMAIL/.test(errOf(await admin.c.rpc('set_teacher', { p_email: 'not-an-email', p_on: true }))))
t('학생용 가짜 주소는 등록할 수 없다', /BAD_EMAIL/.test(errOf(await admin.c.rpc('set_teacher', { p_email: 'mango99' + DOMAIN, p_on: true }))))
t('등록을 취소한다', (await admin.c.rpc('set_teacher', { p_email: cancelled, p_on: false })).data?.removed === true)
t('등록도 계정도 없는 이메일의 해제는 거절', /USER_NOT_FOUND/.test(errOf(await admin.c.rpc('set_teacher', { p_email: cancelled, p_on: false }))))
const tInv = await signup('invited'), tCan = await signup('cancelled')
r = await tInv.c.from('profiles').select('role').eq('id', tInv.id).single()
t('등록된 이메일로 가입하면 처음부터 선생님이다', r.data?.role === 'teacher', JSON.stringify(r.data))
t('가입 즉시 반을 만들 수 있다', !(await tInv.c.rpc('create_class', { p_name: 'Invited', p_code: code('iv') })).error)
t('취소한 이메일로 가입하면 학생이다', (await tCan.c.from('profiles').select('role').eq('id', tCan.id).single()).data?.role === 'student')
inv = ((await admin.c.from('teacher_invites').select('email')).data ?? []).map((x) => x.email)
t('가입하면 등록 목록에서 빠진다', !inv.includes(invited) && !inv.includes(cancelled), inv.join())
t('미리 등록으로 관리자가 될 수는 없다', (await tInv.c.from('profiles').update({ role: 'admin' }).eq('id', tInv.id)).error === null && (await tInv.c.from('profiles').select('role').eq('id', tInv.id).single()).data?.role === 'teacher')
t('관리자 자신은 선생님으로 바꿀 수 없다', /IS_ADMIN/.test(errOf(await admin.c.rpc('set_teacher', { p_email: admin.email, p_on: true }))))

console.log('반 만들기')
const codeA = code('mg'), codeB = code('tg')
r = await ta.c.rpc('create_class', { p_name: 'Mango Class', p_code: codeA.toUpperCase() })
const classA = r.data
t('선생님이 반을 만든다 (코드는 소문자로 저장)', classA?.code === codeA && classA?.teacher_id === ta.id, errOf(r))
t('같은 코드는 못 쓴다', /CODE_TAKEN/.test(errOf(await tb.c.rpc('create_class', { p_name: 'Dup', p_code: codeA }))))
t('숫자가 섞인 코드는 거절', /BAD_CODE/.test(errOf(await tb.c.rpc('create_class', { p_name: 'Bad', p_code: 'ab1' }))))
const classB = (await tb.c.rpc('create_class', { p_name: 'Tiger Class', p_code: codeB })).data
t('테이블에 직접 넣는 것은 막혀 있다', !!(await ta.c.from('classes').insert({ name: 'raw', code: code('rw'), teacher_id: ta.id })).error)

console.log('학생 계정 만들기 (이메일 없이)')
r = await ta.c.rpc('create_students', { p_class: classA.id, p_names: ['Aung Aung', 'Su Su', '   ', 'Kyaw Zin'], p_native_lang: 'my' })
const made = r.data ?? []
t('이름 3개로 계정 3개 (빈 줄은 건너뜀)', made.length === 3, errOf(r))
t('아이디는 반 코드 + 번호', made.map((m) => m.login_id).join() === [1, 2, 3].map((n) => codeA + String(n).padStart(2, '0')).join(), made.map((m) => m.login_id).join())
t('비밀번호는 숫자 6자리', made.every((m) => /^\d{6}$/.test(m.password)))
t('다른 선생님은 이 반에 학생을 만들 수 없다', /NOT_ALLOWED/.test(errOf(await tb.c.rpc('create_students', { p_class: classA.id, p_names: ['Z'], p_native_lang: 'my' }))))
t('로그인 안 한 사람은 호출 자체가 안 된다', !!(await client().rpc('create_students', { p_class: classA.id, p_names: ['Z'], p_native_lang: 'my' })).error)
r = await ta.c.rpc('create_students', { p_class: classA.id, p_names: ['Hla'], p_native_lang: 'th' })
t('다음에 만들면 번호가 이어진다', r.data?.[0]?.login_id === codeA + '04', errOf(r))
const hla = r.data[0]

console.log('아이디로 로그인 (실제 인증 서버)')
const [s1, s2, s3] = made
let st1 = await login(s1.login_id, s1.password)
t('아이디 + 비밀번호로 로그인된다', st1.ok && st1.id === s1.id, st1.error)
t('대문자로 입력한 아이디는 앱이 소문자로 바꿔 보낸다', (await login(s1.login_id.toLowerCase(), s1.password)).ok)
t('틀린 비밀번호는 거절', !(await login(s1.login_id, '000000' === s1.password ? '111111' : '000000')).ok)
const me = (await st1.c.from('profiles').select('*').eq('id', s1.id).single()).data
t('프로필: 이름·모국어·반·아이디', me?.name === 'Aung Aung' && me.native_lang === 'my' && me.class_id === classA.id && me.login_id === s1.login_id && me.role === 'student', JSON.stringify(me))
t('학습 기록 저장', !(await st1.c.from('student_state').upsert({ user_id: s1.id, state: { attendance: { '2026-12-30': true } } })).error)
t('학생은 자기 반 이름을 읽을 수 있다', (await st1.c.from('classes').select('name')).data?.[0]?.name === 'Mango Class')

console.log('학생이 할 수 없는 일')
await st1.c.from('profiles').update({ role: 'admin', class_id: classB.id, login_id: 'hacked', teacher_note: 'x', name: 'Aung Aung 2' }).eq('id', s1.id)
const after = (await st1.c.from('profiles').select('*').eq('id', s1.id).single()).data
t('자기 role·반·아이디·메모는 못 바꾼다', after.role === 'student' && after.class_id === classA.id && after.login_id === s1.login_id && after.teacher_note === null, JSON.stringify(after))
t('이름 같은 일반 항목은 바꿀 수 있다', after.name === 'Aung Aung 2')
t('다른 학생의 프로필은 안 보인다', (await st1.c.from('profiles').select('id')).data?.length === 1)
t('다른 학생의 학습 기록은 안 보인다', (await st1.c.from('student_state').select('user_id')).data?.length === 1)
t('다른 반은 안 보인다', (await st1.c.from('classes').select('id')).data?.length === 1)
t('계정 생성 불가', /NOT_ALLOWED/.test(errOf(await st1.c.rpc('create_students', { p_class: classA.id, p_names: ['Z'], p_native_lang: 'my' }))))
t('남의 비밀번호 재설정 불가', /NOT_ALLOWED/.test(errOf(await st1.c.rpc('reset_student_password', { p_student: s2.id }))))
t('자기 설정을 선생님 권한으로 바꿀 수 없다', /NOT_ALLOWED/.test(errOf(await st1.c.rpc('teacher_update_student', { p_student: s1.id, p_patch: { settings: { duration: '6m' } } }))))
t('남의 계정 삭제 불가', /NOT_ALLOWED/.test(errOf(await st1.c.rpc('delete_student', { p_student: s2.id }))))

console.log('선생님이 볼 수 있는 범위')
let seen = (await ta.c.from('profiles').select('id, role')).data ?? []
t('자기 반 학생 4명과 자기 자신만 보인다', seen.length === 5 && seen.filter((x) => x.role === 'student').length === 4, JSON.stringify(seen.length))
t('자기 반 학생의 학습 기록만 보인다', (await ta.c.from('student_state').select('user_id')).data?.map((x) => x.user_id).join() === s1.id)
t('다른 선생님에게는 이 학생들이 안 보인다', (await tb.c.from('profiles').select('id')).data?.length === 1)
t('다른 선생님에게는 이 반이 안 보인다', (await tb.c.from('classes').select('id')).data?.map((x) => x.id).join() === classB.id)
t('다른 선생님은 비밀번호를 재설정할 수 없다', /NOT_ALLOWED/.test(errOf(await tb.c.rpc('reset_student_password', { p_student: s1.id }))))
t('다른 선생님은 설정을 바꿀 수 없다', /NOT_ALLOWED/.test(errOf(await tb.c.rpc('teacher_update_student', { p_student: s1.id, p_patch: { name: 'x' } }))))
t('다른 선생님은 계정을 지울 수 없다', /NOT_ALLOWED/.test(errOf(await tb.c.rpc('delete_student', { p_student: s1.id }))))
t('다른 선생님은 반 이름을 바꿀 수 없다', ((await tb.c.from('classes').update({ name: 'stolen' }).eq('id', classA.id).select()).data ?? []).length === 0)
t('선생님이 자기 반 이름을 바꾼다', (await ta.c.from('classes').update({ name: 'Mango 1' }).eq('id', classA.id).select()).data?.[0]?.name === 'Mango 1')
t('반을 다른 선생님 앞으로 넘길 수 없다', !!(await ta.c.from('classes').update({ teacher_id: tb.id }).eq('id', classA.id)).error)

console.log('비밀번호 재설정')
r = await ta.c.rpc('reset_student_password', { p_student: s1.id })
t('새 비밀번호를 받는다', /^\d{6}$/.test(r.data ?? ''), errOf(r))
if (r.data !== s1.password) t('예전 비밀번호는 안 된다', !(await login(s1.login_id, s1.password)).ok)
t('새 비밀번호로 로그인된다', (await login(s1.login_id, r.data)).ok)

console.log('선생님의 설정 변경')
r = await ta.c.rpc('teacher_update_student', { p_student: s2.id, p_patch: { name: 'Su Su Hlaing', note: '읽기가 느림', settings: { duration: 'f2', startedAt: '2027-01-04' } } })
t('이름·메모·과정·시작일 변경', !r.error, errOf(r))
let p2 = (await ta.c.from('profiles').select('*').eq('id', s2.id).single()).data
t('설정은 {v, at}으로 쌓인다', p2.name === 'Su Su Hlaing' && p2.teacher_note === '읽기가 느림' && p2.teacher_set?.duration?.v === 'f2' && p2.teacher_set?.startedAt?.v === '2027-01-04' && /^\d{4}-.*Z$/.test(p2.teacher_set.duration.at), JSON.stringify(p2.teacher_set))
const firstAt = p2.teacher_set.duration.at
await ta.c.rpc('teacher_update_student', { p_student: s2.id, p_patch: { settings: { rescreen: true } } })
p2 = (await ta.c.from('profiles').select('teacher_set').eq('id', s2.id).single()).data
t('나중 설정이 더 늦은 시각으로 추가되고 앞선 것은 그대로', p2.teacher_set.rescreen?.v === true && p2.teacher_set.rescreen.at > firstAt && p2.teacher_set.duration.at === firstAt)
t('없는 과정은 거절', /BAD_DURATION/.test(errOf(await ta.c.rpc('teacher_update_student', { p_student: s2.id, p_patch: { settings: { duration: '9y' } } }))))
t('잘못된 날짜는 거절', !!(await ta.c.rpc('teacher_update_student', { p_student: s2.id, p_patch: { settings: { startedAt: '2027-13-40' } } })).error)
t('학생은 자기에게 온 설정을 읽을 수 있다', (await (await login(s2.login_id, s2.password)).c.from('profiles').select('teacher_set').eq('id', s2.id).single()).data?.teacher_set?.duration?.v === 'f2')
t('남의 반으로 학생을 옮길 수 없다', /CLASS_NOT_FOUND/.test(errOf(await ta.c.rpc('teacher_update_student', { p_student: s2.id, p_patch: { class_id: classB.id } }))))
t('선생님 계정은 대상이 아니다', /NOT_FOUND/.test(errOf(await admin.c.rpc('teacher_update_student', { p_student: tb.id, p_patch: { name: 'x' } }))))

console.log('이메일로 가입한 학생')
t('없는 반 코드는 거절', /CLASS_NOT_FOUND/.test(errOf(await emailStu.c.rpc('join_class', { p_code: 'zzzzzz' }))))
r = await emailStu.c.rpc('join_class', { p_code: ' ' + codeA.toUpperCase() + ' ' })
t('반 코드로 들어간다', r.data === 'Mango 1', errOf(r))
t('선생님에게 보인다', ((await ta.c.from('profiles').select('id').eq('id', emailStu.id)).data ?? []).length === 1)
t('이미 반이 있는 학생은 스스로 다른 반으로 옮길 수 없다', /ALREADY_IN_CLASS/.test(errOf(await emailStu.c.rpc('join_class', { p_code: codeB })))
  && /ALREADY_IN_CLASS/.test(errOf(await st1.c.rpc('join_class', { p_code: codeB }))))
t('이메일 계정의 비밀번호는 선생님이 재설정할 수 없다', /NOT_FOUND/.test(errOf(await ta.c.rpc('reset_student_password', { p_student: emailStu.id }))))
t('이메일 계정은 선생님이 지울 수 없다', /NOT_ALLOWED/.test(errOf(await ta.c.rpc('delete_student', { p_student: emailStu.id }))))
t('반에서 내보낼 수는 있다', !(await ta.c.rpc('teacher_update_student', { p_student: emailStu.id, p_patch: { class_id: null } })).error
  && ((await ta.c.from('profiles').select('id').eq('id', emailStu.id)).data ?? []).length === 0)
await ta.c.rpc('create_class', { p_name: 'Mango 2', p_code: code('mh') })
const classA2 = (await ta.c.from('classes').select('*').eq('name', 'Mango 2').single()).data
t('자기 반끼리는 학생을 옮길 수 있다', !(await ta.c.rpc('teacher_update_student', { p_student: hla.id, p_patch: { class_id: classA2.id } })).error
  && (await ta.c.from('profiles').select('class_id').eq('id', hla.id).single()).data?.class_id === classA2.id)

console.log('계정 삭제')
t('선생님이 만든 계정을 지운다', !(await ta.c.rpc('delete_student', { p_student: s3.id })).error)
t('지운 계정은 로그인되지 않는다', !(await login(s3.login_id, s3.password)).ok)
t('프로필도 함께 지워진다', sql(`select count(*) from public.profiles where id = '${s3.id}'`) === '0')

console.log('관리자, 그리고 선생님 자격 회수')
t('관리자는 모든 반을 본다', ((await admin.c.from('classes').select('id')).data ?? []).length >= 4)
t('관리자는 어느 반 학생이든 설정을 바꿀 수 있다', !(await admin.c.rpc('teacher_update_student', { p_student: s1.id, p_patch: { settings: { levelMath: 'inter' } } })).error)
t('선생님은 다른 선생님의 자격을 회수할 수 없다', /NOT_ALLOWED/.test(errOf(await tb.c.rpc('revoke_teacher', { p_user: ta.id }))))
t('관리자가 선생님 자격을 회수한다', !(await admin.c.rpc('revoke_teacher', { p_user: ta.id })).error)
seen = (await ta.c.from('profiles').select('id')).data ?? []
t('자격이 회수되면 학생이 안 보인다', seen.length === 1, String(seen.length))
t('자격이 회수되면 계정도 못 만든다', /NOT_ALLOWED/.test(errOf(await ta.c.rpc('create_students', { p_class: classA.id, p_names: ['Z'], p_native_lang: 'my' }))))
t('자격이 회수되면 비밀번호 재설정도 안 된다', /NOT_ALLOWED/.test(errOf(await ta.c.rpc('reset_student_password', { p_student: s1.id }))))

console.log(`\n${pass} 통과 / ${fail} 실패`)
process.exit(fail ? 1 : 0)
