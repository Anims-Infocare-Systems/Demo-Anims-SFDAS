/*
  ─────────────────────────────────────────────────────────────
  MOCK DATA — stands in for the ANIMS BMS API.
  Every export here marks a call the real app makes:
    COMPANY / EMPLOYEE  → GET /auth/session        (after login)
    SHIFTS / TEAMS      → GET /masters/shifts, /masters/teams
    MACHINES            → GET /machines?module=…
    PLANS               → GET /production-plans?machine=…&date=…
    COMPONENTS          → GET /masters/components?module=…
    SEED_RECORDS        → GET /production-entries
  Replace each with its API call; the screens only read these shapes.
  ─────────────────────────────────────────────────────────────
*/

export type ModuleId = 'cnc' | 'conventional' | 'rod-cutting'

export type ProductionModule = {
  id: ModuleId
  name: string
  short: string
}

export const MODULES: ProductionModule[] = [
  { id: 'cnc', name: 'CNC Production', short: 'CNC' },
  { id: 'conventional', name: 'Conventional Production', short: 'Conventional' },
  { id: 'rod-cutting', name: 'Conventional Rod Cutting', short: 'Rod Cutting' },
]

export const moduleById = (id: ModuleId) => MODULES.find((m) => m.id === id) ?? MODULES[0]

export const COMPANY = 'Kundan Lal and Sons Engineering Pvt. Ltd.'

export type Employee = { id: string; name: string; designation: string }

export const EMPLOYEE: Employee = {
  id: 'EMP-1042',
  name: 'Rajesh Kumar',
  designation: 'Senior Machine Operator',
}

export const TEAMS = ['Team 1', 'Team 2', 'Team 3']

export type Shift = { id: string; name: string; start: string; end: string }

export const SHIFTS: Shift[] = [
  { id: 'A', name: 'Shift A', start: '06:00', end: '14:00' },
  { id: 'B', name: 'Shift B', start: '14:00', end: '22:00' },
  { id: 'C', name: 'Shift C', start: '22:00', end: '06:00' },
]

export const shiftTiming = (id: string) => {
  const s = SHIFTS.find((x) => x.id === id)
  return s ? `${s.start} – ${s.end}` : ''
}

export type MachineStatus = 'available' | 'plan' | 'unavailable'

export type Machine = { id: string; module: ModuleId; status: MachineStatus; note?: string }

export const MACHINES: Machine[] = [
  { id: 'CNC-01', module: 'cnc', status: 'plan' },
  { id: 'CNC-02', module: 'cnc', status: 'available' },
  { id: 'CNC-03', module: 'cnc', status: 'plan' },
  { id: 'CNC-04', module: 'cnc', status: 'unavailable', note: 'Maintenance' },
  { id: 'CNC-05', module: 'cnc', status: 'available' },
  { id: 'CNC-06', module: 'cnc', status: 'plan' },
  { id: 'CNC-07', module: 'cnc', status: 'available' },
  { id: 'CNC-08', module: 'cnc', status: 'unavailable', note: 'Breakdown' },

  { id: 'LTH-01', module: 'conventional', status: 'plan' },
  { id: 'LTH-02', module: 'conventional', status: 'available' },
  { id: 'LTH-03', module: 'conventional', status: 'available' },
  { id: 'DRL-01', module: 'conventional', status: 'plan' },
  { id: 'DRL-02', module: 'conventional', status: 'unavailable', note: 'Maintenance' },
  { id: 'MIL-01', module: 'conventional', status: 'available' },

  { id: 'RC-01', module: 'rod-cutting', status: 'plan' },
  { id: 'RC-02', module: 'rod-cutting', status: 'available' },
  { id: 'RC-03', module: 'rod-cutting', status: 'available' },
  { id: 'RC-04', module: 'rod-cutting', status: 'unavailable', note: 'Blade change' },
]

export type Plan = {
  planNo: string
  componentNo: string
  componentName: string
  operation: string
  planQty: number
}

export const PLANS: Record<string, Plan> = {
  'CNC-01': { planNo: 'PP-2605-0411', componentNo: 'AX-2207', componentName: 'Axle Shaft Ø42', operation: 'OP-10 Turning', planQty: 140 },
  'CNC-03': { planNo: 'PP-2605-0412', componentNo: 'FL-1180', componentName: 'Hub Flange', operation: 'OP-20 Facing & Boring', planQty: 120 },
  'CNC-06': { planNo: 'PP-2605-0415', componentNo: 'BS-0934', componentName: 'Bearing Sleeve', operation: 'OP-10 Turning', planQty: 200 },
  'LTH-01': { planNo: 'PP-2605-0420', componentNo: 'PN-0412', componentName: 'Pivot Pin', operation: 'OP-10 Rough Turning', planQty: 180 },
  'DRL-01': { planNo: 'PP-2605-0423', componentNo: 'FL-1180', componentName: 'Hub Flange', operation: 'OP-30 Drilling', planQty: 120 },
  'RC-01': { planNo: 'PP-2605-0430', componentNo: 'RM-EN8-42', componentName: 'EN8 Rod Ø42 × 165 mm', operation: 'Bar Cutting', planQty: 260 },
}

export type Component = { componentNo: string; componentName: string; operations: string[] }

export const COMPONENTS: Record<ModuleId, Component[]> = {
  cnc: [
    { componentNo: 'AX-2207', componentName: 'Axle Shaft Ø42', operations: ['OP-10 Turning', 'OP-20 Threading'] },
    { componentNo: 'FL-1180', componentName: 'Hub Flange', operations: ['OP-10 Turning', 'OP-20 Facing & Boring'] },
    { componentNo: 'BS-0934', componentName: 'Bearing Sleeve', operations: ['OP-10 Turning', 'OP-20 Grooving'] },
  ],
  conventional: [
    { componentNo: 'PN-0412', componentName: 'Pivot Pin', operations: ['OP-10 Rough Turning', 'OP-20 Chamfering'] },
    { componentNo: 'FL-1180', componentName: 'Hub Flange', operations: ['OP-30 Drilling', 'OP-40 Tapping'] },
  ],
  'rod-cutting': [
    { componentNo: 'RM-EN8-42', componentName: 'EN8 Rod Ø42 × 165 mm', operations: ['Bar Cutting'] },
    { componentNo: 'RM-EN8-32', componentName: 'EN8 Rod Ø32 × 120 mm', operations: ['Bar Cutting'] },
  ],
}

export type InspectionResult = {
  okQty: number
  matRejQty: number
  macRejQty: number
  reworkQty?: number
  reworkDescription?: string
  remarks: string
  inspectedBy: string
  inspectedAt: string
}

export type ProductionRecord = { details?: JobSetup;
  entryNo: string
  module: ModuleId
  date: string
  team: string
  shift: string
  machine: string
  componentNo: string
  componentName: string
  operation: string
  startTime: string
  endTime: string
  qty: number
  remarks: string
  employee: Employee
  status: 'pending' | 'cleared'
  inspection?: InspectionResult
}

const seedRow = (
  n: number,
  module: ModuleId,
  machine: string,
  comp: [string, string, string],
  date: string,
  shift: string,
  qty: number,
  inspection?: [number, number, number, string],
): ProductionRecord => ({
  entryNo: `PE-${date.slice(2, 4)}${date.slice(5, 7)}-${String(n).padStart(4, '0')}`,
  module,
  date,
  team: 'Team 1',
  shift,
  machine,
  componentNo: comp[0],
  componentName: comp[1],
  operation: comp[2],
  startTime: shift === 'A' ? '06:10' : '14:05',
  endTime: shift === 'A' ? '13:40' : '21:35',
  qty,
  remarks: '',
  employee: EMPLOYEE,
  status: inspection ? 'cleared' : 'pending',
  inspection: inspection
    ? {
        okQty: inspection[0],
        matRejQty: inspection[1],
        macRejQty: inspection[2],
        reworkQty: 0,
        reworkDescription: '',
        remarks: inspection[3],
        inspectedBy: 'Priya Nair · QC Inspector',
        inspectedAt: `${date} ${shift === 'A' ? '14:20' : '22:15'}`,
      }
    : undefined,
})

const AXLE: [string, string, string] = ['AX-2207', 'Axle Shaft Ø42', 'OP-10 Turning']
const FLANGE: [string, string, string] = ['FL-1180', 'Hub Flange', 'OP-20 Facing & Boring']
const SLEEVE: [string, string, string] = ['BS-0934', 'Bearing Sleeve', 'OP-10 Turning']
const PIN: [string, string, string] = ['PN-0412', 'Pivot Pin', 'OP-10 Rough Turning']
const DRILL: [string, string, string] = ['FL-1180', 'Hub Flange', 'OP-30 Drilling']
const ROD: [string, string, string] = ['RM-EN8-42', 'EN8 Rod Ø42 × 165 mm', 'Bar Cutting']

export const SEED_RECORDS: ProductionRecord[] = [
  seedRow(147, 'cnc', 'CNC-03', FLANGE, '2026-05-12', 'A', 118),
  seedRow(146, 'rod-cutting', 'RC-01', ROD, '2026-05-12', 'A', 254),
  seedRow(145, 'conventional', 'LTH-01', PIN, '2026-05-11', 'B', 172),
  seedRow(144, 'cnc', 'CNC-01', AXLE, '2026-05-11', 'B', 136),
  seedRow(143, 'conventional', 'DRL-01', DRILL, '2026-05-11', 'A', 110),
  seedRow(142, 'cnc', 'CNC-06', SLEEVE, '2026-05-11', 'A', 194),
  seedRow(141, 'rod-cutting', 'RC-02', ROD, '2026-05-10', 'B', 240),
  seedRow(140, 'cnc', 'CNC-02', AXLE, '2026-05-10', 'B', 128),
  seedRow(139, 'cnc', 'CNC-03', FLANGE, '2026-05-10', 'A', 116, [112, 1, 3, 'Bore oversize on 3 pcs; 1 pc casting blow hole.']),
  seedRow(138, 'conventional', 'LTH-02', PIN, '2026-05-10', 'A', 168, [168, 0, 0, '']),
  seedRow(137, 'rod-cutting', 'RC-01', ROD, '2026-05-09', 'B', 262, [258, 4, 0, 'Bar end cracks on 4 pcs.']),
  seedRow(136, 'cnc', 'CNC-06', SLEEVE, '2026-05-09', 'B', 190, [186, 0, 4, 'OD undersize after tool wear.']),
  seedRow(135, 'cnc', 'CNC-01', AXLE, '2026-05-09', 'A', 132, [131, 0, 1, 'Thread damage on 1 pc.']),
  seedRow(134, 'conventional', 'DRL-01', DRILL, '2026-05-09', 'A', 118, [118, 0, 0, '']),
  seedRow(133, 'cnc', 'CNC-05', FLANGE, '2026-05-08', 'B', 104, [101, 2, 1, 'Material inclusions on 2 pcs.']),
]

export type JobSetup = {
  componentNo: string; planQty: string; planUom?: string; routeCard: string; routeQty: string; program: string
  runningFrom: string; runningTo: string; settingFrom: string; settingTo: string
  batch: string; workOrder: string; drawingRev: string; customer: string; remarks?: string
}

export type SetupValues = { details?: JobSetup; date: string; team: string; shift: string; machine: string }

export const ROUTE_CARDS = [
  { id: 'R25260132547415', qty: '30000000' },
  { id: 'R25260132547416', qty: '15000000' },
  { id: 'R25260132547417', qty: '8500000' },
] as const

export const PROGRAMS = [
  { id: 'CNC-OP10-0045121212254', process: 'CNC Precision Turning and Threading' },
  { id: 'CNC-OP20-0045121212255', process: 'OP-20 Facing & Boring' },
  { id: 'PRG-1020-A', process: 'Bar Cutting & Deburring' },
] as const

export const processForProgram = (id?: string) => PROGRAMS.find((p) => p.id === id)?.process ?? ''

/** Default setup used when a screen is opened directly, out of the flow. */
export const DEMO_SETUP = {
  module: 'cnc' as ModuleId,
  date: '2026-05-12',
  team: 'Team 1',
  shift: 'A',
  machine: 'CNC-03',
}
