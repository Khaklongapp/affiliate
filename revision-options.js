// Both review screens send the same decision. Keep manual choices when a style is reverted.
window.GVRevisionOptions = function (x, parts, message, onChange = () => {}) {
  const make = (tag, text = '') => {
    const element = document.createElement(tag)
    element.textContent = text
    return element
  }
  const panel = make('div')
  panel.className = 'revisionOptions'
  const styles = window.GVStyles || {}
  const fields = []
  for (const [key, label, options, part] of [
    ['clipStyle', 'แนวคลิป', styles.clipStyles, 'clip'],
    ['voiceStyle', 'แนวการพากย์', styles.voiceStyles, 'voice'],
    ['speaker', 'เสียงพากย์', styles.speakers, 'voice']
  ]) {
    if (!options || !Object.keys(options).length) continue
    const row = make('label', label)
    const select = make('select')
    const original = x.data?.[key] || x[key] || (key === 'speaker' ? '' : 'auto')
    if (!Object.prototype.hasOwnProperty.call(options, original)) {
      select.add(new Option('ใช้ค่าเดิม', ''))
    }
    for (const [code, title] of Object.entries(options)) {
      select.add(new Option(title + (code === original ? ' · เดิม' : ''), code))
    }
    select.value = Object.prototype.hasOwnProperty.call(options, original) ? original : ''
    fields.push({key, label, options, part, select, original: select.value})
    select.addEventListener('change', update)
    row.append(select)
    panel.append(row)
  }
  const summary = make('div')
  summary.setAttribute('role', 'status')
  summary.className = 'revisionSummary'
  const noteLabel = make('label', 'รายละเอียดที่ต้องแก้')
  const note = make('textarea')
  note.rows = 3
  note.maxLength = 1500
  note.placeholder = 'เช่น เปลี่ยนข้อความบนปก หรือลดความเร็วเสียงพากย์'
  note.addEventListener('input', () => { message.textContent = '' })
  noteLabel.append(note)
  panel.append(summary, noteLabel)
  const previous = new Map()
  const changes = () => fields.filter(f => f.select.value !== f.original)
  const describe = list => list.map(f => f.label + ' ' + f.options[f.select.value]).join(' · ')
  function update() {
    message.textContent = ''
    const list = changes()
    for (const f of fields) f.select.classList.toggle('changed', list.includes(f))
    for (const [part, control] of Object.entries(parts)) {
      const checkbox = control.type === 'checkbox'
      const forced = list.some(f => f.part === part)
      if (forced && !previous.has(control)) previous.set(control, checkbox ? control.checked : control.value)
      if (forced || previous.has(control)) {
        if (checkbox) control.checked = forced || previous.get(control)
        else control.value = forced ? 'no' : previous.get(control)
        if (!forced) previous.delete(control)
        control.disabled = forced
      }
    }
    summary.textContent = list.length ? 'ส่งแก้ ' + describe(list) + ' ได้เลย หรือเพิ่มรายละเอียดด้านล่าง' : ''
    onChange(list.length > 0)
  }
  function read() {
    const list = changes()
    const data = {}
    for (const f of list) data[f.key] = f.select.value
    for (const [part, control] of Object.entries(parts)) {
      data[part] = control.type === 'checkbox' ? (control.checked ? 'no' : 'yes') : control.value
    }
    data.note = note.value.trim() || describe(list)
    if (!data.note && Object.keys(parts).some(key => data[key] === 'no')) {
      note.focus()
      message.textContent = 'กรุณาระบุจุดที่ต้องแก้ หรือเลือกแนวหรือเสียงพากย์ใหม่'
      return null
    }
    return data
  }
  return {panel, read}
}
