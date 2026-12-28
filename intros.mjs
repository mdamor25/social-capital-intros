// A person gets one next step, even if several people can introduce them.
export const stages = ['To ask', 'Asked', 'Connected', 'Scheduled', 'Closed']
export const active = (p) => ['To ask', 'Asked', 'Scheduled'].includes(p.stage)
export const action = (p) =>
  ({
    'To ask': 'Reach out to ',
    Asked: 'Follow up with ',
    Scheduled: 'Prepare for ',
  })[p.stage]
export const owners = ['Max', 'Esteban']
export const kinds = ['Connector', 'Interview', 'Campus event', 'Both']
const clean = (name) =>
  name.trim().normalize('NFKC').replace(/\s+/g, ' ').toLowerCase()
export function day(date, offset = 0) {
  const stamp = Date.parse(date + 'T00:00:00Z')
  if (
    !Number.isFinite(stamp) ||
    new Date(stamp).toISOString().slice(0, 10) !== date
  )
    throw Error('Choose a valid date.')
  return new Date(stamp + offset * 86400000).toISOString().slice(0, 10)
}
export function sample(today) {
  return [
    [
      'Rowan Lee',
      'Connector',
      'Max',
      'Connected',
      0,
      [],
      'Runs a neighborhood founder group. Offered two introductions.',
    ],
    [
      'Drew Patel',
      'Interview',
      'Esteban',
      'Asked',
      -2,
      [1],
      'Left a rotation program to buy a small repair business. Ask about the first payroll.',
    ],
    [
      'Noor Ellis',
      'Campus event',
      'Max',
      'To ask',
      0,
      [1, 2],
      'First product hire. Ask what changed after the first 20 customers.',
    ],
    [
      'Casey Bell',
      'Connector',
      'Esteban',
      'To ask',
      3,
      [2],
      'Knows the alumni operators group. Ask who would talk about a failed deal.',
    ],
    [
      'Alex Shaw',
      'Both',
      'Esteban',
      'To ask',
      5,
      [4],
      'Opened a second location while still in college.',
    ],
  ].map(([name, kind, owner, stage, offset, via, note], i) => ({
    id: i + 1,
    name,
    kind,
    owner,
    stage,
    due: day(today, offset),
    via,
    note,
    contact: '',
    next: '',
    event: '',
    last: '',
  }))
}
export function validate(list) {
  if (!Array.isArray(list) || list.length > 500)
    throw Error('Expected at most 500 people.')
  const names = new Set(),
    byId = new Map()
  for (const row of list) {
    if (
      !row ||
      !Number.isSafeInteger(row.id) ||
      row.id < 1 ||
      row.id > 1000000 ||
      byId.has(row.id)
    )
      throw Error('Check the person IDs.')
    if (
      typeof row.name !== 'string' ||
      !row.name.trim() ||
      row.name.length > 80 ||
      typeof row.note !== 'string' ||
      row.note.length > 650
    )
      throw Error('Check the name and notes.')
    const key = clean(row.name)
    if (names.has(key))
      throw Error(
        'Already on the list. Edit their entry to add another introduction, or include a company to distinguish names.',
      )
    if (
      !owners.includes(row.owner) ||
      !stages.includes(row.stage) ||
      !kinds.includes(row.kind)
    )
      throw Error('Check the owner, type and status.')
    if (typeof row.due !== 'string') throw Error('Check the follow-up date.')
    day(row.due)
    for (const key of ['event', 'last']) {
      if (row[key] === undefined || row[key] === '') continue
      if (typeof row[key] !== 'string') throw Error('Check the dates.')
      day(row[key])
    }
    if (row.stage === 'Scheduled' && !row.event)
      throw Error('Add the event or interview date.')
    if (row.stage === 'Scheduled' && row.due > row.event)
      throw Error('Set the prep date on or before the event.')
    for (const key of ['contact', 'next']) {
      if (
        row[key] !== undefined &&
        (typeof row[key] !== 'string' || row[key].length > 240)
      )
        throw Error('Check the contact and next step.')
    }
    if (!Array.isArray(row.via) || row.via.length !== new Set(row.via).size)
      throw Error('Check the introductions.')
    names.add(key)
    byId.set(row.id, row)
  }
  const done = new Set(),
    path = new Set()
  function visit(id) {
    if (done.has(id)) return
    if (path.has(id))
      throw Error('The introduction would lead back to the same person.')
    if (!byId.has(id)) throw Error('This introduction is missing a person.')
    path.add(id)
    byId.get(id).via.forEach(visit)
    path.delete(id)
    done.add(id)
  }
  list.forEach((p) => visit(p.id))
  return list.map(
    ({
      id,
      name,
      kind,
      owner,
      stage,
      due,
      via,
      note,
      contact = '',
      next = '',
      event = '',
      last = '',
    }) => ({
      id,
      name: name.trim(),
      kind,
      owner,
      stage,
      due,
      via: [...via],
      note: note.trim(),
      contact: contact.trim(),
      next: next.trim(),
      event,
      last,
    }),
  )
}
export function save(list, row) {
  const id = row.id ?? Math.max(0, ...list.map((p) => p.id)) + 1
  if (row.id != null && !list.some((p) => p.id === id))
    throw Error('Unknown person.')
  return validate(
    row.id == null
      ? [...list, { ...row, id }]
      : list.map((p) => (p.id === id ? row : p)),
  )
}
export function routes(list, target) {
  // Stop at the nearest person we've actually spoken to. A closed lead cannot bridge an introduction.
  const byId = new Map(list.map((p) => [p.id, p]))
  const queue = target.via.map((id) => [id]),
    seen = new Set(),
    paths = []
  while (queue.length) {
    const path = queue.shift(),
      person = byId.get(path[0])
    if (!person || seen.has(person.id) || person.stage === 'Closed') continue
    seen.add(person.id)
    if (['Connected', 'Scheduled'].includes(person.stage))
      paths.push(path.map((id) => byId.get(id)))
    else for (const id of person.via) queue.push([id, ...path])
  }
  return paths
}
export function queue(list, today, owner = 'All') {
  return list
    .filter((p) => active(p) && (owner === 'All' || p.owner === owner))
    .sort((a, b) => a.due.localeCompare(b.due) || a.id - b.id)
    .map((p) => ({ ...p, dueNow: p.due <= today, paths: routes(list, p) }))
}
export function handoff(list, today, owner) {
  return queue(list, today, owner)
    .map((p) => {
      const via = p.paths.length
        ? p.paths[0].map((x) => x.name).join(' → ')
        : p.via.length
          ? 'No confirmed route'
          : 'Direct'
      return [
        p.due + ' · ' + p.owner + ' · ' + action(p) + p.name,
        p.kind + ' · ' + via,
        p.event && 'Event: ' + p.event,
        p.next,
        p.contact,
        p.note,
      ]
        .filter(Boolean)
        .join('\n')
    })
    .join('\n\n')
}
