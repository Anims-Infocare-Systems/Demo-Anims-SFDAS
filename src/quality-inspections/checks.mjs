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
export function completeRow(row, p) {
  if (
    !row ||
    !Number.isFinite(Number(row.value)) ||
    !methods.includes(row.method) ||
    typeof row.value !== 'string' ||
    !/^(?:\d+\.?\d*|\.\d+)$/.test(row.value)
  )
    return false
  if (row.result === 'OK') return validReading(row.value, p)
  const d = row.defect
  return (
    (row.result === 'Rejection' || row.result === 'Rework') &&
    d?.qty === 1 &&
    (row.result === 'Rework' || (typeof d.cause === 'string' && d.cause.trim().length > 0)) &&
    [d.type, d.remarks].every((s) => typeof s === 'string' && s.trim())
  )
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
export function validate(record, pieces, bulk) {
  if (!pieces || typeof pieces !== 'object' || Array.isArray(pieces)) return 'Piece readings are required.'
  const ids = Object.keys(pieces)
  if (!ids.length || ids.some((id) => !(/^[1-9]\d*$/.test(id) && +id <= record.qty)))
    return 'Check piece numbers and quantities.'
  if (Object.keys(record.inspection?.pieces || {}).some((id) => !Object.hasOwn(pieces, id)))
    return 'Previously inspected pieces are missing.'
  if (summary(record, pieces).total !== ids.length)
    return 'Complete every started piece and resolve out-of-tolerance OK readings.'
  if (bulk && ids.length !== record.qty) return 'Inspect all pieces before clearing.'
}
