import { save } from './intros.mjs'

// A different guest can change while the editor is open. Only compare the
// person being edited, then apply the change to the latest list.
export function applyEdit(people, { before, person }) {
  if (!person || typeof person !== 'object') throw Error('Missing guest.')
  if (person.id != null) {
    const current = people.find((p) => p.id === person.id)
    if (
      !current ||
      !before ||
      Object.keys(current).some((key) =>
        key === 'via'
          ? JSON.stringify(before.via) !== JSON.stringify(current.via)
          : before[key] !== current[key],
      )
    )
      return null
  } else if (before != null) throw Error('Missing guest ID.')
  const next = save(people, person)
  if (new TextEncoder().encode(JSON.stringify(next)).length > 1500000)
    throw Error(
      'This list is full. Download a backup before adding more notes.',
    )
  return { people: next, id: person.id ?? next.at(-1).id }
}
