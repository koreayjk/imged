// 선생님 기능의 계산 로직 검증 — 설정 반영(directives)과 현황판 판정(classStats).
//   node scripts/test_teacher_logic.mjs
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'app')
const ts = createRequire(join(root, 'package.json'))('typescript')
const dir = mkdtempSync(join(tmpdir(), 'teacher-'))
for (const f of ['schedule', 'directives', 'classStats']) {
  const js = ts.transpileModule(readFileSync(join(root, 'src/lib', f + '.ts'), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText.replace(/from '\.\/(\w+)'/g, "from './$1.mjs'")
  writeFileSync(join(dir, f + '.mjs'), js)
}
const { applyTeacherSet, pendingGroups } = await import(pathToFileURL(join(dir, 'directives.mjs')))
const { summarize, weekdaysBetween, skillBreakdown } = await import(pathToFileURL(join(dir, 'classStats.mjs')))

let pass = 0, fail = 0
const t = (name, cond, extra = '') => { if (cond) { pass++; console.log('  ✓', name) } else { fail++; console.log('  ✗', name, extra) } }
const at = (n) => `2027-01-0${n}T00:00:00.000000Z`
const base = () => ({
  profile: { duration: 'f1', style: 'parallel', cefrBand: 'pre_a1', cefrPct: 20, levelMath: 'basic', levelEnglish: 'basic', startedAt: '2026-12-01' },
  dayStates: { 0: { doneBlocks: [0, 1], finished: true }, 1: { doneBlocks: [0], finished: false } }, currentDayIndex: 1,
  attempts: [1, 2, 3], extra: 'kept',
})

console.log('선생님 설정 반영')
t('지시가 없으면 아무것도 안 한다', applyTeacherSet(base(), null, '2027-01-05') === null && applyTeacherSet(base(), {}, '2027-01-05') === null)
let r = applyTeacherSet(base(), { duration: { v: 'f2', at: at(1) } }, '2027-01-05')
t('과정 변경: 일차는 처음부터, 시작일은 오늘', r.profile.duration === 'f2' && r.currentDayIndex === 0 && Object.keys(r.dayStates).length === 0 && r.profile.startedAt === '2027-01-05')
t('과정 변경: 다른 기록과 선별 결과는 그대로', r.attempts.length === 3 && r.extra === 'kept' && r.profile.cefrBand === 'pre_a1' && r.teacherSetApplied === at(1))
t('같은 지시는 두 번 적용되지 않는다', applyTeacherSet(r, { duration: { v: 'f2', at: at(1) } }, '2027-01-06') === null)
r = applyTeacherSet(base(), { duration: { v: 'f2', at: at(1) }, startedAt: { v: '2027-01-11', at: at(1) } }, '2027-01-05')
t('과정과 시작일을 함께 주면 그 시작일을 쓴다', r.profile.startedAt === '2027-01-11')
r = applyTeacherSet(base(), { duration: { v: 'f1', at: at(1) }, startedAt: { v: '2026-12-08', at: at(1) } }, '2027-01-05')
t('같은 과정이면 진행을 지우지 않고 시작일만 바꾼다', r.currentDayIndex === 1 && Object.keys(r.dayStates).length === 2 && r.profile.startedAt === '2026-12-08')
// 예전에 반영한 과정 지시가 남아 있어도, 학생이 스스로 다음 과정으로 넘어간 뒤에는 되돌리지 않는다
const moved = { ...base(), profile: { ...base().profile, duration: 'f2' }, teacherSetApplied: at(1) }
r = applyTeacherSet(moved, { duration: { v: 'f1', at: at(1) }, startedAt: { v: '2027-01-04', at: at(3) } }, '2027-01-05')
t('이미 반영한 예전 지시는 다시 적용하지 않는다', r.profile.duration === 'f2' && r.profile.startedAt === '2027-01-04' && r.teacherSetApplied === at(3))
r = applyTeacherSet(base(), { rescreen: { v: true, at: at(2) } }, '2027-01-05')
t('선별 재응시: 과정·밴드·레벨이 비워진다', r.profile.duration === null && r.profile.cefrBand === null && r.profile.levelMath === null && r.currentDayIndex === 0)
r = applyTeacherSet(base(), { rescreen: { v: true, at: at(1) }, duration: { v: '1y', at: at(2) }, levelMath: { v: 'inter', at: at(2) }, levelEnglish: { v: 'adv', at: at(2) } }, '2027-01-05')
t('재응시 뒤에 과정을 직접 정하면 과정이 이긴다 (시각순)', r.profile.duration === '1y' && r.profile.cefrBand === 'b1' && r.profile.levelMath === 'inter' && r.profile.levelEnglish === 'adv')
r = applyTeacherSet(base(), { duration: { v: '1y', at: at(1) }, rescreen: { v: true, at: at(2) } }, '2027-01-05')
t('과정을 정한 뒤에 재응시를 걸면 재응시가 이긴다', r.profile.duration === null && r.profile.cefrBand === null)
const fresh = { profile: { duration: null, style: null, cefrBand: null, cefrPct: null, levelMath: null, levelEnglish: null, startedAt: null }, dayStates: {}, currentDayIndex: 0 }
r = applyTeacherSet(fresh, { duration: { v: 'f1', at: at(1) } }, '2027-01-05')
t('처음 접속하는 학생: 선별 없이 바로 그 과정으로', r.profile.duration === 'f1' && r.profile.cefrBand === 'pre_a1' && r.profile.levelMath === 'basic' && r.profile.levelEnglish === 'basic' && r.profile.startedAt === '2027-01-05')
r = applyTeacherSet(base(), { levelMath: { v: 'adv', at: at(1) } }, '2027-01-05')
t('기초 과정에는 기초 레벨만 있다', r.profile.levelMath === 'basic')
r = applyTeacherSet(base(), { duration: { v: '9y', at: at(1) }, startedAt: { v: 'soon', at: at(1) }, levelMath: { v: 'max', at: at(1) } }, '2027-01-05')
t('잘못된 값은 무시한다', r.profile.duration === 'f1' && r.profile.startedAt === '2026-12-01' && r.profile.levelMath === 'basic')
t('묶음은 시각순', pendingGroups({ a: { v: 1, at: at(3) }, b: { v: 2, at: at(1) }, c: { v: 3, at: at(3) } }).map((g) => Object.keys(g.keys).join('')).join() === 'b,ac')

console.log('현황판 판정')
const NOW = new Date(2027, 0, 13, 10, 0)            // 2027-01-13 수요일
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const day = (n) => { const d = new Date(NOW); d.setDate(d.getDate() + n); return d }
const act = (o = {}) => ({ startedAt: '2027-01-04', placed: true, dayStates: {}, attempts: [], attendance: {}, reviewQueue: {}, ...o })
const fin = (n, checkin) => ({ doneBlocks: [0], finished: true, finishedAt: new Date(day(n).setHours(9)).toISOString(), checkin })
t('평일 수 세기 (월~금)', weekdaysBetween('2027-01-04', '2027-01-12') === 7 && weekdaysBetween('2027-01-09', '2027-01-10') === 0 && weekdaysBetween('2027-01-12', '2027-01-04') === 0)
let s = summarize(act({ dayStates: { 0: fin(0) }, attendance: { [iso(day(0))]: true } }), NOW)
t('오늘 하루 분량을 끝냈으면 "완료"', s.today === 'done')
s = summarize(act({ attendance: { [iso(day(0))]: true } }), NOW)
t('문제만 풀었으면 "하는 중"', s.today === 'partial')
s = summarize(act({ dayStates: { 0: fin(-1) }, attendance: { [iso(day(-1))]: true } }), NOW)
t('어제 끝낸 것은 오늘 "아직"', s.today === 'none' && s.week[5].on && !s.week[6].on)
t('주말 칸 표시', s.week.filter((x) => x.weekend).length === 2)
s = summarize(act({ dayStates: { 0: fin(-9), 1: fin(-8) } }), NOW)
t('밀린 날 = 시작일부터 어제까지 평일 7일 − 완료 2일', s.expectedDays === 7 && s.behind === 5 && s.flags.includes('behind'))
s = summarize(act({ dayStates: Object.fromEntries([...Array(4)].map((_, i) => [i, fin(-9 + i)])) }), NOW)
t('4일 밀린 것은 아직 경고하지 않는다', s.behind === 3 && !s.flags.includes('behind'))
t('직전 평일 3일 동안 안 했으면 "미학습"', s.flags.includes('inactive'))
s = summarize(act({ attendance: { [iso(day(-2))]: true } }), NOW)
t('이틀 전에 했으면 미학습이 아니다', !s.flags.includes('inactive'))
s = summarize(act({ attendance: { [iso(day(0))]: true } }), NOW)
t('오늘 했으면 미학습이 아니다', !s.flags.includes('inactive'))
const MON = new Date(2027, 0, 11, 9, 0)             // 월요일 아침
s = summarize(act({ attendance: { '2027-01-08': true } }), MON)
t('월요일 아침: 주말 때문에 미학습으로 잡히지 않는다 (금요일에 함)', !s.flags.includes('inactive'))
s = summarize(act({ startedAt: iso(day(-1)) }), NOW)
t('어제 시작한 학생은 미학습·밀림 경고가 없다', s.flags.length === 0 && s.behind === 1)
s = summarize(act({ startedAt: iso(day(3)) }), NOW)
t('시작일이 아직 안 된 학생은 진도를 따지지 않는다', s.expectedDays === null && s.flags.length === 0)
s = summarize(act({ placed: false, startedAt: null }), NOW)
t('과정이 정해지지 않은 학생은 "시작 전"만', s.flags.join() === 'notStarted' && s.expectedDays === null)
const tries = (n, right) => [...Array(n)].map((_, i) => ({ skillTag: i % 2 ? 'a' : 'b', correct: i < right, seconds: 1, at: '', source: '' }))
t('최근 20문항 중 9개 맞으면 "정답률 낮음"', summarize(act({ attempts: tries(20, 9) }), NOW).flags.includes('lowAccuracy'))
t('딱 절반이면 경고하지 않는다', !summarize(act({ attempts: tries(20, 10) }), NOW).flags.includes('lowAccuracy'))
t('문항이 10개 미만이면 판단하지 않는다', !summarize(act({ attempts: tries(9, 0) }), NOW).flags.includes('lowAccuracy'))
s = summarize(act({ attempts: [...tries(30, 30), ...tries(20, 5)] }), NOW)
t('예전에 잘했어도 최근 20문항으로 본다', s.recentPct === 25 && s.attempts === 50 && s.flags.includes('lowAccuracy'))
s = summarize(act({ dayStates: { 0: fin(-5, 2), 1: fin(-2, 0), 2: fin(-1, 0) } }), NOW)
t('최근 체크인 3번 중 2번 "어려웠어요"면 표시', s.flags.includes('struggling') && s.checkins.join() === '0,0,2')
s = summarize(act({ dayStates: { 0: fin(-5, 0), 1: fin(-4, 0), 2: fin(-3, 1), 3: fin(-2, 2), 4: fin(-1, 1) } }), NOW)
t('예전에 어려웠어도 최근이 괜찮으면 표시하지 않는다', !s.flags.includes('struggling'))
s = summarize(act({ reviewQueue: { a: { step: 0, due: iso(day(0)), addedAt: '', lapses: 1 }, b: { step: 1, due: iso(day(2)), addedAt: '', lapses: 1 }, c: { step: 0, due: iso(day(-3)), addedAt: '', lapses: 2 } } }), NOW)
t('복습 대기 = 오늘까지 날짜가 된 것', s.reviewDue === 2)
s = summarize(act({ attendance: Object.fromEntries([0, -1, -2, -5].map((n) => [iso(day(n)), true])) }), NOW)
t('연속 학습일', s.streak === 3)
const sk = skillBreakdown([...tries(4, 1), { skillTag: 'c', correct: true, seconds: 1, at: '', source: '' }])
t('영역별 정답률은 약한 순', sk.map((x) => `${x.tag}:${x.pct}`).join() === 'a:0,b:50,c:100', JSON.stringify(sk))

console.log(`\n${pass} 통과 / ${fail} 실패`)
process.exit(fail ? 1 : 0)
