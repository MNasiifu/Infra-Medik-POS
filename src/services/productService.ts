import { supabase } from '@/lib/supabase'
import type {
  Product, ProductUnit, ProductBarcode,
  Category, Manufacturer, Country, Supplier,
} from '@/types/database.types'

// Our Database type uses named TypeScript interfaces for Row/Insert/Update which don't
// satisfy Supabase's internal Record<string,unknown> constraint at the type level.
// All service methods still have explicit typed return types — runtime is fully correct.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as any

// ─── Join type used throughout the product module ─────────────
export interface ProductWithDetails extends Product {
  categories:      Pick<Category,     'id' | 'name'> | null
  manufacturers:   Pick<Manufacturer, 'id' | 'name'> | null
  countries:       Pick<Country,      'id' | 'name' | 'code'> | null
  suppliers:       Pick<Supplier,     'id' | 'name'> | null
  product_units:   ProductUnit[]
  product_barcodes: Pick<ProductBarcode, 'id' | 'barcode' | 'is_generated'>[]
}

const PRODUCT_SELECT = `
  *,
  categories(id, name),
  manufacturers(id, name),
  countries(id, name, code),
  suppliers(id, name),
  product_units(*),
  product_barcodes(id, barcode, is_generated)
` as const

/**
 * Catalogue filters. The array facets are OR-ed internally and AND-ed with each
 * other — e.g. `{ categoryIds: [a, b], dosageForms: ['tablet'] }` means
 * "(category a or b) and a tablet". An empty or omitted array means "no filter".
 */
export interface ProductFilters {
  search?:         string
  categoryIds?:    string[]
  manufacturerIds?: string[]
  supplierIds?:    string[]
  dosageForms?:    string[]
  isVatExempt?:    boolean
  /** Omitted means "no status filter" — inactive products are included. */
  showInactive?:   boolean
}

/** Drops empty arrays so the RPC treats the facet as unfiltered. */
function facet(ids: string[] | undefined): string[] | null {
  return ids && ids.length > 0 ? ids : null
}

// ─── Product CRUD ─────────────────────────────────────────────
export const productService = {

  /**
   * Searches and filters the catalogue in Postgres via `search_products_catalog`
   * (migration 020). The RPC returns the same nested shape `PRODUCT_SELECT`
   * produced, so callers are unaffected by where the filtering happens.
   */
  async getAll(filters: ProductFilters = {}): Promise<ProductWithDetails[]> {
    const { data, error } = await db.rpc('search_products_catalog', {
      p_filters: {
        search:           filters.search?.trim() || null,
        category_ids:     facet(filters.categoryIds),
        manufacturer_ids: facet(filters.manufacturerIds),
        supplier_ids:     facet(filters.supplierIds),
        dosage_forms:     facet(filters.dosageForms),
        is_vat_exempt:    filters.isVatExempt ?? null,
        // Defaulting to true keeps the historical contract for callers that pass
        // no filters at all (purchase orders, stock receiving, adjustments):
        // omitting the flag has always meant "don't filter on status".
        show_inactive:    filters.showInactive ?? true,
      },
    })
    if (error) throw error

    return (data ?? []) as ProductWithDetails[]
  },

  async getById(id: string): Promise<ProductWithDetails> {
    const { data, error } = await db
      .from('products')
      .select(PRODUCT_SELECT)
      .eq('id', id)
      .single()
    if (error) throw error
    return data as ProductWithDetails
  },

  async create(
    product:  Omit<Product,     'id' | 'created_at' | 'updated_at' | 'deleted_at'>,
    units:    Omit<ProductUnit, 'id' | 'selling_price' | 'created_at' | 'updated_at' | 'product_id'>[],
    barcodes: { barcode: string; is_generated: boolean }[]
  ): Promise<ProductWithDetails> {
    // 1. Insert product
    const { data: prod, error: prodErr } = await db
      .from('products')
      .insert(product)
      .select()
      .single()
    if (prodErr) throw prodErr

    // 2. Insert units
    if (units.length > 0) {
      const { error: unitsErr } = await db
        .from('product_units')
        .insert(units.map((u) => ({ ...u, product_id: prod.id })))
      if (unitsErr) {
        await db.from('products').update({ deleted_at: new Date().toISOString() }).eq('id', prod.id)
        throw unitsErr
      }
    }

    // 3. Insert barcodes
    if (barcodes.length > 0) {
      await db
        .from('product_barcodes')
        .insert(barcodes.map((b) => ({ ...b, product_id: prod.id })))
    }

    return productService.getById(prod.id)
  },

  async update(id: string, data: Partial<Omit<Product, 'id' | 'created_at'>>): Promise<ProductWithDetails> {
    const { error } = await db
      .from('products')
      .update({ ...data, updated_at: new Date().toISOString() })
      .eq('id', id)
    if (error) throw error
    return productService.getById(id)
  },

  async softDelete(id: string): Promise<void> {
    const { error } = await db
      .from('products')
      .update({ deleted_at: new Date().toISOString(), is_active: false })
      .eq('id', id)
    if (error) throw error
  },

  async toggleActive(id: string, isActive: boolean): Promise<void> {
    const { error } = await db
      .from('products')
      .update({ is_active: isActive })
      .eq('id', id)
    if (error) throw error
  },

  // ─── Product Units ─────────────────────────────────────────
  async addUnit(productId: string, unit: Omit<ProductUnit, 'id' | 'selling_price' | 'created_at' | 'updated_at' | 'product_id'>): Promise<ProductUnit> {
    const { data, error } = await db
      .from('product_units')
      .insert({ ...unit, product_id: productId })
      .select()
      .single()
    if (error) throw error
    return data
  },

  async updateUnit(unitId: string, data: Partial<Omit<ProductUnit, 'id' | 'product_id'>>): Promise<ProductUnit> {
    const { data: updated, error } = await db
      .from('product_units')
      .update({ ...data, updated_at: new Date().toISOString() })
      .eq('id', unitId)
      .select()
      .single()
    if (error) throw error
    return updated
  },

  async deleteUnit(unitId: string): Promise<void> {
    const { error } = await db.from('product_units').delete().eq('id', unitId)
    if (error) throw error
  },

  async setDefaultUnit(productId: string, unitId: string): Promise<void> {
    // Remove default from all units first, then set new default
    await db
      .from('product_units')
      .update({ is_default: false })
      .eq('product_id', productId)

    const { error } = await db
      .from('product_units')
      .update({ is_default: true })
      .eq('id', unitId)
    if (error) throw error
  },

  // ─── Barcodes ─────────────────────────────────────────────
  async addBarcode(productId: string, barcode: string, isGenerated: boolean): Promise<ProductBarcode> {
    const { data, error } = await db
      .from('product_barcodes')
      .insert({ product_id: productId, barcode, is_generated: isGenerated })
      .select()
      .single()
    if (error) throw error
    return data
  },

  async deleteBarcode(barcodeId: string): Promise<void> {
    const { error } = await db.from('product_barcodes').delete().eq('id', barcodeId)
    if (error) throw error
  },

  // ─── Reference data ────────────────────────────────────────
  async getCategories(): Promise<Category[]> {
    const { data, error } = await db
      .from('categories')
      .select('*')
      .eq('is_active', true)
      .order('name')
    if (error) throw error
    return data
  },

  async createCategory(name: string, description?: string): Promise<Category> {
    const { data, error } = await db
      .from('categories')
      .insert({ name, description: description ?? null })
      .select()
      .single()
    if (error) throw error
    return data
  },

  async getManufacturers(): Promise<(Manufacturer & { countries: Pick<Country, 'id' | 'name'> | null })[]> {
    const { data, error } = await db
      .from('manufacturers')
      .select('*, countries(id, name)')
      .eq('is_active', true)
      .order('name')
    if (error) throw error
    return data as (Manufacturer & { countries: Pick<Country, 'id' | 'name'> | null })[]
  },

  async createManufacturer(name: string, countryId?: string): Promise<Manufacturer> {
    const { data, error } = await db
      .from('manufacturers')
      .insert({ name, country_id: countryId ?? null })
      .select()
      .single()
    if (error) throw error
    return data
  },

  async getCountries(): Promise<Country[]> {
    const { data, error } = await db
      .from('countries')
      .select('*')
      .eq('is_active', true)
      .order('name')
    if (error) throw error
    return data
  },

  async getSuppliers(): Promise<Supplier[]> {
    const { data, error } = await db
      .from('suppliers')
      .select('*')
      .eq('is_active', true)
      .order('name')
    if (error) throw error
    return data
  },

  async getCurrentVatRate(): Promise<number> {
    const { data, error } = await db.rpc('get_current_vat_rate')
    if (error) throw error
    return (data as number) ?? 18
  },
}
