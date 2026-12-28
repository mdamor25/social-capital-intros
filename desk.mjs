import {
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
let people = sample(today),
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
  const tasks = queue(people, today, owner)
  const due = tasks.filter((p) => p.dueNow)
  const all = people
    .filter((p) => owner === 'All' || p.owner === owner)
    .sort((a, b) => a.name.localeCompare(b.name))
  const shown =
    filter === 'Due now'
      ? due
      : filter === 'Connectors'
        ? all.filter((p) => p.kind === 'Connector')
        : filter === 'Closed'
          ? all.filter((p) => p.stage === 'Closed')
          : [
              ...tasks,
              ...all.filter((p) => !['To ask', 'Asked'].includes(p.stage)),
            ]
  if (!shown.some((p) => p.id === selected)) selected = shown[0]?.id
  $('summary').textContent =
    due.length +
    ' due by today  /  ' +
    tasks.length +
    ' open  /  ' +
    shown.length +
    ' shown'
  $('handoff').disabled = !tasks.length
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
    const pending = ['To ask', 'Asked'].includes(p.stage)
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
        () => update({ ...p, stage: 'Asked', due: day(today, 7) }),
        'solid',
      ),
    )
  if (['To ask', 'Asked'].includes(p.stage)) {
    area.append(
      text(
        'p',
        (p.stage === 'Asked' ? 'Follow up by ' : 'Reach out by ') +
          fmt(p.due) +
          '.',
      ),
    )
    actions.append(
      button('Connected', () => update({ ...p, stage: 'Connected' })),
    )
  }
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
function update(p) {
  const next = save(people, p)
  people = next
  selected = p.id ?? next.at(-1).id
  dirty = true
  $('status').textContent = 'Unsaved changes. Save a file to keep this version.'
  $('filter').value = 'Everyone'
  $('who').value = 'All'
  draw()
}
function edit(p, via) {
  editing = p?.id
  $('heading').textContent = p ? 'Edit person' : 'Add someone'
  const values = p || {
    name: '',
    note: '',
    kind: 'Interview',
    owner: 'Max',
    stage: 'To ask',
    due: today,
    via: via ? [via] : [],
  }
  for (const key of ['name', 'note', 'kind', 'owner', 'stage', 'due'])
    $(key).value = values[key]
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
  $('dialog').showModal()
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
    for (const key of ['name', 'note', 'kind', 'owner', 'stage', 'due'])
      p[key] = $(key).value
    update(p)
    $('dialog').close()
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
  if (dirty) {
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
draw()
