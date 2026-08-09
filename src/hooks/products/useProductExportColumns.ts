/**
 * useProductExportColumns
 *
 * Column-picker state for the product export dialog: which columns the current
 * role may export, which are ticked, and persistence of that choice so repeat
 * exports don't have to be reconfigured every time.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuthStore } from '@/store/authStore'
import { STORAGE_KEYS } from '@/constants/localStorage'
import {
  PRODUCT_EXPORT_GROUPS,
  columnsForRole,
  defaultColumnIdsForRole,
  resolveColumns,
  type ProductExportColumn,
  type ProductExportGroup,
} from '@/lib/products/productExportColumns'
import type { UserRole } from '@/types/database.types'

/** Reads the saved selection, ignoring anything corrupt or no longer valid. */
function loadSavedIds(role: UserRole | null): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PRODUCT_EXPORT_COLUMNS)
    if (!raw) return defaultColumnIdsForRole(role)

    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return defaultColumnIdsForRole(role)

    const valid = parsed.filter((id): id is string => typeof id === 'string')
    // An empty saved list would produce an empty export — fall back to defaults.
    return valid.length > 0 ? valid : defaultColumnIdsForRole(role)
  } catch {
    return defaultColumnIdsForRole(role)
  }
}

export interface ProductExportColumnGroup {
  label:   ProductExportGroup
  columns: ProductExportColumn[]
}

export interface UseProductExportColumnsResult {
  /** Available columns bucketed by group, for rendering the picker. */
  groups: ProductExportColumnGroup[]
  selectedIds: string[]
  /** Ticked columns resolved to definitions, in registry order. */
  selectedColumns: ProductExportColumn[]
  isSelected: (id: string) => boolean
  toggle: (id: string) => void
  toggleGroup: (group: ProductExportGroup, checked: boolean) => void
  selectAll: () => void
  clearAll: () => void
  restoreDefaults: () => void
  hasSelection: boolean
}

export function useProductExportColumns(): UseProductExportColumnsResult {
  const role = useAuthStore((s) => s.profile?.role ?? null)

  const available = useMemo(() => columnsForRole(role), [role])
  const [selectedIds, setSelectedIds] = useState<string[]>(() => loadSavedIds(role))

  // Persist every change so the next export opens with the same layout.
  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEYS.PRODUCT_EXPORT_COLUMNS,
        JSON.stringify(selectedIds),
      )
    } catch {
      // Storage full or blocked (private mode) — the picker still works.
    }
  }, [selectedIds])

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds])

  const isSelected = useCallback((id: string) => selectedSet.has(id), [selectedSet])

  const toggle = useCallback(
    (id: string) =>
      setSelectedIds((prev) =>
        prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
      ),
    [],
  )

  const toggleGroup = useCallback(
    (group: ProductExportColumnGroup['label'], checked: boolean) =>
      setSelectedIds((prev) => {
        const ids = available.filter((c) => c.group === group).map((c) => c.id as string)
        const without = prev.filter((id) => !ids.includes(id))
        return checked ? [...without, ...ids] : without
      }),
    [available],
  )

  const selectAll = useCallback(
    () => setSelectedIds(available.map((c) => c.id)),
    [available],
  )

  const clearAll = useCallback(() => setSelectedIds([]), [])

  const restoreDefaults = useCallback(
    () => setSelectedIds(defaultColumnIdsForRole(role)),
    [role],
  )

  const groups = useMemo(
    () =>
      PRODUCT_EXPORT_GROUPS.map((label) => ({
        label,
        columns: available.filter((c) => c.group === label),
      })).filter((g) => g.columns.length > 0),
    [available],
  )

  // Resolved against the role on every read, so a saved id the current user is
  // not allowed to export can never make it into a file.
  const selectedColumns = useMemo(
    () => resolveColumns(selectedIds, role),
    [selectedIds, role],
  )

  return {
    groups,
    selectedIds,
    selectedColumns,
    isSelected,
    toggle,
    toggleGroup,
    selectAll,
    clearAll,
    restoreDefaults,
    hasSelection: selectedColumns.length > 0,
  }
}
