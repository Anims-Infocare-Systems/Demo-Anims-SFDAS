import {
  SEED_RECORDS,
  employeeById,
  type Employee,
  type ModuleId,
  type ProductionRecord,
  type SetupValues,
} from '../data/mock'
import type { ClearedEntry } from '../../production-setup'

const STORAGE_KEY = 'anims-bms.pwa.state.v1'
const RESET_EVENT = 'anims-bms:reset-data'

export type ActiveSessionMap = Record<
  string,
  { setup: SetupValues; module: ModuleId; recorded: ClearedEntry[] }
>

export type PersistedPwaState = {
  records: ProductionRecord[]
  activeSessions: ActiveSessionMap
  currentEmployeeId: string | null
  sessionDate?: string
  module?: ModuleId
}

function defaultState(): PersistedPwaState {
  return {
    records: SEED_RECORDS,
    activeSessions: {},
    currentEmployeeId: null,
  }
}

export function loadPersistedState(): PersistedPwaState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return defaultState()
    const parsed = JSON.parse(raw) as Partial<PersistedPwaState>
    const records = Array.isArray(parsed.records) && parsed.records.length > 0
      ? parsed.records
      : SEED_RECORDS
    const activeSessions =
      parsed.activeSessions && typeof parsed.activeSessions === 'object' && !Array.isArray(parsed.activeSessions)
        ? parsed.activeSessions
        : {}
    const currentEmployeeId =
      typeof parsed.currentEmployeeId === 'string' && employeeById(parsed.currentEmployeeId)
        ? parsed.currentEmployeeId
        : null

    return {
      records,
      activeSessions,
      currentEmployeeId,
      sessionDate: typeof parsed.sessionDate === 'string' ? parsed.sessionDate : undefined,
      module:
        parsed.module === 'cnc' || parsed.module === 'conventional' || parsed.module === 'rod-cutting'
          ? parsed.module
          : undefined,
    }
  } catch {
    return defaultState()
  }
}

export function savePersistedState(state: PersistedPwaState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Ignore storage quota or private-mode errors gracefully
  }
}

export function resetPersistedState(): void {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Ignore storage errors
  }
  window.dispatchEvent(new CustomEvent(RESET_EVENT))
}

export function subscribeResetData(handler: () => void): () => void {
  window.addEventListener(RESET_EVENT, handler)
  return () => window.removeEventListener(RESET_EVENT, handler)
}

export function resolveSignedInEmployee(id: string | null): Employee | null {
  return id ? employeeById(id) ?? null : null
}
