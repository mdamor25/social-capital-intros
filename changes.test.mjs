import test from 'node:test'
import assert from 'node:assert/strict'
import { applyEdit } from './changes.mjs'
import { sample, queue, handoff, validate } from './intros.mjs'
const today = '2027-02-15'
const list = sample(today)
test('a simultaneous edit to another guest survives the save', () => {
  const edit = (before, note) => ({ before, person: { ...before, note } })
  const first = applyEdit(list, edit(list[0], 'Meet on Monday')).people
  const other = applyEdit(first, edit(list[1], 'Talk to the club')).people
  assert.equal(other[0].note, 'Meet on Monday')
  assert.equal(other[1].note, 'Talk to the club')
  assert.equal(applyEdit(other, edit(list[0], 'Tuesday')), null)
})
test('new guests get server IDs even when two editors start from the same list', () => {
  const add = (name) => ({ person: { ...list[2], name, id: undefined } })
  const a = applyEdit(list, add('Lee'))
  const b = applyEdit(a.people, add('Sam'))
  assert.notEqual(a.id, b.id)
  assert.throws(() => applyEdit(b.people, add(' lee ')), /Already/)
})
test('a booked event keeps its prep deadline and channel in the handoff', () => {
  const before = list[2],
    person = {
      ...before,
      stage: 'Scheduled',
      event: '2027-02-19',
      contact: 'guest@example.org',
      next: 'Check microphones',
    }
  const { people } = applyEdit(list, { before, person })
  assert.equal(queue(people, today, 'Max')[0].dueNow, true)
  const file = handoff(people, today, 'Max')
  for (const value of [person.contact, person.event, person.next])
    assert.ok(file.includes(value))
  for (const event of ['', '2027-02-14', '2027-02-29'])
    assert.throws(() =>
      applyEdit(list, { before, person: { ...person, event } }),
    )
})
test('old exports can be opened without any of the new fields', () => {
  const old = list.map(({ next, contact, event, last, ...entry }) => entry)
  assert.deepEqual(validate(old), list)
})
