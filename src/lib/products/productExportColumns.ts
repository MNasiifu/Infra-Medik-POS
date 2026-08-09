/**
 * productExportColumns
 *
 * Declarative registry of every field a product can be exported with. The
 * picker dialog, the Excel writer and the PDF writer all read from this one
 * list, so adding a column is a single-line change in this file.
 *
 * `value()` returns the raw cell value: numbers stay numbers so Excel can apply
 * a numeric format and users can sum them; the PDF writer formats by `type`.
 */
import type { ProductWithDetails } from '@/services/productService'
import type { ProductUnit, UserRole } from '@/types/database.types'
import { dosageLabel } from '@/constants/dosageForms'
import { formatDate } from '@/lib/formatters'

export type ProductExportCellType = 'text' | 'currency' | 'number'

export const PRODUCT_EXPORT_GROUPS = [
  'Identification',
  'Classification',
  'Pricing',
  'Compliance & status',
] as const

export type ProductExportGroup = (typeof PRODUCT_EXPORT_GROUPS)[number]

interface ProductExportColumnDef {
  id: string
  /** Header text in both Excel and PDF. */
  label: string
  group: ProductExportGroup
  /** Excel column width in characters. */
  width: number
  type: ProductExportCellType
  /** Roles permitted to export this column. Omitted = every role. */
  roles?: readonly UserRole[]
  /** Ticked when the picker opens with no saved preference. */
  defaultOn: boolean
  value: (product: ProductWithDetails) => string | number
}

const EM_DASH = '—'

/** The unit a product is normally sold in — falls back to the first unit. */
function defaultUnit(product: ProductWithDetails): ProductUnit | undefined {
  const units = product.product_units ?? []
  return units.find((u) => u.is_default) ?? units[0]
}

/** Reads a numeric field off the default unit, or 0 when the product has none. */
function unitAmount(
  product: ProductWithDetails,
  field: 'selling_price' | 'cost_price' | 'price_before_vat' | 'vat_amount' | 'conversion_factor',
): number {
  return defaultUnit(product)?.[field] ?? 0
}

const MANAGEMENT_ONLY: readonly UserRole[] = ['admin', 'manager']

export const PRODUCT_EXPORT_COLUMNS = [
  // ─── Identification ────────────────────────────────────────────
  {
    id: 'name', label: 'Product name', group: 'Identification', width: 30, type: 'text', defaultOn: true,
    value: (p) => p.name,
  },
  {
    id: 'generic_name', label: 'Generic name', group: 'Identification', width: 26, type: 'text', defaultOn: true,
    value: (p) => p.generic_name ?? EM_DASH,
  },
  {
    id: 'description', label: 'Description', group: 'Identification', width: 44, type: 'text', defaultOn: false,
    value: (p) => p.description ?? EM_DASH,
  },
  {
    id: 'strength', label: 'Capacity / strength', group: 'Identification', width: 16, type: 'text', defaultOn: true,
    value: (p) => p.strength ?? EM_DASH,
  },
  {
    id: 'barcodes', label: 'Barcode(s)', group: 'Identification', width: 24, type: 'text', defaultOn: false,
    value: (p) => p.product_barcodes?.map((b) => b.barcode).join(', ') || EM_DASH,
  },

  // ─── Classification ────────────────────────────────────────────
  {
    id: 'category', label: 'Category', group: 'Classification', width: 20, type: 'text', defaultOn: true,
    value: (p) => p.categories?.name ?? EM_DASH,
  },
  {
    id: 'manufacturer', label: 'Manufacturer', group: 'Classification', width: 24, type: 'text', defaultOn: true,
    value: (p) => p.manufacturers?.name ?? EM_DASH,
  },
  {
    id: 'supplier', label: 'Supplier', group: 'Classification', width: 24, type: 'text', defaultOn: true,
    value: (p) => p.suppliers?.name ?? EM_DASH,
  },
  {
    id: 'country', label: 'Country of origin', group: 'Classification', width: 18, type: 'text', defaultOn: false,
    value: (p) => p.countries?.name ?? EM_DASH,
  },
  {
    id: 'dosage_form', label: 'Dosage form', group: 'Classification', width: 18, type: 'text', defaultOn: true,
    value: (p) => dosageLabel(p.dosage_form),
  },

  // ─── Pricing ───────────────────────────────────────────────────
  {
    id: 'unit', label: 'Default unit', group: 'Pricing', width: 14, type: 'text', defaultOn: false,
    value: (p) => defaultUnit(p)?.unit_name ?? EM_DASH,
  },
  {
    id: 'pack_size', label: 'Units per pack', group: 'Pricing', width: 14, type: 'number', defaultOn: false,
    value: (p) => unitAmount(p, 'conversion_factor'),
  },
  {
    id: 'price_before_vat', label: 'Price before VAT', group: 'Pricing', width: 18, type: 'currency', defaultOn: false,
    value: (p) => unitAmount(p, 'price_before_vat'),
  },
  {
    id: 'vat_amount', label: 'VAT amount', group: 'Pricing', width: 16, type: 'currency', defaultOn: false,
    value: (p) => unitAmount(p, 'vat_amount'),
  },
  {
    id: 'selling_price', label: 'Selling price', group: 'Pricing', width: 18, type: 'currency', defaultOn: true,
    value: (p) => unitAmount(p, 'selling_price'),
  },
  {
    id: 'cost_price', label: 'Cost price', group: 'Pricing', width: 18, type: 'currency',
    roles: MANAGEMENT_ONLY, defaultOn: false,
    value: (p) => unitAmount(p, 'cost_price'),
  },
  {
    id: 'margin', label: 'Margin', group: 'Pricing', width: 16, type: 'currency',
    roles: MANAGEMENT_ONLY, defaultOn: false,
    value: (p) => unitAmount(p, 'selling_price') - unitAmount(p, 'cost_price'),
  },
  {
    id: 'margin_pct', label: 'Margin %', group: 'Pricing', width: 12, type: 'number',
    roles: MANAGEMENT_ONLY, defaultOn: false,
    value: (p) => {
      const selling = unitAmount(p, 'selling_price')
      if (selling <= 0) return 0
      return Math.round(((selling - unitAmount(p, 'cost_price')) / selling) * 1000) / 10
    },
  },

  // ─── Compliance & status ───────────────────────────────────────
  {
    id: 'vat_status', label: 'VAT status', group: 'Compliance & status', width: 16, type: 'text', defaultOn: true,
    value: (p) => (p.is_vat_exempt ? 'Exempt' : 'Standard rated'),
  },
  {
    id: 'status', label: 'Status', group: 'Compliance & status', width: 12, type: 'text', defaultOn: true,
    value: (p) => (p.is_active ? 'Active' : 'Inactive'),
  },
  {
    id: 'created_at', label: 'Date added', group: 'Compliance & status', width: 16, type: 'text', defaultOn: false,
    value: (p) => formatDate(p.created_at),
  },
  {
    id: 'updated_at', label: 'Last updated', group: 'Compliance & status', width: 16, type: 'text', defaultOn: false,
    value: (p) => formatDate(p.updated_at),
  },
] as const satisfies readonly ProductExportColumnDef[]

export type ProductExportColumn = (typeof PRODUCT_EXPORT_COLUMNS)[number]
export type ProductExportColumnId = ProductExportColumn['id']

const COLUMNS_BY_ID = new Map<string, ProductExportColumn>(
  PRODUCT_EXPORT_COLUMNS.map((c) => [c.id, c]),
)

/** Columns the given role is allowed to export, in registry order. */
export function columnsForRole(role: UserRole | null): ProductExportColumn[] {
  return PRODUCT_EXPORT_COLUMNS.filter(
    (c) => !('roles' in c) || (role !== null && c.roles.includes(role)),
  )
}

/** Column ids ticked by default for the given role. */
export function defaultColumnIdsForRole(role: UserRole | null): ProductExportColumnId[] {
  return columnsForRole(role).filter((c) => c.defaultOn).map((c) => c.id)
}

/**
 * Resolves saved ids back to column definitions, dropping any the role may not
 * export and any that no longer exist. Registry order always wins over the
 * order ids were saved in, so exports stay visually consistent.
 */
export function resolveColumns(
  ids: readonly string[],
  role: UserRole | null,
): ProductExportColumn[] {
  const wanted = new Set(ids)
  return columnsForRole(role).filter((c) => wanted.has(c.id))
}

export function getColumn(id: string): ProductExportColumn | undefined {
  return COLUMNS_BY_ID.get(id)
}
