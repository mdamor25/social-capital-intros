import {
  active,
  sample,
  day,
  validate,
  save,
  queue,
  routes,
  handoff,
  owners,
  kinds,
  stages,
} from './intros.mjs'
const $ = (id) => document.getElementById(id)
const team = document.body.dataset.mode === 'team'
const fields = [
  'name',
  'note',
  'kind',
  'owner',
  'stage',
  'due',
  'last',
  'event',
  'contact',
  'next',
]
let revision = -1,
  saving = false,
  original
const now = new Date()
const today = new Date(now - now.getTimezoneOffset() * 60000)
  .toISOString()
  .slice(0, 10)
const fmt = (date) =>
  new Date(date + 'T12:00Z').toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
let people = team ? [] : sample(today),
  selected = 3,
  editing,
  dirty = false,
  mode = 'sample'
const current = () => people.find((p) => p.id === selected)
const text = (tag, value, cls = '') => {
  const el = document.createElement(tag)
  el.textContent = value
  el.className = cls
  return el
}
function button(label, fn, cls = '') {
  const b = text('button', label, cls)
  b.onclick = fn
  return b
}
function draw() {
  const owner = $('who').value,
    filter = $('filter').value
  const term = $('search').value.trim().toLowerCase()
  const matches = (p) =>
    [p.name, p.note, p.contact, p.next].some((v) =>
      v.toLowerCase().includes(term),
    )
  const tasks = queue(people, today, owner).filter(matches)
  const due = tasks.filter((p) => p.dueNow)
  const all = people
    .filter(matches)
    .filter((p) => owner === 'All' || p.owner === owner)
    .sort((a, b) => a.name.localeCompare(b.name))
  const shown =
    filter === 'Due now'
      ? due
      : filter === 'Waiting for reply'
        ? tasks.filter((p) => p.stage === 'Asked')
        : filter === 'Scheduled'
          ? tasks
              .filter((p) => p.stage === 'Scheduled')
              .sort((a, b) => a.event.localeCompare(b.event))
          : filter === 'Campus events'
            ? all.filter(
                (p) =>
                  ['Campus event', 'Both'].includes(p.kind) &&
                  p.stage !== 'Closed',
              )
            : filter === 'Connectors'
              ? all.filter((p) => p.kind === 'Connector')
              : filter === 'Closed'
                ? all.filter((p) => p.stage === 'Closed')
                : [...tasks, ...all.filter((p) => !active(p))]
  if (!shown.some((p) => p.id === selected)) selected = shown[0]?.id
  $('summary').textContent =
    due.length +
    ' due by today  /  ' +
    tasks.length +
    ' open  /  ' +
    shown.length +
    ' shown'
  $('handoff').disabled = !queue(people, today, owner).length
  $('handoff').textContent =
    owner === 'All'
      ? 'Download all follow-ups'
      : 'Download ' + owner + '’s follow-ups'
  $('people').replaceChildren()
  for (const p of shown) {
    const b = button(
      '',
      () => {
        selected = p.id
        draw()
        if (window.innerWidth < 730)
          $('detail').scrollIntoView({ behavior: 'smooth' })
      },
      'person',
    )
    b.setAttribute('aria-pressed', String(p.id === selected))
    const pending = active(p)
    b.append(
      text('span', p.name),
      text(
        'b',
        pending ? fmt(p.due) : p.stage,
        pending && p.due <= today ? 'late' : '',
      ),
      text(
        'small',
        p.owner + ' · ' + p.kind + (pending ? ' · ' + p.stage : ''),
      ),
    )
    $('people').append(b)
  }
  const area = $('detail'),
    p = current()
  area.replaceChildren()
  if (!p) {
    area.append(
      text(
        'h2',
        people.length ? 'No one in this view' : 'Who did you talk to?',
      ),
      text(
        'p',
        people.length
          ? 'Try another filter.'
          : 'Add someone who offered an introduction. Then add the person they mentioned.',
      ),
    )
    return
  }
  const top = text('div', '', 'split')
  top.append(
    text('span', p.kind, 'tag'),
    button('Edit', () => edit(p)),
  )
  area.append(
    top,
    text('h2', p.name),
    text('p', p.note || 'No notes yet.', 'story'),
  )
  if (p.contact) area.append(text('small', p.contact))
  if (p.last) area.append(text('small', 'Last contact · ' + fmt(p.last)))
  if (p.event) area.append(text('p', 'Event or interview · ' + fmt(p.event)))
  if (p.next && p.stage !== 'Closed') {
    const next = text('p', p.owner + ' · ' + p.next)
    next.id = 'nextStep'
    area.append(next)
  }
  area.append(text('h3', 'Possible introductions'))
  const paths = routes(people, p)
  if (!paths.length)
    area.append(
      text(
        'p',
        p.via.length
          ? 'No confirmed connection yet.'
          : 'Direct contact. No introduction needed.',
      ),
    )
  for (const path of paths) {
    const line = text('div', '', 'route')
    for (const contact of [...path, p])
      line.append(
        text(
          'span',
          contact.name,
          contact.stage === 'Connected' ? 'known' : '',
        ),
      )
    area.append(line)
  }
  if (p.via.length)
    area.append(
      text(
        'small',
        'Mentioned by ' +
          p.via.map((id) => people.find((x) => x.id === id).name).join(', '),
      ),
    )
  const next = people.filter(
    (x) => x.via.includes(p.id) && !['Closed', 'Connected'].includes(x.stage),
  )
  if (next.length)
    area.append(
      text('h3', 'People to ask about'),
      text('p', next.map((x) => x.name).join(' · ')),
    )
  area.append(text('h3', p.owner + ' / ' + p.stage))
  const actions = text('div', '', 'tools')
  if (p.stage === 'To ask')
    actions.append(
      button(
        'Mark asked · follow up in 7 days',
        () =>
          update({
            ...p,
            stage: 'Asked',
            last: today,
            due: day(today, 7),
            next: 'Follow up if there’s no reply',
          }),
        'solid',
      ),
    )
  if (active(p)) {
    area.append(
      text(
        'p',
        (p.stage === 'Scheduled'
          ? 'Prepare by '
          : p.stage === 'Asked'
            ? 'Follow up by '
            : 'Reach out by ') +
          fmt(p.due) +
          '.',
      ),
    )
    actions.append(
      button(p.stage === 'Scheduled' ? 'Event complete' : 'Connected', () =>
        update({ ...p, stage: 'Connected', last: today, next: '' }),
      ),
    )
  }
  if (p.stage === 'Connected' || p.stage === 'Asked')
    actions.append(
      button('Schedule a date', () =>
        edit({
          ...p,
          stage: 'Scheduled',
          due: today,
          next: 'Confirm logistics with the guest',
        }),
      ),
    )
  if (p.stage === 'Connected')
    actions.append(
      button('Add an introduction', () => edit(null, p.id), 'solid'),
    )
  if (p.stage !== 'Closed')
    actions.append(
      button('Reassign to ' + (p.owner === 'Max' ? 'Esteban' : 'Max'), () =>
        update({ ...p, owner: p.owner === 'Max' ? 'Esteban' : 'Max' }),
      ),
    )
  area.append(actions)
}
function receive(board) {
  if (board.revision < revision) return
  people = validate(board.people)
  revision = board.revision
  $('add').disabled = false
  draw()
}
async function refresh() {
  if (saving || $('dialog').open || document.hidden) return
  try {
    const response = await fetch('/api/board', { cache: 'no-store' })
    if (!response.ok) throw Error()
    const board = await response.json()
    if (saving || $('dialog').open || board.revision <= revision) {
      if (!saving && $('status').dataset.offline && board.revision === revision)
        $('status').textContent = 'Back online'
      return
    }
    receive(board)
    $('status').textContent = 'Private list · Up to date'
  } catch {
    $('status').dataset.offline = 'yes'
    $('status').textContent =
      'Can’t sync right now. Retrying automatically. Check your connection or sign in again.'
  }
}
async function update(p) {
  if (saving) return
  const inForm = $('dialog').open
  const output = inForm ? $('error') : $('status')
  try {
    let next = save(people, p)
    if (team) {
      saving = true
      $('save').disabled = $('dismiss').disabled = true
      $('edit').inert = true
      $('add').disabled = true
      $('detail').inert = true
      output.textContent = 'Saving…'
      const before = inForm ? original : people.find((x) => x.id === p.id)
      const response = await fetch('/api/board', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ before, person: p }),
        signal: AbortSignal.timeout(15000),
      })
      const board = await response.json()
      if (response.status === 409) {
        receive(board)
        const latest = people.find((x) => x.id === p.id)
        if (inForm) {
          $('latest').hidden = false
          $('latest').onclick = () => edit(latest)
        }
        throw Error(
          'Someone edited this guest. Your change wasn’t saved.\nLatest entry: ' +
            [
              latest?.name,
              latest?.owner,
              latest?.stage,
              latest?.due,
              latest?.contact,
              latest?.next,
              latest?.note,
            ]
              .filter(Boolean)
              .join(' · '),
        )
      }
      if (!response.ok)
        throw Error(board.error || 'Check your connection and try again.')
      receive(board)
      selected = board.id
      $('status').textContent = 'Saved to the private list'
    } else {
      people = next
      selected = p.id ?? next.at(-1).id
      dirty = true
      $('status').textContent =
        'Unsaved changes. Save a file to keep this version.'
    }
    if (inForm) {
      $('dialog').close()
      $('filter').value = 'Everyone'
      $('who').value = 'All'
      $('search').value = ''
    }
    draw()
  } catch (err) {
    output.textContent =
      err.name === 'Error'
        ? err.message
        : 'Couldn’t confirm the save. Check your connection and try again.'
  } finally {
    saving = false
    $('edit').inert = $('detail').inert = false
    $('add').disabled = $('save').disabled = $('dismiss').disabled = false
  }
}
function edit(p, via) {
  editing = p?.id
  original = people.find((x) => x.id === editing)
  $('latest').hidden = true
  $('heading').textContent = p ? 'Edit person' : 'Add someone'
  const values = p || {
    name: '',
    note: '',
    contact: '',
    last: '',
    event: '',
    next: '',
    kind: 'Interview',
    owner: $('who').value === 'Esteban' ? 'Esteban' : 'Max',
    stage: 'To ask',
    due: today,
    via: via ? [via] : [],
  }
  for (const key of fields) $(key).value = values[key]
  $('via').replaceChildren()
  for (const contact of people.filter((x) => x.id !== editing)) {
    const label = text('label', ''),
      check = document.createElement('input')
    check.type = 'checkbox'
    check.value = contact.id
    check.checked = values.via.includes(contact.id)
    label.append(check, contact.name)
    $('via').append(label)
  }
  if (!$('via').children.length)
    $('via').textContent = 'Add other people to link them here.'
  $('error').textContent = ''
  if (!$('dialog').open) $('dialog').showModal()
  $('dialog').scrollTop = 0
}
$('edit').onsubmit = (e) => {
  e.preventDefault()
  try {
    const p = {
      id: editing,
      via: [...document.querySelectorAll('#via input:checked')].map((x) =>
        Number(x.value),
      ),
    }
    for (const key of fields) p[key] = $(key).value
    update(p)
  } catch (err) {
    $('error').textContent = err.message
  }
}
function download(name, content) {
  const url = URL.createObjectURL(
    new Blob([content], { type: 'text/plain;charset=utf-8' }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}
function replace(next, source) {
  if (dirty && !confirm('Discard unsaved changes to this list?')) return
  people = next
  selected = next[0]?.id
  $('search').value = ''
  mode = source
  dirty = false
  $('mode').textContent =
    source === 'sample'
      ? 'Sample contacts · All names are fictional'
      : 'Working copy · Keep the file private'
  $('who').value = 'All'
  $('filter').value = 'Everyone'
  $('status').textContent = ''
  draw()
}
$('handoff').onclick = () =>
  download(
    'follow-ups-' + $('who').value + '.txt',
    handoff(people, today, $('who').value),
  )
$('export').onclick = () => {
  download(
    'introductions-' + today + '.json',
    JSON.stringify({ version: 1, people }, null, 2),
  )
  dirty = false
  $('status').textContent =
    'File requested. Check your downloads before closing.'
}
$('load').onclick = () => $('file').click()
$('file').onchange = async (e) => {
  const file = e.target.files[0]
  if (!file) return
  try {
    if (file.size > 3000000) throw Error('Choose a file smaller than 3 MB.')
    const data = JSON.parse(await file.text())
    if (data.version !== 1)
      throw Error('Choose an introductions file saved here.')
    replace(validate(data.people), 'file')
  } catch (err) {
    $('status').textContent = 'Could not open file. ' + err.message
  } finally {
    e.target.value = ''
  }
}
window.addEventListener('beforeunload', (e) => {
  if (dirty || saving || $('dialog').open) {
    e.preventDefault()
    e.returnValue = true
  }
})
$('clear').onclick = () => replace([], 'blank')
$('demo').onclick = () => replace(sample(today), 'sample')
$('dismiss').onclick = () => $('dialog').close()
$('who').onchange = $('filter').onchange = draw
$('add').onclick = () => edit()
for (const [id, options] of Object.entries({
  kind: kinds,
  owner: owners,
  stage: stages,
}))
  for (const value of options) $(id).add(new Option(value))
$('date').textContent =
  'Guest notes   /   ' +
  now.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })
$('search').oninput = draw
$('dialog').oncancel = (e) => {
  if (saving) e.preventDefault()
}
if (team) {
  for (const id of ['clear', 'load', 'file', 'demo']) $(id).hidden = true
  $('mode').textContent = 'Private guest list'
  $('storage').textContent = 'Changes save online. Keep downloads private.'
  $('export').textContent = 'Download backup'
  $('add').disabled = true
  $('status').textContent = 'Opening private list…'
  refresh()
  setInterval(refresh, 15000)
  document.addEventListener('visibilitychange', refresh)
} else draw()
