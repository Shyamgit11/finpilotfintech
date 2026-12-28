/** Quote a CSV cell and defuse text that a spreadsheet would run as a formula. */
function cell(value) {
  let text = String(value ?? '')
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}
export const toCsv = (rows, columns) =>
  [columns.map((c) => c.label), ...rows.map((r) => columns.map((c) => r[c.key]))].map((r) => r.map(cell).join(',')).join('\r\n')

export function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
