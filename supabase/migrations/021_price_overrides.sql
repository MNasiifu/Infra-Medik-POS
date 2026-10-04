-- ============================================================
-- INFRA MEDIK POS — Migration 021: Till price overrides
-- Run after 020
-- ============================================================
--
-- Lets an admin or manager sell a product below its catalogue price at the
-- till. The catalogue itself (product_units.selling_price) is never touched —
-- the adjustment lives entirely on the sale line, so it shows on the receipt
-- and in the sales reports while the product keeps its list price.
--
-- This migration also closes a standing hole: complete_sale previously wrote
-- whatever unit prices the client sent, with no comparison against the
-- catalogue and no role check. Any signed-in teller could post arbitrary
-- prices. From here the RPC is the price authority:
--
--   * the charged price is validated against product_units.selling_price
--   * anything other than the catalogue price requires admin/manager
--   * overrides may only go DOWN, never above the catalogue price
--   * a reason code is mandatory on every override
--   * VAT is re-derived server-side from the charged price — the client's
--     own VAT split is ignored rather than trusted
--
-- ════════════════════════════════════════════════════════════
-- 1. Reason codes
-- ════════════════════════════════════════════════════════════

do $$
begin
  if not exists (select 1 from pg_type where typname = 'price_override_reason') then
    create type price_override_reason as enum (
      'near_expiry',
      'damaged_packaging',
      'price_match',
      'bulk_purchase',
      'staff_goodwill',
      'manager_discretion',
      'director_discretion'
    );
  end if;
end $$;

-- New audit action. Safe inside a transaction on PG 12+ as long as the value
-- is not read in the same transaction; the function bodies below only
-- reference it at run time.
alter type audit_action add value if not exists 'price_override';

-- ════════════════════════════════════════════════════════════
-- 2. Sale-line columns
-- ════════════════════════════════════════════════════════════
-- catalog_unit_price_inclusive is the list price as it stood when the sale was
-- rung up. Snapshotting it means a later catalogue price change cannot rewrite
-- history, and reports can show the variance without joining product_units.

alter table sale_items
  add column if not exists catalog_unit_price_inclusive numeric(12,2),
  add column if not exists is_price_overridden           boolean not null default false,
  add column if not exists price_override_reason         price_override_reason,
  add column if not exists price_override_note           text,
  add column if not exists price_overridden_by           uuid references profiles(id) on delete set null;

-- Historical rows were all sold at catalogue price by definition.
update sale_items
set catalog_unit_price_inclusive = unit_price_inclusive
where catalog_unit_price_inclusive is null;

-- An override is only meaningful with its full provenance attached.
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'chk_sale_item_override_complete'
  ) then
    alter table sale_items
      add constraint chk_sale_item_override_complete check (
        not is_price_overridden
        or (
          price_override_reason        is not null
          and price_overridden_by      is not null
          and catalog_unit_price_inclusive is not null
        )
      );
  end if;
end $$;

-- Pre-computed discount so every report sums the same expression.
alter table sale_items
  add column if not exists price_override_discount numeric(14,2)
  generated always as (
    case
      when is_price_overridden
        then round(
          (coalesce(catalog_unit_price_inclusive, unit_price_inclusive) - unit_price_inclusive)
          * quantity,
          2
        )
      else 0
    end
  ) stored;

create index if not exists idx_sale_items_overridden
  on sale_items(sale_id) where is_price_overridden;

create index if not exists idx_sale_items_override_reason
  on sale_items(price_override_reason) where is_price_overridden;

comment on column sale_items.catalog_unit_price_inclusive is
  'product_units.selling_price as it stood when the sale was rung up. Equal to '
  'unit_price_inclusive unless the price was overridden at the till.';
comment on column sale_items.price_overridden_by is
  'The admin/manager whose session authorised the override. Distinct from '
  'sales.teller_id, which is whoever rang the sale up.';

-- ════════════════════════════════════════════════════════════
-- 3. complete_sale — now the price authority
-- ════════════════════════════════════════════════════════════
-- Input JSON shape (items[] gains three optional override keys):
-- {
--   "branch_id": "uuid",
--   "customer_id": "uuid|null",
--   "sale_type": "walk_in|delivery|account",
--   "delivery_order_id": "uuid|null",
--   "items": [
--     {
--       "product_id": "uuid",
--       "product_unit_id": "uuid",
--       "quantity": 2,
--       "unit_price_inclusive": 1500.00,          -- charged price; omit for catalogue
--       "price_override_reason": "near_expiry",   -- required iff price < catalogue
--       "price_override_note": "text|null"
--     }
--   ],
--   "payments": [
--     { "method": "cash", "amount": 3000.00, "reference_number": null }
--   ]
-- }
--
-- unit_price_before_vat / vat_per_unit / is_vat_exempt may still be sent for
-- backwards compatibility but are ignored — all three are derived here.

create or replace function complete_sale(p_data jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sale_id            uuid;
  v_sale_number        text;
  v_branch_id          uuid;
  v_item               jsonb;
  v_batch              record;
  v_unit               record;
  v_qty_needed         numeric;
  v_qty_from_batch     numeric;
  v_vat_rate           numeric;
  v_is_manager         boolean;
  v_total_before_vat   numeric := 0;
  v_total_vat          numeric := 0;
  v_total              numeric := 0;
  v_total_discount     numeric := 0;
  v_override_count     integer := 0;
  v_item_before_vat    numeric;
  v_item_vat           numeric;
  v_item_inclusive     numeric;
  v_item_qty           numeric;
  v_catalog_price      numeric;
  v_is_exempt          boolean;
  v_overridden         boolean;
  v_override_by        uuid;
  v_reason_text        text;
  v_reason             price_override_reason;
  v_note               text;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized';
  end if;

  v_branch_id  := (p_data->>'branch_id')::uuid;
  v_vat_rate   := coalesce(get_current_vat_rate(), 18);
  -- Resolved once: the role gate is identical for every line in the basket.
  v_is_manager := is_admin_or_manager();

  v_sale_number := generate_sale_number();

  insert into sales (
    branch_id, sale_number, customer_id, teller_id,
    sale_type, delivery_order_id,
    subtotal_before_vat, vat_amount, total_amount, payment_status
  ) values (
    v_branch_id,
    v_sale_number,
    nullif(p_data->>'customer_id', '')::uuid,
    auth.uid(),
    (p_data->>'sale_type')::sale_type,
    nullif(p_data->>'delivery_order_id', '')::uuid,
    0, 0, 0, 'pending'
  ) returning id into v_sale_id;

  for v_item in select * from jsonb_array_elements(p_data->'items') loop

    v_item_qty := (v_item->>'quantity')::numeric;

    if v_item_qty is null or v_item_qty <= 0 then
      raise exception 'Invalid quantity for product %', v_item->>'product_id'
        using errcode = 'P0001';
    end if;

    -- ── Catalogue lookup: the price of record ──────────────────────────────
    -- Joined on both ids so a payload cannot pair a cheap unit with a
    -- different product. is_vat_exempt comes from the product, never the
    -- client.
    select pu.selling_price, p.is_vat_exempt
    into   v_unit
    from   product_units pu
    join   products p on p.id = pu.product_id
    where  pu.id         = (v_item->>'product_unit_id')::uuid
      and  pu.product_id = (v_item->>'product_id')::uuid
      and  pu.is_active  = true
      and  p.deleted_at  is null;

    if not found then
      raise exception 'Unknown or inactive selling unit for product %',
        v_item->>'product_id' using errcode = 'P0001';
    end if;

    v_catalog_price := round(v_unit.selling_price, 2);
    v_is_exempt     := v_unit.is_vat_exempt;

    -- ── Charged price ─────────────────────────────────────────────────────
    v_item_inclusive := round(
      coalesce((v_item->>'unit_price_inclusive')::numeric, v_catalog_price), 2
    );

    v_overridden  := false;
    v_override_by := null;
    v_reason      := null;
    v_note        := null;

    if v_item_inclusive <> v_catalog_price then
      -- Everything below the catalogue price is an override and must earn it.
      if not v_is_manager then
        raise exception
          'Permission denied: only an admin or manager may change the selling price at the till'
          using errcode = 'P0001';
      end if;

      if v_item_inclusive > v_catalog_price then
        raise exception
          'Price override may not exceed the catalogue price (% > %)',
          v_item_inclusive, v_catalog_price using errcode = 'P0001';
      end if;

      if v_item_inclusive <= 0 then
        raise exception 'Price override must be greater than zero'
          using errcode = 'P0001';
      end if;

      v_reason_text := nullif(btrim(coalesce(v_item->>'price_override_reason', '')), '');

      if v_reason_text is null then
        raise exception 'A reason is required for every price override'
          using errcode = 'P0001';
      end if;

      if not (v_reason_text = any (enum_range(null::price_override_reason)::text[])) then
        raise exception 'Unknown price override reason: %', v_reason_text
          using errcode = 'P0001';
      end if;

      v_reason      := v_reason_text::price_override_reason;
      v_note        := nullif(btrim(coalesce(v_item->>'price_override_note', '')), '');
      v_overridden  := true;
      v_override_by := auth.uid();

      v_override_count := v_override_count + 1;
      v_total_discount := v_total_discount
                        + round((v_catalog_price - v_item_inclusive) * v_item_qty, 2);
    end if;

    -- ── VAT, re-derived from the charged price ────────────────────────────
    -- Prices are VAT-inclusive, so lowering the price lowers the VAT with it.
    if v_is_exempt then
      v_item_before_vat := v_item_inclusive;
      v_item_vat        := 0;
    else
      v_item_before_vat := round(v_item_inclusive / (1 + v_vat_rate / 100), 2);
      v_item_vat        := round(v_item_inclusive - v_item_before_vat, 2);
    end if;

    -- ── FEFO batch loop: earliest expiry first, then earliest stock-in ────
    v_qty_needed := v_item_qty;

    for v_batch in
      select id, quantity_remaining
      from stock_batches
      where product_id       = (v_item->>'product_id')::uuid
        and product_unit_id  = (v_item->>'product_unit_id')::uuid
        and branch_id        = v_branch_id
        and quantity_remaining > 0
        and (expiry_date is null or expiry_date >= current_date)
      order by expiry_date asc nulls last, stock_in_date asc
      for update  -- row-level lock to prevent race conditions
    loop
      exit when v_qty_needed <= 0;

      v_qty_from_batch := least(v_batch.quantity_remaining, v_qty_needed);

      update stock_batches
      set quantity_remaining = quantity_remaining - v_qty_from_batch,
          updated_at         = now()
      where id = v_batch.id;

      -- One cart line can span several batches, so the override provenance is
      -- stamped onto every segment — otherwise a report filtering on
      -- is_price_overridden would silently drop part of the quantity.
      insert into sale_items (
        sale_id, product_id, product_unit_id, batch_id, quantity,
        unit_price_before_vat, vat_per_unit, unit_price_inclusive,
        line_total_before_vat, line_vat, line_total, is_vat_exempt,
        catalog_unit_price_inclusive, is_price_overridden,
        price_override_reason, price_override_note, price_overridden_by
      ) values (
        v_sale_id,
        (v_item->>'product_id')::uuid,
        (v_item->>'product_unit_id')::uuid,
        v_batch.id,
        v_qty_from_batch,
        v_item_before_vat,
        v_item_vat,
        v_item_inclusive,
        round(v_item_before_vat * v_qty_from_batch, 2),
        round(v_item_vat        * v_qty_from_batch, 2),
        round(v_item_inclusive  * v_qty_from_batch, 2),
        v_is_exempt,
        v_catalog_price,
        v_overridden,
        v_reason,
        v_note,
        v_override_by
      );

      v_qty_needed := v_qty_needed - v_qty_from_batch;
    end loop;

    if v_qty_needed > 0 then
      raise exception 'Insufficient stock for product %', v_item->>'product_id'
        using errcode = 'P0001';
    end if;

    -- Per-override audit row: who, what, from, to, why, on which sale.
    if v_overridden then
      insert into audit_logs (user_id, action, table_name, record_id, old_values, new_values)
      values (
        auth.uid(), 'price_override', 'sale_items', v_sale_id,
        jsonb_build_object(
          'unit_price_inclusive', v_catalog_price,
          'source',               'product_units.selling_price'
        ),
        jsonb_build_object(
          'sale_number',          v_sale_number,
          'product_id',           v_item->>'product_id',
          'product_unit_id',      v_item->>'product_unit_id',
          'quantity',             v_item_qty,
          'unit_price_inclusive', v_item_inclusive,
          'discount_total',       round((v_catalog_price - v_item_inclusive) * v_item_qty, 2),
          'reason',               v_reason,
          'note',                 v_note
        )
      );
    end if;

    v_total_before_vat := v_total_before_vat + round(v_item_before_vat * v_item_qty, 2);
    v_total_vat        := v_total_vat        + round(v_item_vat        * v_item_qty, 2);
    v_total            := v_total            + round(v_item_inclusive  * v_item_qty, 2);
  end loop;

  insert into payments (sale_id, payment_method, amount, reference_number)
  select
    v_sale_id,
    (p->>'method')::payment_method,
    (p->>'amount')::numeric,
    nullif(p->>'reference_number', '')
  from jsonb_array_elements(p_data->'payments') p;

  update sales
  set subtotal_before_vat = v_total_before_vat,
      vat_amount          = v_total_vat,
      total_amount        = v_total,
      payment_status      = 'paid',
      updated_at          = now()
  where id = v_sale_id;

  if (p_data->>'delivery_order_id') is not null then
    update delivery_orders
    set status     = 'delivered',
        sale_id    = v_sale_id,
        updated_at = now()
    where id = (p_data->>'delivery_order_id')::uuid;
  end if;

  insert into audit_logs (user_id, action, table_name, record_id, new_values)
  values (auth.uid(), 'complete_sale', 'sales', v_sale_id,
          jsonb_build_object(
            'sale_number',     v_sale_number,
            'total',           v_total,
            'override_count',  v_override_count,
            'override_total',  v_total_discount
          ));

  return jsonb_build_object(
    'success',        true,
    'sale_id',        v_sale_id,
    'sale_number',    v_sale_number,
    'total_amount',   v_total,
    'vat_amount',     v_total_vat,
    'override_count', v_override_count,
    'override_total', v_total_discount
  );
exception
  when others then
    raise exception '%', sqlerrm;
end;
$$;

comment on function complete_sale(jsonb) is
  'Rings up a sale with FEFO stock deduction. Authoritative on price: the '
  'charged unit price is validated against product_units.selling_price, any '
  'reduction requires admin/manager plus a reason code, increases are '
  'rejected, and VAT is re-derived server-side from the charged price.';

-- ════════════════════════════════════════════════════════════
-- 4. REPORTS: Price Override report
-- ════════════════════════════════════════════════════════════
-- One row per logical cart line. FEFO can split a line across batches, so the
-- batch segments are aggregated back together here — otherwise a single
-- adjusted line would appear two or three times.

drop function if exists get_price_override_report(text, text, uuid, uuid, text);

create function get_price_override_report(
  p_date_from text,
  p_date_to   text,
  p_branch_id uuid default null,
  p_teller_id uuid default null,
  p_reason    text default null
)
returns table (
  sale_id             uuid,
  sale_number         text,
  sale_date           timestamptz,
  teller_name         text,
  approved_by_name    text,
  product_name        text,
  generic_name        text,
  unit_name           text,
  quantity            numeric,
  catalog_unit_price  numeric,
  charged_unit_price  numeric,
  variance_per_unit   numeric,
  variance_total      numeric,
  variance_pct        numeric,
  reason              text,
  note                text,
  is_voided           boolean
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not is_admin_or_manager() then
    raise exception 'Permission denied';
  end if;

  return query
  select
    s.id,
    s.sale_number,
    s.created_at,
    teller.full_name,
    approver.full_name,
    p.name,
    p.generic_name,
    pu.unit_name,
    sum(si.quantity),
    max(si.catalog_unit_price_inclusive),
    max(si.unit_price_inclusive),
    max(si.catalog_unit_price_inclusive) - max(si.unit_price_inclusive),
    sum(si.price_override_discount),
    case
      when max(si.catalog_unit_price_inclusive) > 0
        then round(
          (max(si.catalog_unit_price_inclusive) - max(si.unit_price_inclusive))
          / max(si.catalog_unit_price_inclusive) * 100,
          2
        )
      else 0
    end,
    max(si.price_override_reason)::text,
    max(si.price_override_note),
    s.is_voided
  from sale_items si
  join sales    s  on s.id  = si.sale_id
  join products p  on p.id  = si.product_id
  join product_units pu on pu.id = si.product_unit_id
  left join profiles teller   on teller.id   = s.teller_id
  left join profiles approver on approver.id = si.price_overridden_by
  where si.is_price_overridden
    and s.created_at >= p_date_from::date::timestamptz
    and s.created_at <  (p_date_to::date + interval '1 day')::timestamptz
    and (p_branch_id is null or s.branch_id = p_branch_id)
    and (p_teller_id is null or s.teller_id = p_teller_id)
    and (p_reason    is null or si.price_override_reason::text = p_reason)
  group by
    s.id, s.sale_number, s.created_at, s.is_voided,
    teller.full_name, approver.full_name,
    p.name, p.generic_name, pu.unit_name,
    si.unit_price_inclusive
  order by s.created_at desc, p.name;
end;
$$;

comment on function get_price_override_report(text, text, uuid, uuid, text) is
  'Every till price adjustment in a date range, one row per logical cart line '
  '(FEFO batch segments aggregated). Admin/manager only.';

revoke execute on function get_price_override_report(text, text, uuid, uuid, text) from public;
grant  execute on function get_price_override_report(text, text, uuid, uuid, text) to authenticated;

-- ════════════════════════════════════════════════════════════
-- 5. REPORTS: get_sales_report — override columns
-- ════════════════════════════════════════════════════════════
-- Replaces the phase 8 definition. Two changes beyond the new columns:
--
--   * items_count and the override aggregates move into scalar subqueries.
--     The previous version LEFT JOINed sale_items AND payments in the same
--     query, so COUNT(si.id) returned items × payments — a two-item split
--     payment reported four items. The override sums would have inherited the
--     same multiplication.
--   * items_count now counts distinct product/unit pairs rather than raw
--     sale_items rows, so a FEFO line split across three batches counts once.
--   * the admin/manager gate is restored. The phase 8 definition was SECURITY
--     DEFINER with no role check, so any signed-in teller could read every
--     sale in the branch by calling the RPC directly. The migration 013
--     definition it replaced did have the check.

-- The returned column list gains override_count/override_total, and CREATE OR
-- REPLACE cannot change a function's result type — the old definition has to go
-- first. Dropping both known signatures makes this migration safe to run
-- whichever of the two previous versions the database currently holds.
drop function if exists get_sales_report(text, text, uuid, uuid, text);
drop function if exists get_sales_report(date, date, uuid, uuid, text);

create function get_sales_report(
  p_date_from text,
  p_date_to   text,
  p_branch_id uuid default null,
  p_teller_id uuid default null,
  p_sale_type text default null
)
returns table (
  sale_number          text,
  sale_date            timestamptz,
  teller_name          text,
  customer_name        text,
  sale_type            text,
  items_count          bigint,
  subtotal_before_vat  numeric,
  vat_amount           numeric,
  total_amount         numeric,
  payment_methods      text,
  override_count       bigint,
  override_total       numeric,
  is_voided            boolean
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not is_admin_or_manager() then
    raise exception 'Permission denied';
  end if;

  return query
  select
    s.sale_number,
    s.created_at,
    pr.full_name,
    c.full_name,
    s.sale_type::text,
    (
      select count(distinct (si.product_id, si.product_unit_id))
      from sale_items si where si.sale_id = s.id
    ),
    s.subtotal_before_vat,
    s.vat_amount,
    s.total_amount,
    coalesce((
      select string_agg(distinct pm.payment_method::text, ', '
                        order by pm.payment_method::text)
      from payments pm where pm.sale_id = s.id
    ), ''),
    (
      select count(distinct (si.product_id, si.product_unit_id))
      from sale_items si
      where si.sale_id = s.id and si.is_price_overridden
    ),
    coalesce((
      select sum(si.price_override_discount)
      from sale_items si where si.sale_id = s.id
    ), 0),
    s.is_voided
  from sales s
  left join profiles  pr on pr.id = s.teller_id
  left join customers c  on c.id  = s.customer_id
  where s.created_at >= p_date_from::date::timestamptz
    and s.created_at <  (p_date_to::date + interval '1 day')::timestamptz
    and (p_branch_id is null or s.branch_id = p_branch_id)
    and (p_teller_id is null or s.teller_id = p_teller_id)
    and (p_sale_type is null or s.sale_type::text = p_sale_type)
  order by s.created_at desc;
end;
$$;

grant execute on function get_sales_report(text, text, uuid, uuid, text) to authenticated;

-- ════════════════════════════════════════════════════════════
-- 6. DASHBOARD: today's override exposure
-- ════════════════════════════════════════════════════════════
-- Adds today_override_total / today_override_count to the existing payload.
-- Everything else is carried over from phase 7 unchanged.

create or replace function get_dashboard_kpis(
  p_branch_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_today_start timestamptz := date_trunc('day', now());
  v_today_end   timestamptz := v_today_start + interval '1 day';
  v_revenue     numeric     := 0;
  v_txns        bigint      := 0;
  v_vat         numeric     := 0;
  v_low_stock   bigint      := 0;
  v_out_stock   bigint      := 0;
  v_expiring    bigint      := 0;
  v_ovr_total   numeric     := 0;
  v_ovr_count   bigint      := 0;
  v_top_products      jsonb;
  v_payment_breakdown jsonb;
begin
  select
    coalesce(sum(total_amount), 0),
    count(*),
    coalesce(sum(vat_amount), 0)
  into v_revenue, v_txns, v_vat
  from sales
  where is_voided = false
    and created_at >= v_today_start
    and created_at <  v_today_end
    and (p_branch_id is null or branch_id = p_branch_id);

  -- Today's price adjustments: total value given away, and how many sales
  -- carried at least one adjusted line.
  select
    coalesce(sum(si.price_override_discount), 0),
    count(distinct si.sale_id)
  into v_ovr_total, v_ovr_count
  from sale_items si
  join sales s on s.id = si.sale_id
  where si.is_price_overridden
    and s.is_voided = false
    and s.created_at >= v_today_start
    and s.created_at <  v_today_end
    and (p_branch_id is null or s.branch_id = p_branch_id);

  select count(distinct product_id)
  into v_low_stock
  from stock_batches
  where quantity_remaining between 1 and 9
    and (p_branch_id is null or branch_id = p_branch_id);

  select count(*)
  into v_out_stock
  from (
    select p.id
    from products p
    where p.is_active = true
      and coalesce((
        select sum(sb.quantity_remaining)
        from stock_batches sb
        where sb.product_id = p.id
          and (p_branch_id is null or sb.branch_id = p_branch_id)
      ), 0) = 0
  ) sub;

  select count(distinct product_id)
  into v_expiring
  from stock_batches
  where quantity_remaining > 0
    and expiry_date is not null
    and expiry_date > current_date
    and expiry_date <= current_date + interval '30 days'
    and (p_branch_id is null or branch_id = p_branch_id);

  select coalesce(jsonb_agg(
    jsonb_build_object('name', name, 'qty_sold', qty_sold, 'revenue', revenue)
    order by revenue desc
  ), '[]'::jsonb)
  into v_top_products
  from (
    select
      p.name,
      sum(si.quantity)   as qty_sold,
      sum(si.line_total) as revenue
    from sale_items si
    join sales    s on s.id = si.sale_id
    join products p on p.id = si.product_id
    where s.is_voided = false
      and s.created_at >= v_today_start
      and s.created_at <  v_today_end
      and (p_branch_id is null or s.branch_id = p_branch_id)
    group by p.id, p.name
    order by revenue desc
    limit 5
  ) sub;

  select coalesce(jsonb_agg(
    jsonb_build_object('payment_method', payment_method, 'total', total)
    order by total desc
  ), '[]'::jsonb)
  into v_payment_breakdown
  from (
    select
      pm.payment_method,
      sum(pm.amount) as total
    from payments pm
    join sales s on s.id = pm.sale_id
    where s.is_voided = false
      and s.created_at >= v_today_start
      and s.created_at <  v_today_end
      and (p_branch_id is null or s.branch_id = p_branch_id)
    group by pm.payment_method
  ) sub;

  return jsonb_build_object(
    'today_revenue',           v_revenue,
    'today_transactions',      v_txns,
    'today_vat',               v_vat,
    'today_override_total',    v_ovr_total,
    'today_override_count',    v_ovr_count,
    'low_stock_count',         v_low_stock,
    'out_of_stock_count',      v_out_stock,
    'expiring_soon_count',     v_expiring,
    'top_products_today',      v_top_products,
    'payment_breakdown_today', v_payment_breakdown
  );

exception when others then
  raise;
end;
$$;

grant execute on function get_dashboard_kpis(uuid) to authenticated;
