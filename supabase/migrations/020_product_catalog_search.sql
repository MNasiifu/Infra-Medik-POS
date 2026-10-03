-- ============================================================
-- INFRA MEDIK POS — Migration 020: Product catalogue search RPC
--
-- Replaces the client-side catalogue filter in productService.getAll.
-- Previously every product row (with all joins) was fetched and then
-- filtered in JavaScript; this moves search and faceted filtering into
-- Postgres and returns the same nested shape the frontend already
-- consumes, so no consuming component has to change.
--
-- Multi-select: category / manufacturer / supplier / dosage form each
-- accept an array. Values inside a facet are OR'd, facets are AND'd —
-- e.g. (Cipla OR Kampala Pharma) AND (tablet OR capsule).
--
-- Run this manually in Supabase SQL Editor.
-- ============================================================

-- ─── Supporting indexes ──────────────────────────────────────
-- 004 already provides gin_trgm on products.name / generic_name and
-- btree on category_id / manufacturer_id. These fill the gaps the new
-- filters open up.

create index if not exists idx_products_supplier
  on products(supplier_id);

create index if not exists idx_products_dosage_form
  on products(dosage_form);

-- The existing btree on product_barcodes.barcode cannot serve the
-- '%needle%' search below; trigram can.
create index if not exists idx_barcodes_barcode_trgm
  on product_barcodes using gin (barcode gin_trgm_ops);

-- ─── Helper: read a JSON array of strings out of a filter object ──
-- Returns NULL for a missing key, a non-array value, or an empty array, so
-- callers can treat "no filter" uniformly. Keeping the type check inside the
-- set-returning call avoids relying on CASE to guard against a bad payload.

create or replace function jsonb_string_array(p_source jsonb, p_key text)
returns text[]
language sql
immutable
set search_path = public
as $$
  select nullif(
    array(
      select jsonb_array_elements_text(
        case
          when jsonb_typeof(p_source -> p_key) = 'array' then p_source -> p_key
          else '[]'::jsonb
        end
      )
    ),
    '{}'::text[]
  );
$$;

comment on function jsonb_string_array(jsonb, text) is
  'Extracts a text[] from a JSONB object key. NULL when absent, not an array, '
  'or empty — i.e. "no filter applied".';

-- ─── search_products_catalog ─────────────────────────────────
-- SECURITY INVOKER (the default, stated explicitly) so the existing
-- "authenticated read" RLS policies on products and every joined table
-- still apply. This function must never widen what a caller can see.
--
-- p_filters keys — all optional, absent/null/[] means "no filter":
--   search           text     name, generic name or barcode (case-insensitive, contains)
--   category_ids     uuid[]
--   manufacturer_ids uuid[]
--   supplier_ids     uuid[]
--   dosage_forms     text[]
--   is_vat_exempt    boolean
--   show_inactive    boolean  absent = include inactive (legacy default)

create or replace function search_products_catalog(
  p_filters jsonb default '{}'::jsonb
)
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
with f as (
  select
    -- Pre-built ILIKE pattern. LIKE metacharacters in the user's term are
    -- escaped so searching for "50%" matches the literal text rather than
    -- turning into a wildcard.
    (
      select '%' || replace(replace(replace(s, '\', '\\'), '%', '\%'), '_', '\_') || '%'
      from (select nullif(btrim(coalesce(p_filters->>'search', '')), '') as s) t
      where t.s is not null
    ) as search_pattern,

    -- NULL here means "facet not applied"; an empty array from the client is
    -- normalised to NULL by the helper so it never means "match nothing".
    jsonb_string_array(p_filters, 'category_ids')::uuid[]     as category_ids,
    jsonb_string_array(p_filters, 'manufacturer_ids')::uuid[] as manufacturer_ids,
    jsonb_string_array(p_filters, 'supplier_ids')::uuid[]     as supplier_ids,
    jsonb_string_array(p_filters, 'dosage_forms')             as dosage_forms,

    case when jsonb_typeof(p_filters->'is_vat_exempt') = 'boolean'
         then (p_filters->>'is_vat_exempt')::boolean
    end as is_vat_exempt,

    coalesce((p_filters->>'show_inactive')::boolean, true) as show_inactive
),
matched as (
  select p.*
  from products p
  cross join f
  where p.deleted_at is null
    and (f.show_inactive or p.is_active)
    and (f.category_ids     is null or p.category_id      = any (f.category_ids))
    and (f.manufacturer_ids is null or p.manufacturer_id  = any (f.manufacturer_ids))
    and (f.supplier_ids     is null or p.supplier_id      = any (f.supplier_ids))
    and (f.dosage_forms     is null or p.dosage_form::text = any (f.dosage_forms))
    and (f.is_vat_exempt    is null or p.is_vat_exempt    = f.is_vat_exempt)
    and (
      f.search_pattern is null
      or p.name         ilike f.search_pattern
      or p.generic_name ilike f.search_pattern
      or exists (
        select 1
        from product_barcodes pb
        where pb.product_id = p.id
          and pb.barcode ilike f.search_pattern
      )
    )
)
-- to_jsonb(m) yields every products column; the build_object below adds the
-- embedded relations under exactly the keys PostgREST used, so the frontend
-- ProductWithDetails type is unchanged.
select coalesce(
  jsonb_agg(
    to_jsonb(m) || jsonb_build_object(
      'categories', (
        select jsonb_build_object('id', c.id, 'name', c.name)
        from categories c where c.id = m.category_id
      ),
      'manufacturers', (
        select jsonb_build_object('id', mf.id, 'name', mf.name)
        from manufacturers mf where mf.id = m.manufacturer_id
      ),
      'countries', (
        select jsonb_build_object('id', co.id, 'name', co.name, 'code', co.code)
        from countries co where co.id = m.country_id
      ),
      'suppliers', (
        select jsonb_build_object('id', s.id, 'name', s.name)
        from suppliers s where s.id = m.supplier_id
      ),
      'product_units', coalesce((
        select jsonb_agg(to_jsonb(pu) order by pu.is_default desc, pu.unit_name)
        from product_units pu where pu.product_id = m.id
      ), '[]'::jsonb),
      'product_barcodes', coalesce((
        select jsonb_agg(
                 jsonb_build_object(
                   'id', pb.id,
                   'barcode', pb.barcode,
                   'is_generated', pb.is_generated
                 ) order by pb.created_at
               )
        from product_barcodes pb where pb.product_id = m.id
      ), '[]'::jsonb)
    )
    order by m.name
  ),
  '[]'::jsonb
)
from matched m;
$$;

comment on function search_products_catalog(jsonb) is
  'Faceted product catalogue search. Returns a JSONB array of products with '
  'embedded category/manufacturer/country/supplier/units/barcodes, matching '
  'the shape productService.getAll returns. Values within a facet are OR-ed, '
  'facets are AND-ed.';

-- Execute is granted to PUBLIC by default; restrict it to signed-in users.
-- RLS still governs which rows come back.
revoke execute on function search_products_catalog(jsonb) from public;
grant  execute on function search_products_catalog(jsonb) to authenticated;
