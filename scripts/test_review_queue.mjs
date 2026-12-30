// 간격 복습 큐(app/src/lib/review.ts) 검증 — 실제 소스를 그대로 변환해 불러온다.
//   node scripts/test_review_queue.mjs
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'app')
const ts = createRequire(join(root, 'package.json'))('typescript')
const out = join(mkdtempSync(join(tmpdir(), 'review-')), 'review.mjs')
writeFileSync(out, ts.transpileModule(readFileSync(join(root, 'src/lib/review.ts'), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
}).outputText)
const { applyAnswer, dueIds, pickWarmup, addDays, questionId, INTERVALS } = await import(pathToFileURL(out))

let pass = 0, fail = 0
const t = (name, cond, extra = '') => { if (cond) { pass++; console.log('  ✓', name) } else { fail++; console.log('  ✗', name, extra) } }
const D0 = '2026-12-28'
const day = (n) => addDays(D0, n)

console.log('날짜')
t('월말·연말을 넘긴다', addDays('2026-12-31', 1) === '2027-01-01' && addDays('2027-02-28', 1) === '2027-03-01')
t('21일 뒤', addDays('2026-12-28', 21) === '2027-01-18')

console.log('틀리면 등록')
const untouched = {}
let r = applyAnswer(untouched, 'q1', false, D0)
t('처음 틀리면 큐에 들어가고 내일 나온다', r.outcome.kind === 'added' && r.queue.q1.due === day(1) && r.queue.q1.step === 0)
t('원본 큐는 바뀌지 않는다', Object.keys(untouched).length === 0 && r.queue !== untouched)
t('큐에 없는 문항을 맞히면 아무 일도 없다', applyAnswer({}, 'q9', true, D0).outcome.kind === 'none')
t('당일에는 복습 대상이 아니다', dueIds(r.queue, D0).length === 0)
t('다음 날 복습 대상이 된다', dueIds(r.queue, day(1)).join() === 'q1')

console.log('1 → 3 → 7 → 21일, 네 번 맞히면 졸업')
let q = r.queue, today = day(1); const gaps = []
for (let i = 0; i < 4; i++) {
  const a = applyAnswer(q, 'q1', true, today)
  if (a.outcome.kind === 'advanced') { gaps.push(a.outcome.inDays); today = a.queue.q1.due }
  else gaps.push(a.outcome.kind)
  q = a.queue
}
t('간격이 3, 7, 21일로 늘고 네 번째 정답에 졸업', gaps.join() === '3,7,21,graduated', gaps.join())
t('졸업하면 큐에서 사라진다', !('q1' in q))
t('처음 틀린 날부터 졸업까지 32일', today === day(1 + 3 + 7 + 21), today)

console.log('복습 날짜 전 정답은 세지 않는다')
r = applyAnswer({}, 'q2', false, D0)
let e = applyAnswer(r.queue, 'q2', true, D0)
t('같은 날 다시 맞혀도 간격이 늘지 않는다', e.outcome.kind === 'early' && e.queue.q2.step === 0 && e.queue.q2.due === day(1))
e = applyAnswer(applyAnswer(r.queue, 'q2', true, day(1)).queue, 'q2', true, day(2))
t('3일 간격 도중에 맞혀도 그대로', e.outcome.kind === 'early' && e.queue.q2.step === 1 && e.queue.q2.due === day(4))

console.log('복습 중 다시 틀리면 처음부터')
let m = applyAnswer({}, 'q3', false, D0).queue
m = applyAnswer(m, 'q3', true, day(1)).queue
m = applyAnswer(m, 'q3', true, day(4)).queue          // step 2, 7일 대기
const back = applyAnswer(m, 'q3', false, day(11))
t('간격이 1일로 되돌아간다', back.outcome.kind === 'reset' && back.queue.q3.step === 0 && back.queue.q3.due === day(12))
t('틀린 횟수가 쌓이고 처음 틀린 날은 유지', back.queue.q3.lapses === 2 && back.queue.q3.addedAt === D0)

console.log('늦게 돌아와도 밀린 문항이 남아 있다')
t('열흘 뒤에도 복습 대상', dueIds(applyAnswer({}, 'q4', false, D0).queue, day(10)).join() === 'q4')
const late = applyAnswer(applyAnswer({}, 'q4', false, D0).queue, 'q4', true, day(10))
t('늦게 맞히면 그날 기준으로 3일 뒤', late.queue.q4.due === day(13))

console.log('워밍업 구성')
const bank = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((id) => ({ id }))
const byId = new Map(bank.map((x) => [x.id, x]))
const queue = {
  c: { step: 0, due: day(1), addedAt: D0, lapses: 1 },
  a: { step: 1, due: day(-2), addedAt: D0, lapses: 1 },
  f: { step: 0, due: day(1), addedAt: D0, lapses: 3 },
  h: { step: 2, due: day(5), addedAt: D0, lapses: 1 },      // 아직 아님
  zz: { step: 0, due: day(0), addedAt: D0, lapses: 1 },     // 문제은행에서 사라진 문항
}
let w = pickWarmup(queue, day(1), 5, byId, bank, (x) => x.id)
t('복습 문항이 먼저, 오래 밀린 것·많이 틀린 것 순', w.slice(0, 3).map((x) => x.id).join() === 'a,f,c', w.map((x) => x.id).join())
t('복습 표시가 붙는다', w.slice(0, 3).every((x) => x.review) && w.slice(3).every((x) => !x.review))
t('남는 자리는 새 문항으로 채워 5문항', w.length === 5)
t('같은 문항이 두 번 나오지 않는다', new Set(w.map((x) => x.id)).size === 5)
t('아직 날짜가 안 된 문항은 복습으로 나오지 않는다', !w.some((x) => x.id === 'h' && x.review))
t('사라진 문항은 건너뛴다', !w.some((x) => x.id === 'zz'))
const many = Object.fromEntries(bank.map((x) => [x.id, { step: 0, due: day(0), addedAt: D0, lapses: 1 }]))
w = pickWarmup(many, day(1), 5, byId, bank, (x) => x.id)
t('복습이 5개를 넘으면 5개만 내고 나머지는 다음 날로', w.length === 5 && w.every((x) => x.review))
t('큐가 비면 전부 새 문항', pickWarmup({}, day(1), 5, byId, bank, (x) => x.id).every((x) => !x.review))

console.log('문항 ID')
const qa = { subject: 'math', skill_tag: 'x', stem_i18n: { en: '3 + 4 = ?', ko: '3 + 4 = ?' } }
t('같은 문항은 같은 ID', questionId(qa) === questionId({ ...qa, stem_i18n: { en: '3 + 4 = ?' } }))
t('다른 문항은 다른 ID', questionId(qa) !== questionId({ ...qa, stem_i18n: { en: '3 + 5 = ?' } }))
t('간격 설정', INTERVALS.join() === '1,3,7,21')
// 실제 문제은행 전체에서 ID가 겹치지 않아야 한다 (겹치면 서로 다른 문항의 복습 기록이 섞인다)
const all = ['sample_questions', 'question_bank_math', 'question_bank_rla', 'question_bank_foundation']
  .flatMap((f) => { const d = JSON.parse(readFileSync(join(root, 'src/data', f + '.json'), 'utf8')); return Array.isArray(d) ? d : d.questions })
const ids = new Set(all.map(questionId))
t(`문제은행 ${all.length}문항의 ID가 모두 다르다`, ids.size === all.length, `${ids.size} / ${all.length}`)

console.log(`\n${pass} 통과 / ${fail} 실패`)
process.exit(fail ? 1 : 0)
