-- PetsDaily — Phase 3 auth/cart schema
-- Run this once in the Supabase Dashboard: SQL Editor -> New query -> paste -> Run.
-- Safe to re-run (uses IF NOT EXISTS / OR REPLACE throughout).

-- ============================================================
-- Cart items (Supabase-backed cart for logged-in users)
-- Guest carts live in browser localStorage; on login the client reads that
-- array and upserts each line here, then clears localStorage. See
-- src/lib/cart.tsx for the shared { productSlug, quantity } shape.
-- ============================================================

create table if not exists public.cart_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  product_slug text not null,
  quantity integer not null check (quantity > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, product_slug)
);

alter table public.cart_items enable row level security;

drop policy if exists "Users manage their own cart items" on public.cart_items;
create policy "Users manage their own cart items"
  on public.cart_items
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ============================================================
-- Phone OTP codes (backs the mock OtpProvider — swap the adapter later,
-- this table/verification plumbing doesn't need to change)
--
-- The table itself is never directly readable/writable by the anon role —
-- only through the two SECURITY DEFINER functions below, so a client can
-- never list or guess another phone number's code via the REST API.
-- ============================================================

create table if not exists public.phone_otp_codes (
  id uuid primary key default gen_random_uuid(),
  phone text not null,
  code text not null,
  attempts integer not null default 0,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

alter table public.phone_otp_codes enable row level security;
-- No policies granted — table is only reachable via the functions below.

create index if not exists phone_otp_codes_phone_idx on public.phone_otp_codes (phone);

create or replace function public.request_phone_otp(p_phone text, p_code text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.phone_otp_codes where phone = p_phone;
  insert into public.phone_otp_codes (phone, code, expires_at)
    values (p_phone, p_code, now() + interval '10 minutes');
end;
$$;

create or replace function public.verify_phone_otp(p_phone text, p_code text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.phone_otp_codes;
begin
  select * into v_row from public.phone_otp_codes
    where phone = p_phone
    order by created_at desc
    limit 1;

  if v_row is null or v_row.expires_at < now() or v_row.attempts >= 5 then
    return false;
  end if;

  update public.phone_otp_codes set attempts = attempts + 1 where id = v_row.id;

  if v_row.code = p_code then
    delete from public.phone_otp_codes where phone = p_phone;
    return true;
  end if;

  return false;
end;
$$;

grant execute on function public.request_phone_otp(text, text) to anon, authenticated;
grant execute on function public.verify_phone_otp(text, text) to anon, authenticated;

-- ============================================================
-- Orders (Phase 4 checkout)
-- Written server-side by /api/checkout after a payment adapter (currently
-- all three — PayPal, MadfoatCom, MEPS — are mocks behind the shared
-- PaymentProvider interface, see src/lib/payments/) reports success. `items`
-- is a snapshot at order time (name/price/qty) so later catalog edits never
-- change a past order's record.
-- ============================================================

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  items jsonb not null,
  subtotal numeric(10, 2) not null,
  currency text not null default 'JOD',
  payment_method text not null,
  payment_ref text,
  status text not null default 'paid',
  delivery_name text not null,
  delivery_phone text not null,
  delivery_address text not null,
  delivery_city text not null,
  created_at timestamptz not null default now()
);

alter table public.orders enable row level security;

drop policy if exists "Users read their own orders" on public.orders;
create policy "Users read their own orders"
  on public.orders
  for select
  using (auth.uid() = user_id);

-- Inserts happen via /api/checkout using the user's own session (RLS-scoped,
-- not the service role), so an insert policy is needed too. No update/delete
-- for customers — an order record is immutable once placed.
drop policy if exists "Users insert their own orders" on public.orders;
create policy "Users insert their own orders"
  on public.orders
  for insert
  with check (auth.uid() = user_id);
