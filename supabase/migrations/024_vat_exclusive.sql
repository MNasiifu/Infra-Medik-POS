-- ============================================================
-- INFRA MEDIK POS — Migration 024: VAT excluded (VAT-exclusive pricing)
-- Run after 023
-- ============================================================
--
-- GOAL
--   VAT is no longer charged, derived, or shown at the till.
--   Every price the customer pays today stays EXACTLY the same.
--
-- HOW IT WORKS
--   The codebase already has a complete zero-VAT path, gated on
--   products.is_vat_exempt:
--
--     * complete_sale() (021)  -> if exempt: before_vat = charged price, vat = 0
--     * src/lib/vat.ts         -> computeLineTotal() exempt branch, same maths
--     * efris-submit           -> taxRate "0%", taxRateCode "01", isExempt "1"
--
--   So this migration flips data, not logic. No RPC is redefined, which means
--   nothing in the price-authority or FEFO batch code can regress.
--
--   Pricing shape changes from "gross, VAT carved out" to "net, no VAT":
--
--     before:  price_before_vat 1,000 + vat_amount 180 = selling_price 1,180
--     after:   price_before_vat 1,180 + vat_amount   0 = selling_price 1,180
--                                                        ^ customer pays the same
--
--   trg_product_units_selling_price recomputes
--   selling_price = price_before_vat + vat_amount on every write, so assigning
--   price_before_vat = selling_price and vat_amount = 0 leaves selling_price
--   bit-for-bit identical. Prices cannot drift.
--
-- WHAT IS DELIBERATELY NOT TOUCHED
--   * sale_items / sales — historical VAT already declared to URA stays intact.
--   * vat_rates — the 18% record stays on file, so past sales keep their
--     reference rate and the switch is reversible.
--   * vat_exempt_overrides — defined in 009 but read by no code; inert.
-- ============================================================


-- ────────────────────────────────────────────────────────────
-- STEP 0 (optional) — DRY RUN. Run this SELECT on its own first.
-- It changes nothing and shows exactly what step 2 will rewrite.
-- ────────────────────────────────────────────────────────────
-- select count(*)                                   as units_to_change,
--        sum(vat_amount)                            as vat_being_zeroed,
--        count(*) filter (where selling_price
--                            <> price_before_vat + vat_amount) as inconsistent_rows
-- from   product_units
-- where  vat_amount <> 0 or price_before_vat <> selling_price;


begin;

-- ────────────────────────────────────────────────────────────
-- STEP 1 — Rollback snapshot
-- Kept in its own schema: Supabase exposes only `public` over the API, so the
-- backup is unreachable from the client and needs no RLS policy of its own.
-- ────────────────────────────────────────────────────────────
create schema if not exists vat_migration;

create table if not exists vat_migration.pricing_backup_024 as
select pu.id            as product_unit_id,
       pu.product_id,
       pu.unit_name,
       pu.price_before_vat,
       pu.vat_amount,
       pu.selling_price,
       p.is_vat_exempt,
       now()            as backed_up_at
from   product_units pu
join   products p on p.id = pu.product_id;


-- ────────────────────────────────────────────────────────────
-- STEP 2 — The full shelf price becomes the net price; VAT zeroed.
-- Runs before step 3 on purpose: while is_vat_exempt is still false the
-- product form's own maths is irrelevant, and selling_price is preserved by
-- the trigger either way.
-- ────────────────────────────────────────────────────────────
update product_units
set    price_before_vat = selling_price,   -- RHS reads the pre-update value
       vat_amount       = 0
where  vat_amount <> 0
   or  price_before_vat <> selling_price;


-- ────────────────────────────────────────────────────────────
-- STEP 3 — Every product becomes VAT-exempt.
-- This is the single flag the till, the sale RPC and EFRIS all read.
-- Soft-deleted products are included so a later restore stays consistent.
-- ────────────────────────────────────────────────────────────
update products
set    is_vat_exempt = true
where  is_vat_exempt is distinct from true;


-- ────────────────────────────────────────────────────────────
-- STEP 4 — New products default to VAT-free.
-- NOTE: the React form posts is_vat_exempt explicitly, so this default only
-- covers inserts that omit the column. See the code-change note in the
-- handover — src/lib/zod-schemas/product.schemas.ts still defaults to false.
-- ────────────────────────────────────────────────────────────
alter table products alter column is_vat_exempt set default true;

comment on column products.is_vat_exempt is
  'True for all products since migration 024: VAT is excluded shop-wide and '
  'selling_price is the net price the customer pays. Unsetting this for a '
  'product reintroduces 18% carved out of its price at the till.';

comment on column product_units.price_before_vat is
  'Since migration 024 this equals selling_price — VAT is excluded shop-wide, '
  'so there is no VAT portion to separate out.';

commit;


-- ────────────────────────────────────────────────────────────
-- STEP 5 — Verification. Run AFTER the commit. All four must return 0.
-- ────────────────────────────────────────────────────────────
-- select
--   (select count(*) from products
--     where is_vat_exempt is distinct from true)            as products_still_vatable,
--   (select count(*) from product_units
--     where vat_amount <> 0)                                as units_with_vat,
--   (select count(*) from product_units
--     where price_before_vat <> selling_price)              as units_not_net,
--   (select count(*)
--      from product_units pu
--      join vat_migration.pricing_backup_024 b
--        on b.product_unit_id = pu.id
--     where pu.selling_price <> b.selling_price)            as prices_that_moved;
--
-- The last column is the one that matters: 0 proves no customer-facing price
-- changed. Then ring up one test sale and confirm vat_amount = 0 on it:
--   select sale_number, subtotal_before_vat, vat_amount, total_amount
--   from sales order by created_at desc limit 1;


-- ────────────────────────────────────────────────────────────
-- ROLLBACK — restores prices and the VAT split exactly as they were.
-- ────────────────────────────────────────────────────────────
-- begin;
-- update product_units pu
-- set    price_before_vat = b.price_before_vat,
--        vat_amount       = b.vat_amount
-- from   vat_migration.pricing_backup_024 b
-- where  b.product_unit_id = pu.id;
--
-- update products p
-- set    is_vat_exempt = b.is_vat_exempt
-- from  (select distinct product_id, is_vat_exempt
--          from vat_migration.pricing_backup_024) b
-- where  b.product_id = p.id;
--
-- alter table products alter column is_vat_exempt set default false;
-- commit;
