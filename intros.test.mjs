import test from 'node:test'
import assert from 'node:assert/strict'
import {
  day,
  queue,
  save,
  routes,
  sample,
  validate,
  handoff,
} from './intros.mjs'
const today = '2027-01-02',
  list = sample(today)
test('a guest with two possible introductions appears once', () => {
  const rows = queue(list, today)
  assert.equal(rows.filter((r) => r.id === 3).length, 1)
  assert.deepEqual(
    rows.find((r) => r.id === 3).paths.map((path) => path.map((p) => p.id)),
    [[1]],
  )
})
test('a new connection shortens the route to the next guest', () => {
  assert.deepEqual(
    routes(list, list[4])[0].map((p) => p.id),
    [1, 2, 4],
  )
  const after = save(list, { ...list[1], stage: 'Connected' })
  assert.deepEqual(
    routes(after, list[4])[0].map((p) => p.id),
    [2, 4],
  )
  assert.equal(routes(after, list[2]).length, 2)
  assert.equal(list[1].stage, 'Asked')
})
test('a closed introduction blocks that branch only', () => {
  const next = save(list, { ...list[1], stage: 'Closed' })
  assert.deepEqual(routes(next, list[4]), [])
  assert.equal(routes(next, list[2]).length, 1)
})
test('normalized duplicates, dangling links and cycles are rejected', () => {
  assert.throws(
    () => save(list, { ...list[1], id: null, name: '  rOWAN   Lee' }),
    /Already/,
  )
  assert.throws(() => save(list, { ...list[0], via: [5] }), /lead back/)
  assert.throws(() => save(list, { ...list[2], via: [33] }), /missing/)
})
test('handoff respects assignment and does not double-count people', () => {
  assert.equal(queue(list, today, 'Max').length, 1)
  assert.ok(!handoff(list, today, 'Max').includes('Drew Patel'))
  assert.deepEqual(
    queue(list, today).map((p) => p.dueNow),
    [true, true, false, false],
  )
  assert.equal(day(today, -2), '2026-12-31')
})
test('round trips work and corrupted imports never replace the board', () => {
  assert.deepEqual(validate(JSON.parse(JSON.stringify(list))), list)
  for (const bad of [
    { id: 1 },
    { due: '2027-02-29' },
    { name: '' },
    { via: [1, 1] },
    { owner: 'other' },
  ])
    assert.throws(() =>
      validate([...list, { ...list[0], id: 9, name: 'Test', ...bad }]),
    )
  assert.deepEqual(validate([]), [])
})
