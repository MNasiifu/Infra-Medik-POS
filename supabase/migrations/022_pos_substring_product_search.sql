-- ============================================================
-- INFRA MEDIK POS — Migration 022: POS product search (substring + per-word)
--
-- WHY THIS EXISTS
-- Searching the till for "acne" returned only products whose name STARTS with
-- "acne" (e.g. "Acne Cream"), leaving out "Anti Acne Oil", "Clearacne Facial
-- Gel" and so on. Tracing it through the migration history:
--
--   • 013 matched names with a *contains* pattern:
--         p.name ilike '%' || p_query || '%'
--     which is the behaviour we want.
--   • 016 — whose stated purpose was only to add unit_id to the result set —
--     rewrote the whole function with CREATE OR REPLACE and replaced that
--     contains match with a PREFIX match plus the trigram `%` operator:
--         OR p.name % p_query              -- similarity >= 0.3
--         OR p.name ILIKE p_query || '%'   -- prefix ONLY
--
-- Two things are worth recording, because neither is obvious:
--
--   1. Trigram similarity is not a substitute for a substring match. Measured
--      against a 6-product fixture, similarity(name, 'acne') gives:
--         Acne Cream           0.455  (passes)
--         Anti Acne Oil        0.385  (passes)
--         Expired Acne Wash    0.278  (FAILS the 0.3 threshold)
--         Acnedex 50% Solution 0.190  (FAILS)
--         Clearacne Facial Gel 0.130  (FAILS)
--      Similarity is diluted by the length of the name, so the longer the
--      product name, the less likely a short search term reaches it. Three of
--      five legitimate matches were unreachable.
--
--   2. 016 as committed cannot execute at all: it returns
--      SUM(sb.quantity_remaining) (numeric) into a column declared bigint,
--      having dropped 013's ::bigint cast, so every call raises
--      "structure of query does not match function result type". Since the
--      till was returning rows rather than erroring, the live function had
--      drifted from every file in this folder — expected, given these
--      migrations are applied by hand in the SQL Editor.
--
-- So this migration does not patch a known prior state. It drops whatever
-- search_products is currently installed, whatever its signature, and
-- rebuilds it with the matching rules written out explicitly.
--
-- WHAT CHANGES
--   1. Matching is substring-based again (so "acne" reaches "Anti Acne Oil"),
--      and now per word: every whitespace-separated word in the query must
--      appear somewhere in the product's searchable text. "acne oil" and "oil acne" both reach
--      "Anti Acne Oil" and nothing else; word order no longer matters.
--   2. Searchable text = name, generic name, dosage form, and barcodes.
--      A word may match a different field than its neighbour, so searching
--      "panadol tablet" matches name="Panadol Extra" on the first word and
--      dosage_form='tablet' on the second.
--   3. Barcodes match on substring too, so a teller can type the tail of a
--      barcode instead of scanning it. Exact barcode hits still rank first.
--   4. Trigram similarity stays as a typo fallback ("acnee" → "Acne Cream"),
--      but only for single-word queries, so it cannot undo rule 1's precision.
--   5. LIKE metacharacters in the user's term are escaped, so searching for
--      "50%" looks for that literal text instead of acting as a wildcard.
--   6. stock_available excludes EXPIRED batches again. 016 dropped 013's
--      expiry guard, so expired stock was being counted as sellable and the
--      search bar's "Stock: n" chip invited the teller to add it to a cart.
--   7. DISTINCT ON (p.id, pu.id) is removed. (p.id, pu.id) is already unique
--      across products ⋈ product_units, so it deduplicated nothing — but it
--      forced `ORDER BY p.id` to come first, which meant the relevance
--      ordering below it never reached the client and LIMIT truncated by id.
--      Results are now genuinely ranked by relevance.
--
-- UNCHANGED ON PURPOSE
--   • One row per active selling unit (016's behaviour). ProductSearchBar
--     keys its options by product_id + unit_id and renders per-unit price and
--     stock, so the teller picks the unit at search time.
--   • The RETURNS TABLE shape, so ProductSearchResult needs no change.
--
-- Run this manually in the Supabase SQL Editor.
-- ============================================================

-- ─── Supporting indexes ──────────────────────────────────────
-- 004 already provides gin_trgm_ops on products.name and
-- products.generic_name; those serve the `%word%` patterns below.
-- 020 added the trigram index on product_barcodes.barcode.

create index if not exists idx_barcodes_barcode_trgm
  on product_barcodes using gin (barcode gin_trgm_ops);

-- The stock rollup filters on all three columns at once; the single-column
-- indexes from 005 each force a separate bitmap scan.
create index if not exists idx_stock_batches_product_unit_branch
  on stock_batches (product_id, product_unit_id, branch_id)
  where quantity_remaining > 0;

-- No trigram index on dosage_form: it is an enum with a handful of distinct
-- values, so an index expression over the ::text cast would buy nothing.

-- ─── Helper: escape LIKE metacharacters ──────────────────────
-- Inlined in 020; lifted out here so every call site agrees on the rules.
-- Escapes with a backslash, which is what `ILIKE ... ESCAPE '\'` expects.
-- NOT named like_escape: pg_catalog.like_escape(text, text) is the built-in
-- behind `LIKE ... ESCAPE`, and a same-named function in public would be
-- told apart only by arity.

create or replace function escape_like_pattern(p_value text)
returns text
language sql
immutable
strict
set search_path = public
as $$
  select replace(replace(replace(p_value, '\', '\\'), '%', '\%'), '_', '\_');
$$;

comment on function escape_like_pattern(text) is
  'Escapes \, % and _ in a user-supplied term so it can be embedded in a '
  'LIKE/ILIKE pattern literally. Pair with ESCAPE ''\''.';

-- ─── Drop the superseded functions ───────────────────────────
-- As noted in the header, the live signature cannot be assumed to match any
-- file here, so dropping a hardcoded `search_products(text, uuid)` could miss
-- it. That matters because the replacement adds an optional p_limit: if an
-- older two-argument overload survived, PostgREST would see two candidates
-- for a two-named-argument call and fail to resolve it.
--
-- So drop by name, whatever the argument list, and recreate from scratch.
-- No CASCADE: if something else in the database ever comes to depend on these
-- functions, this should fail loudly rather than drop that dependent too.

do $drop$
declare
  v_sig text;
begin
  for v_sig in
    select format('%I.%I(%s)', n.nspname, pr.proname, pg_get_function_identity_arguments(pr.oid))
    from pg_proc pr
    join pg_namespace n on n.oid = pr.pronamespace
    where n.nspname = 'public'
      and pr.proname in ('search_products', 'get_product_by_barcode')
  loop
    execute 'drop function ' || v_sig;
    raise notice 'dropped %', v_sig;
  end loop;
end
$drop$;

-- ─── search_products ─────────────────────────────────────────
-- SECURITY DEFINER is deliberate: stock_batches carries a branch-scoped RLS
-- read policy, and this function resolves the branch itself (from p_branch_id
-- or the caller's profile) before rolling stock up. search_path is pinned so
-- the elevated body cannot be redirected via a mutable search_path.
--

create function search_products(
  p_query     text,
  p_branch_id uuid    default null,
  p_limit     integer default 30
)
returns table (
  product_id      uuid,
  unit_id         uuid,
  product_name    text,
  generic_name    text,
  dosage_form     text,
  strength        text,
  barcode         text,
  default_unit    text,
  selling_price   numeric,
  stock_available bigint,
  is_vat_exempt   boolean
)
language plpgsql
security definer
stable
set search_path = public
as $$
-- The trigram floor is written out rather than left to the `%` operator,
-- which reads pg_trgm.similarity_threshold from a session GUC and would
-- otherwise make the fuzzy fallback depend on the caller's connection state.
declare
  c_fuzzy_floor constant real := 0.3;
  v_branch_id   uuid;
  v_term        text;
  v_patterns    text[];
  v_limit       integer;
  v_prefix      text;
  v_contains    text;
  v_is_single_word boolean;
begin
  v_branch_id := coalesce(p_branch_id, get_user_branch_id());
  v_term      := btrim(coalesce(p_query, ''));
  -- Clamp: the till renders an autocomplete dropdown, not a report.
  v_limit     := least(greatest(coalesce(p_limit, 30), 1), 100);

  -- An empty term matches nothing rather than everything.
  if v_term = '' then
    return;
  end if;

  -- One escaped '%word%' pattern per whitespace-separated word.
  select array_agg('%' || escape_like_pattern(w) || '%')
  into v_patterns
  from unnest(regexp_split_to_array(v_term, '\s+')) as w
  where w <> '';

  if v_patterns is null then
    return;
  end if;

  v_is_single_word := array_length(v_patterns, 1) = 1;

  -- Whole-term patterns, used only for relevance ranking below.
  v_prefix   := escape_like_pattern(v_term) || '%';
  v_contains := '%' || escape_like_pattern(v_term) || '%';

  return query
  with tokens as (
    select unnest(v_patterns) as pat
  ),
  matched as (
    select
      p.id,
      p.name,
      p.generic_name,
      p.dosage_form,
      p.strength,
      p.is_vat_exempt,
      -- Scored once per product so the ORDER BY below stays cheap and every
      -- unit of the same product shares its product's rank.
      exists (
        select 1 from product_barcodes pb
        where pb.product_id = p.id and pb.barcode = v_term
      ) as is_barcode_hit
    from products p
    where p.deleted_at is null
      and p.is_active = true
      and (
        -- 1. Exact barcode. Short-circuits the word logic: a scanned or
        --    fully typed barcode is unambiguous.
        exists (
          select 1 from product_barcodes pb
          where pb.product_id = p.id and pb.barcode = v_term
        )
        -- 2. Every word must land somewhere in this product's searchable
        --    text. NOT EXISTS over the unmatched words expresses the AND
        --    without needing a GROUP BY / bool_and per candidate row.
        or not exists (
          select 1
          from tokens t
          where not (
                 p.name                      ilike t.pat escape '\'
            or   coalesce(p.generic_name, '') ilike t.pat escape '\'
            or   coalesce(p.dosage_form::text, '') ilike t.pat escape '\'
            or   exists (
                   select 1 from product_barcodes pb
                   where pb.product_id = p.id
                     and pb.barcode ilike t.pat escape '\'
                 )
          )
        )
        -- 3. Typo fallback, e.g. "acnee" → "Acne Cream". Restricted to
        --    single-word queries: a multi-word query is already precise via
        --    rule 2, and letting trigram loose on the whole phrase undoes
        --    that — similarity('Acne Cream', 'acne oil') is 0.333, over the
        --    floor, so "acne oil" would drag Acne Cream back into the list.
        or (
          v_is_single_word
          and (
                similarity(p.name, v_term)                       >= c_fuzzy_floor
            or  similarity(coalesce(p.generic_name, ''), v_term) >= c_fuzzy_floor
          )
        )
      )
  ),
  ranked as (
    select
      m.id    as r_product_id,
      pu.id   as r_unit_id,
      m.name,
      m.generic_name,
      m.dosage_form,
      m.strength,
      m.is_vat_exempt,
      m.is_barcode_hit,
      pu.unit_name,
      pu.is_default,
      pu.selling_price,
      -- Sellable stock only: this branch, this unit, not expired. An expired
      -- batch is still physically on the shelf but must not be sold, and the
      -- till treats stock_available <= 0 as "do not add to cart".
      coalesce((
        select sum(sb.quantity_remaining)::bigint
        from stock_batches sb
        where sb.product_id      = m.id
          and sb.product_unit_id = pu.id
          and (v_branch_id is null or sb.branch_id = v_branch_id)
          and sb.quantity_remaining > 0
          and (sb.expiry_date is null or sb.expiry_date >= current_date)
      ), 0::bigint) as in_stock,
      -- Prefer a barcode the teller actually typed, else the manufacturer's.
      coalesce(
        (select pb.barcode from product_barcodes pb
          where pb.product_id = m.id and pb.barcode = v_term limit 1),
        (select pb.barcode from product_barcodes pb
          where pb.product_id = m.id
          order by pb.is_generated, pb.created_at limit 1)
      ) as first_barcode,
      -- Relevance bucket, most specific first. Scored per product, so every
      -- unit of the same product sorts together.
      case
        when m.is_barcode_hit then 0
        when m.name         ilike v_prefix   escape '\' then 1
        when m.name         ilike v_contains escape '\' then 2
        when m.generic_name ilike v_contains escape '\' then 3
        else 4
      end as bucket
    from matched m
    join product_units pu
      on pu.product_id = m.id
     and pu.is_active   = true
  )
  select
    r.r_product_id        as product_id,
    r.r_unit_id           as unit_id,
    r.name::text          as product_name,
    r.generic_name::text,
    r.dosage_form::text,
    r.strength::text,
    r.first_barcode::text as barcode,
    r.unit_name::text     as default_unit,
    r.selling_price,
    r.in_stock            as stock_available,
    r.is_vat_exempt
  from ranked r
  order by
    r.bucket,
    similarity(r.name, v_term) desc,
    -- Tiebreak only: within one bucket, something the teller can actually
    -- sell is more useful than an out-of-stock row.
    (r.in_stock > 0) desc,
    r.name,
    r.r_product_id,
    -- Keep a product's units together, default unit first.
    r.is_default desc,
    r.unit_name
  limit v_limit;
end;
$$;

comment on function search_products(text, uuid, integer) is
  'POS product search. Every word in p_query must appear in the product name, '
  'generic name, dosage form or a barcode (substring, case-insensitive); '
  'exact barcode matches short-circuit and rank first; trigram similarity '
  'covers typos. Returns one row per active selling unit. stock_available '
  'counts only unexpired batches in the resolved branch.';

-- ─── get_product_by_barcode: same expiry rule ────────────────
-- Recreated (not replaced) because the block above dropped it.
-- The scanner path feeds the identical ProductSearchResult shape into the
-- same `stock_available <= 0` guard in ProductSearchBar, so it has to agree
-- with search_products about what counts as sellable. 016 left this one
-- counting expired batches.

create function get_product_by_barcode(
  p_barcode   text,
  p_branch_id uuid default null
)
returns jsonb
language plpgsql
security definer
stable
set search_path = public
as $$
declare
  v_branch_id uuid;
  v_result    jsonb;
begin
  v_branch_id := coalesce(p_branch_id, get_user_branch_id());

  select jsonb_build_object(
    'product_id',      p.id,
    'unit_id',         pu.id,
    'product_name',    p.name,
    'generic_name',    p.generic_name,
    'dosage_form',     p.dosage_form,
    'strength',        p.strength,
    'barcode',         pb.barcode,
    'default_unit',    pu.unit_name,
    'selling_price',   pu.selling_price,
    'stock_available', coalesce((
      select sum(sb.quantity_remaining)::bigint
      from stock_batches sb
      where sb.product_id      = p.id
        and sb.product_unit_id = pu.id
        and (v_branch_id is null or sb.branch_id = v_branch_id)
        and sb.quantity_remaining > 0
        and (sb.expiry_date is null or sb.expiry_date >= current_date)
    ), 0::bigint),
    'is_vat_exempt',   p.is_vat_exempt
  )
  into v_result
  from product_barcodes pb
  join products      p  on p.id = pb.product_id
  join product_units pu on pu.product_id = p.id and pu.is_default = true
  where pb.barcode    = p_barcode
    and p.deleted_at is null
    and p.is_active   = true
    and pu.is_active  = true
  limit 1;

  return v_result;
end;
$$;

-- ─── Grants ──────────────────────────────────────────────────
-- EXECUTE is granted to PUBLIC by default, which on a SECURITY DEFINER
-- function means anon could read stock across every branch. Restrict both
-- to signed-in users, matching the pattern 020 established.

revoke execute on function search_products(text, uuid, integer)   from public;
revoke execute on function get_product_by_barcode(text, uuid)     from public;
revoke execute on function escape_like_pattern(text)                      from public;

grant  execute on function search_products(text, uuid, integer)   to authenticated;
grant  execute on function get_product_by_barcode(text, uuid)     to authenticated;
grant  execute on function escape_like_pattern(text)                      to authenticated;

-- PostgREST caches the function signatures it exposes; the dropped overload
-- stays visible until it reloads.
notify pgrst, 'reload schema';
