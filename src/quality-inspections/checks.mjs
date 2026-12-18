export const methods = ['Vernier Caliper', 'Micrometer', 'Bore Gauge', 'Height Gauge', 'Surface Roughness Tester']
// Illustrative dimensions only. Replace with released part and revision data before production use.
export function plan(record) {
  const id = record.componentNo || ''
  const [od, length, bore] = Object.entries({
    FL: [90, 24, 35],
    AX: [42, 160, 0],
    BS: [48, 60, 32],
    'PN-10234': [64, 80, 32],
    SP: [96, 18, 28],
    'PN-0412': [20, 85, 0],
    'RM-EN19': [50, 180, 0],
    RM: [42, 165, 0],
  }).find(([prefix]) => id.startsWith(prefix))?.[1] || [40, 80, 0]
  return [
    ['Outside diameter', od, 0.05, 1],
    ['Overall length', length, 0.1, 0],
    ...(bore ? [['Bore diameter', bore, 0.02, 2]] : []),
    ['Face runout', 0, 0.05, 3],
    ['Surface finish Ra', 0, 1.6, 4],
  ].map(([name, value, tol, index]) => ({
    name,
    value,
    tol,
    method: methods[index],
    spec: (value ? value + ' ± ' + tol : '≤ ' + tol) + (index === 4 ? ' µm' : ' mm'),
  }))
}
export function validReading(value, p) {
  return (
    typeof value === 'string' &&
    /^(?:\d+\.?\d*|\.\d+)$/.test(value) &&
    Math.abs(Number(value) - p.value) <= p.tol + 1e-10
  )
}
function rowProblem(row, p) {
  if (!row || row.value === '')
    return row?.result ? 'Enter the actual reading.' : 'Enter the actual reading and select a result.'
  if (typeof row.value !== 'string' || !/^(?:\d+\.?\d*|\.\d+)$/.test(row.value) || !Number.isFinite(Number(row.value)))
    return 'Enter a non-negative number in Actual Reading.'
  if (!methods.includes(row.method)) return 'Select a measurement method.'
  if (row.result !== 'Rejection' && row.result !== 'Rework') {
    if (!validReading(row.value, p))
      return `Reading ${row.value} is outside the specification (${p.spec}). Verify the reading. If correct, select Rejection or Rework.`
    if (row.result !== 'OK') return 'Select OK, Rejection or Rework.'
    return
  }
  const d = row.defect
  const missing = []
  if (typeof d?.type !== 'string' || !d.type.trim()) missing.push('Defect Type')
  if (d?.qty !== 1) missing.push('Quantity (must be 1)')
  if (row.result === 'Rejection' && (typeof d?.cause !== 'string' || !d.cause.trim())) missing.push('Root Cause')
  if (typeof d?.remarks !== 'string' || !d.remarks.trim()) missing.push('Remarks')
  if (missing.length) return `Open ${row.result} and complete ${missing.join(', ')}.`
}

export function completeRow(row, p) {
  return !rowProblem(row, p)
}
export function summary(record, pieces) {
  const params = plan(record)
  let okQty = 0,
    matRejQty = 0,
    macRejQty = 0,
    reworkQty = 0
  for (const rows of Object.values(pieces)) {
    if (!Array.isArray(rows) || rows.length !== params.length || !params.every((p, i) => completeRow(rows[i], p)))
      continue
    // A piece with multiple defects belongs to its first rejection category only.
    const rejected = rows.find((row) => row.result === 'Rejection')
    if (rejected) {
      if (rejected.defect.type === 'Material') matRejQty++
      else macRejQty++
    } else if (rows.some((row) => row.result === 'Rework')) reworkQty++
    else okQty++
  }
  const total = okQty + matRejQty + macRejQty + reworkQty
  return { okQty, matRejQty, macRejQty, reworkQty, total }
}
// Report the first blocked piece, grouping parameters that need the same fix.
export function inspectionIssue(record, pieces, bulk) {
  const issue = (message, piece = null, problems = []) => ({ message, piece, problems })
  if (!pieces || typeof pieces !== 'object' || Array.isArray(pieces))
    return issue('Piece readings are required.')
  const ids = Object.keys(pieces)
  if (!ids.length) return issue('Enter an actual reading and select a result for each parameter.', 1)
  if (ids.some((id) => !(/^[1-9]\d*$/.test(id) && +id <= record.qty)))
    return issue(`Choose a piece number from 1 to ${record.qty}.`)
  if (Object.keys(record.inspection?.pieces || {}).some((id) => !Object.hasOwn(pieces, id)))
    return issue('Previously inspected pieces are missing. Reopen the routecard to review the saved readings.')
  const params = plan(record)
  for (const id of ids) {
    const rows = pieces[id]
    if (!Array.isArray(rows) || rows.length !== params.length)
      return issue('The readings do not match the inspection plan. Review the parameters for this piece.', +id)
    const problems = new Map()
    params.forEach((p, index) => {
      const reason = rowProblem(rows[index], p)
      if (!reason) return
      if (!problems.has(reason)) problems.set(reason, { reason, index, names: [] })
      problems.get(reason).names.push(p.name)
    })
    if (problems.size) {
      const details = [...problems.values()]
      return issue(details.map(p => p.names.join(', ') + ' - ' + p.reason).join(' '), +id, details)
    }
  }
  if (bulk && ids.length !== record.qty) {
    let first = 1
    while (Object.hasOwn(pieces, first)) first++
    return issue(`Only ${ids.length} of ${record.qty} pieces are complete. Inspect all pieces before saving multiple routecards together.`, first)
  }
}

// The server expects a string on failure and undefined on success.
export function validate(record, pieces, bulk) {
  const issue = inspectionIssue(record, pieces, bulk)
  if (issue) return issue.piece ? `Piece ${issue.piece} - ${issue.message}` : issue.message
}
