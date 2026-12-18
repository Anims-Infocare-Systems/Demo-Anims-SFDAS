import { test } from 'node:test'
import assert from 'node:assert/strict'
import { inspectionIssue, plan, summary, validate, validReading } from '../src/quality-inspections/checks.mjs'
const record = { componentNo: 'FL-1180', qty: 3 }
const params = plan(record)
const ok = params.map((p) => ({ value: String(p.value), method: p.method, result: 'OK' }))
test('save feedback identifies the first incomplete piece and groups missing readings', () => {
  const rows = ok.map(row => ({ ...row, result: '', value: '' }))
  rows[0].value = '93'
  rows[1].value = '24'
  const issue = inspectionIssue(record, { 1: ok, 2: rows })
  assert.equal(issue.piece, 2)
  assert.equal(issue.problems.length, 3)
  assert.match(issue.problems[0].reason, /93.*90.*0\.05 mm/)
  assert.match(issue.problems[1].reason, /Select OK/)
  assert.deepEqual(issue.problems[2].names, params.slice(2).map(p => p.name))
  assert.match(validate(record, { 2: rows }), /Piece 2.*Outside diameter/)
})

test('bulk feedback points to the first missing piece and distinguishes missing defect details', () => {
  assert.equal(inspectionIssue(record, { 1: ok, 3: ok }, true).piece, 2)
  const row = { ...ok[0], result: 'Rejection', defect: { qty: 1, type: 'Material', remarks: 'Void' } }
  assert.match(validate(record, { 1: [row, ...ok.slice(1)] }), /Root Cause/)
})
test('limits are inclusive, invalid readings and missing defect details block save', () => {
  assert.ok(validReading('89.95', params[0]))
  assert.ok(validReading('90.05', params[0]))
  for (const value of ['', '90.051', '1e2', '-1'])
    assert.ok(validate(record, { 1: [{ ...ok[0], value }, ...ok.slice(1)] }))
  assert.ok(validate(record, { 1: ok.map((row) => ({ ...row, result: 'Rejection' })) }))
  assert.ok(validate(record, { 4: ok }))
  assert.ok(validate(record, { '01': ok }))
})
test('multiple rejected parameters count once and override rework', () => {
  const reject = ok.map((row) => ({
    ...row,
    result: 'Rejection',
    defect: { type: 'Material', qty: 1, cause: 'Void', remarks: 'Scrap' },
  }))
  const rework = ok.map((row) => ({
    ...row,
    result: 'Rework',
    defect: { type: 'Dimensional', qty: 1, cause: 'Tool wear', remarks: 'Refinish' },
  }))
  const pieces = { 1: ok, 2: rework, 3: [rework[0], ...reject.slice(1)] }
  assert.equal(validate(record, pieces, true), undefined)
  assert.deepEqual(summary(record, pieces), { total: 3, okQty: 1, matRejQty: 1, macRejQty: 0, reworkQty: 1 })
})

test('rework requires a complete defect record for one piece', () => {
  const details = { type: 'Machining', qty: 1, remarks: 'Deburr' }
  const first = { ...ok[0], defect: details }
  assert.equal(validate(record, { 1: [{ ...first, result: 'Rework' }, ...ok.slice(1)] }), undefined)
  assert.ok(validate(record, { 1: [{ ...first, result: 'Rejection' }, ...ok.slice(1)] }))
  for (const defect of [
    undefined,
    { ...details, qty: 2 },
    { ...details, type: '' },
    { ...details, remarks: '' },
  ]) {
    const rows = [{ ...ok[0], result: 'Rework', defect }, ...ok.slice(1)]
    assert.ok(validate(record, { 1: rows }))
    assert.equal(summary(record, { 1: rows }).total, 0)
  }
})
