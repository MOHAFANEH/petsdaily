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

-- Phase 8 (security pass): these were originally granted to anon so the
-- browser could call them directly. That made the OTP endpoints impossible
-- to rate limit — a client can always skip a limit enforced in our app if it
-- can reach the RPC itself. Both are now called only from server routes
-- (/api/auth/request-otp and /api/auth/phone-signup) using the service role,
-- which bypasses these grants, so revoking costs nothing and closes the
-- bypass. REVOKE is safe to re-run and safe on a fresh database.
revoke execute on function public.request_phone_otp(text, text) from anon, authenticated;
revoke execute on function public.verify_phone_otp(text, text) from anon, authenticated;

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

-- ============================================================
-- Phase 5: admin panel
-- ============================================================

-- Categories & products now live here instead of a static TS file, so the
-- admin panel's product CRUD writes to the real data source the storefront
-- reads. Public (anon + authenticated) can SELECT — the storefront reads
-- these directly with the regular customer client. No insert/update/delete
-- policy is granted to anon/authenticated: all writes go through
-- /api/admin/* routes using the service-role client, after that route
-- verifies the caller is in admin_users. See src/lib/products.ts.

create table if not exists public.categories (
  slug text primary key,
  name_en text not null,
  name_ar text not null,
  emoji text not null,
  sort_order integer not null default 0
);

alter table public.categories enable row level security;

drop policy if exists "Anyone can read categories" on public.categories;
create policy "Anyone can read categories"
  on public.categories
  for select
  using (true);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  name_en text not null,
  name_ar text not null,
  description_en text not null,
  description_ar text not null,
  price numeric(10, 2) not null,
  category_slug text not null references public.categories (slug),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.products enable row level security;

drop policy if exists "Anyone can read products" on public.products;
create policy "Anyone can read products"
  on public.products
  for select
  using (true);

-- Seed: the original static catalog, so this migration doesn't lose data.
-- Safe to re-run — ON CONFLICT keeps existing rows (e.g. ones the admin
-- panel has since edited) untouched rather than resetting them.
insert into public.categories (slug, name_en, name_ar, emoji, sort_order) values
  ('dog-food', 'Dog Food', 'طعام الكلاب', '🦴', 1),
  ('cat-food', 'Cat Food', 'طعام القطط', '🐟', 2),
  ('accessories', 'Accessories', 'إكسسوارات', '🦮', 3),
  ('grooming', 'Grooming', 'العناية والتجميل', '🛁', 4)
on conflict (slug) do nothing;

insert into public.products (slug, name_en, name_ar, description_en, description_ar, price, category_slug) values
  ('salmon-rice-dog-kibble-12kg', 'Salmon & Rice Dog Kibble 12kg', 'طعام كلاب بالسلمون والأرز 12 كغم', 'Grain-balanced kibble with real salmon as the first ingredient — gentle on sensitive stomachs, sized for medium and large breeds.', 'طعام جاف متوازن الحبوب مع السلمون الحقيقي كمكوّن أساسي — لطيف على المعدة الحساسة، ومناسب للسلالات المتوسطة والكبيرة.', 28.50, 'dog-food'),
  ('puppy-starter-formula-3kg', 'Puppy Starter Formula 3kg', 'طعام تأسيسي للجراء 3 كغم', 'Extra protein and DHA to support healthy growth in puppies up to 12 months old.', 'بروتين إضافي وحمض DHA لدعم النمو الصحي للجراء حتى عمر 12 شهراً.', 14.75, 'dog-food'),
  ('senior-dog-joint-care-10kg', 'Senior Dog Joint Care 10kg', 'طعام العناية بالمفاصل للكلاب الكبيرة بالسن 10 كغم', 'Glucosamine and chondroitin added to support joint health in dogs aged 7 and up.', 'يحتوي على الغلوكوزامين والكوندرويتين لدعم صحة المفاصل لدى الكلاب من عمر 7 سنوات فما فوق.', 24.00, 'dog-food'),
  ('grain-free-cat-pouches-12-pack', 'Grain-Free Cat Pouches (12-pack)', 'أكياس طعام قطط خالية من الحبوب (عبوة 12)', 'Wet food pouches in gravy, made with real chicken and no grain fillers.', 'أكياس طعام رطب بصلصة، محضّرة من الدجاج الحقيقي وبدون حشوات حبوب.', 14.00, 'cat-food'),
  ('indoor-cat-dry-food-4kg', 'Indoor Cat Dry Food 4kg', 'طعام جاف للقطط المنزلية 4 كغم', 'Formulated for indoor cats with reduced calories and added hairball control.', 'مخصص للقطط التي تعيش داخل المنزل، بسعرات حرارية أقل ومعالجة إضافية لتكتلات الشعر.', 16.50, 'cat-food'),
  ('kitten-growth-formula-2kg', 'Kitten Growth Formula 2kg', 'طعام نمو للقطط الصغيرة 2 كغم', 'Small kibble size and extra calories to support kittens through their first year.', 'حبيبات صغيرة الحجم وسعرات حرارية إضافية لدعم نمو القطط خلال عامها الأول.', 11.25, 'cat-food'),
  ('reflective-walking-leash', 'Reflective Walking Leash', 'طوق مشي عاكس للضوء', '6ft nylon leash with reflective stitching for safe evening walks around Amman.', 'طوق نايلون بطول 6 أقدام مع خيوط عاكسة للضوء، مناسب للمشي الآمن في أمسيات عمّان.', 9.50, 'accessories'),
  ('adjustable-harness-medium', 'Adjustable Harness (Medium)', 'حزام صدر قابل للتعديل (مقاس متوسط)', 'No-pull chest harness with padded straps, adjustable across 4 sizes.', 'حزام صدر مانع للجذب بأشرطة مبطّنة، قابل للتعديل على 4 مقاسات.', 12.00, 'accessories'),
  ('ceramic-food-bowl-set', 'Ceramic Food & Water Bowl Set', 'طقم أوعية سيراميك للطعام والماء', 'Dishwasher-safe ceramic bowl pair with a non-slip base.', 'زوج أوعية سيراميك قابل للغسل في غسالة الصحون، بقاعدة مانعة للانزلاق.', 8.75, 'accessories'),
  ('oatmeal-grooming-shampoo', 'Oatmeal Grooming Shampoo', 'شامبو عناية بالشوفان', 'Soap-free oatmeal formula that soothes dry, itchy skin on cats and dogs.', 'تركيبة شوفان خالية من الصابون تهدئ الجلد الجاف والحكة لدى القطط والكلاب.', 7.25, 'grooming'),
  ('slicker-brush-de-shedding', 'Slicker Brush — De-shedding', 'فرشاة تخليص الشعر الزائد', 'Fine wire bristles lift loose fur and undercoat without scratching skin.', 'شعيرات معدنية ناعمة تزيل الشعر المتساقط والوبر الداخلي دون خدش الجلد.', 6.50, 'grooming'),
  ('nail-clipper-with-guard', 'Nail Clipper with Safety Guard', 'مقص أظافر بحاجز أمان', 'Stainless steel clipper with a built-in guard to avoid cutting the quick.', 'مقص من الفولاذ المقاوم للصدأ مزوّد بحاجز أمان لتفادي قص العرق الحيوي.', 5.00, 'grooming')
on conflict (slug) do nothing;

-- Site-wide editable settings (social links for now). Public read (storefront
-- footer), writes only via /api/admin/* using the service role.
create table if not exists public.site_settings (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);

alter table public.site_settings enable row level security;

drop policy if exists "Anyone can read site settings" on public.site_settings;
create policy "Anyone can read site settings"
  on public.site_settings
  for select
  using (true);

insert into public.site_settings (key, value) values
  ('social_instagram_url', 'https://instagram.com/petsdaily4'),
  ('social_facebook_url', 'https://facebook.com')
on conflict (key) do nothing;

-- Admin allowlist. A user is an admin iff their auth.users id appears here —
-- being logged in (even via the admin panel's own separate session cookie,
-- see src/lib/supabase/admin-client.ts) is not by itself enough. The first
-- admin has to be added by hand once (see README); every admin after that is
-- created through the admin panel's "add admin" form.
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;

-- A logged-in admin needs to check their OWN row (to gate the admin UI) —
-- nothing more permissive than that is granted here.
drop policy if exists "Admins can read their own admin row" on public.admin_users;
create policy "Admins can read their own admin row"
  on public.admin_users
  for select
  using (auth.uid() = user_id);

-- Mock notification log — replaces real email/Slack sending for this phase.
-- Written server-side (service role) for both new-order notifications and
-- the re-engagement email tool; read back by the admin notifications feed.
-- No RLS policies granted at all: only ever touched via the service role.
create table if not exists public.admin_notifications (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('new_order', 'reengagement_email')),
  recipient_email text,
  subject text not null,
  body text not null,
  created_at timestamptz not null default now()
);

alter table public.admin_notifications enable row level security;
-- No policies — service-role only, same pattern as phone_otp_codes.

-- ============================================================
-- Phase 6: inventory, product media, customer profiles
-- ============================================================

-- Inventory / merchandising fields added to the existing products table.
-- sku is a short internal code shown in the admin list (no QR — out of
-- scope). is_active lets admins pull a product from the storefront without
-- deleting it, so it stays intact on past orders' immutable item snapshots.
alter table public.products add column if not exists stock integer not null default 0;
alter table public.products add column if not exists low_stock_threshold integer not null default 5;
alter table public.products add column if not exists sku text;
alter table public.products add column if not exists image_url text;
alter table public.products add column if not exists is_active boolean not null default true;

-- Public Storage bucket for admin-uploaded product photos. Uploads only
-- ever happen server-side through /api/admin/products/upload using the
-- service role, so no INSERT/UPDATE storage policy is needed for
-- anon/authenticated — only public read.
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

drop policy if exists "Anyone can view product images" on storage.objects;
create policy "Anyone can view product images"
  on storage.objects
  for select
  using (bucket_id = 'product-images');

-- Self-reported, optional age range (never exact birthdate — see Phase 6
-- brief). A customer manages their own row from /[locale]/account; no admin
-- write path, and admins read it only as part of the customer directory via
-- the service role.
create table if not exists public.customer_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  age_range text,
  updated_at timestamptz not null default now()
);

alter table public.customer_profiles enable row level security;

drop policy if exists "Users manage their own profile" on public.customer_profiles;
create policy "Users manage their own profile"
  on public.customer_profiles
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ============================================================
-- Phase 7: legal pages (Privacy Policy, Terms of Service)
-- ============================================================

-- Two rows, keyed by slug. Public read (storefront pages render this
-- directly), writes only via /api/admin/legal/* using the service role —
-- same pattern as site_settings/categories/products. Body is plain text
-- (paragraphs split on blank lines), matching how the rest of the admin
-- handles text — no rich text/markdown editor elsewhere in the app.
create table if not exists public.legal_pages (
  slug text primary key,
  title_en text not null,
  title_ar text not null,
  body_en text not null,
  body_ar text not null,
  updated_at timestamptz not null default now()
);

alter table public.legal_pages enable row level security;

drop policy if exists "Anyone can read legal pages" on public.legal_pages;
create policy "Anyone can read legal pages"
  on public.legal_pages
  for select
  using (true);

-- Seed: a bracketed placeholder skeleton, not real legal copy — the admin
-- brief asked to leave placeholders visible in the admin UI until real
-- content is pasted in and reviewed by a lawyer before launch. ON CONFLICT
-- DO NOTHING so a re-run never clobbers content the admin has since edited.
insert into public.legal_pages (slug, title_en, title_ar, body_en, body_ar) values
(
  'privacy-policy',
  'Privacy Policy',
  'سياسة الخصوصية',
  E'Last updated: [DATE]\n\nThis Privacy Policy describes how [COMPANY LEGAL NAME] ("we", "us", or "our") collects, uses, and shares information when you use the PetsDaily website and services.\n\n1. Information We Collect\n\nWe collect information you provide directly, such as your name, email address, phone number, delivery address, and order history. We also collect information automatically, such as device and usage data.\n\n2. How We Use Your Information\n\nWe use your information to process orders, communicate with you, improve our services, and comply with legal obligations.\n\n3. Sharing Your Information\n\nWe do not sell your personal information. We may share it with service providers who help us operate PetsDaily (e.g. payment processors, delivery partners), or when required by law.\n\n4. Data Retention\n\nWe retain your information for as long as necessary to provide our services and comply with legal obligations.\n\n5. Your Rights\n\nYou may request access to, correction of, or deletion of your personal information by contacting us at [CONTACT EMAIL].\n\n6. Contact Us\n\nIf you have questions about this Privacy Policy, contact us at [CONTACT EMAIL] or [COMPANY ADDRESS].\n\n[PLACEHOLDER DRAFT — replace all bracketed sections and have this reviewed by a lawyer before launch.]',
  E'[ملاحظة: لم تتم كتابة النسخة العربية من سياسة الخصوصية بعد. يرجى إضافة الترجمة العربية الكاملة هنا قبل الإطلاق، وليس ترجمة آلية للنص الإنجليزي.]'
),
(
  'terms-of-service',
  'Terms of Service',
  'شروط الخدمة',
  E'Last updated: [DATE]\n\nThese Terms of Service ("Terms") govern your use of the PetsDaily website and services, operated by [COMPANY LEGAL NAME].\n\n1. Acceptance of Terms\n\nBy using PetsDaily, you agree to these Terms. If you do not agree, please do not use our services.\n\n2. Orders and Payment\n\nAll orders are subject to availability and confirmation. Prices are listed in Jordanian Dinar (JOD) and may change without notice. Payment is processed through our supported payment methods.\n\n3. Delivery\n\nWe aim to deliver orders within the estimated timeframe shown at checkout, but delivery times are not guaranteed.\n\n4. Returns and Refunds\n\n[PLACEHOLDER — describe your returns/refund policy here.]\n\n5. Limitation of Liability\n\nTo the maximum extent permitted by law, [COMPANY LEGAL NAME] is not liable for indirect or consequential damages arising from your use of our services.\n\n6. Governing Law\n\nThese Terms are governed by the laws of [JURISDICTION, e.g. the Hashemite Kingdom of Jordan].\n\n7. Contact Us\n\nQuestions about these Terms? Contact us at [CONTACT EMAIL].\n\n[PLACEHOLDER DRAFT — replace all bracketed sections and have this reviewed by a lawyer before launch.]',
  E'[ملاحظة: لم تتم كتابة النسخة العربية من شروط الخدمة بعد. يرجى إضافة الترجمة العربية الكاملة هنا قبل الإطلاق، وليس ترجمة آلية للنص الإنجليزي.]'
)
on conflict (slug) do nothing;

-- ============================================================
-- Phase 9: order management (admin Orders section)
-- ============================================================

-- `status` already existed but only ever held 'paid' — a payment flag, not a
-- fulfilment state. An order row is only ever inserted AFTER a payment
-- adapter reports success (/api/checkout returns 402 otherwise), so "was it
-- paid" is implied by the row existing plus payment_ref; repurposing the
-- column as a fulfilment lifecycle loses nothing.
--
-- Migrate legacy rows BEFORE adding the constraint, or the ALTER fails on
-- the existing 'paid' values.
update public.orders set status = 'pending' where status = 'paid';

alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders add constraint orders_status_check
  check (status in ('pending', 'processing', 'shipped', 'delivered', 'cancelled'));

alter table public.orders alter column status set default 'pending';

-- Free-text internal note (e.g. "customer asked for evening delivery").
-- Admin-only: the customer-facing confirmation page never reads it.
alter table public.orders add column if not exists admin_note text;

-- Status history, written server-side whenever an admin changes a status so
-- there's an audit trail of who moved an order and when. Service-role only,
-- same pattern as admin_notifications — no RLS policies granted at all.
create table if not exists public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  from_status text,
  to_status text not null,
  changed_by_email text,
  created_at timestamptz not null default now()
);

create index if not exists order_status_history_order_idx
  on public.order_status_history (order_id, created_at desc);

alter table public.order_status_history enable row level security;
-- No policies — service-role only.

-- ============================================================
-- Phase 10: delivery fees, coupons, guest checkout, cancellation
-- ============================================================

-- Delivery fee config + the cancellation window, stored as more
-- site_settings rows (same public-read/service-role-write table already
-- used for social links) rather than a bespoke table for three scalars.
insert into public.site_settings (key, value) values
  ('delivery_mode', 'always_free'),
  ('delivery_threshold', '25.00'),
  ('delivery_flat_fee', '2.00'),
  ('order_cancellation_window_minutes', '30')
on conflict (key) do nothing;

-- Coupons. code_lower backs case-insensitive lookup/uniqueness (checkout
-- validates whatever case the customer typed). No RLS policies at all —
-- validation and redemption both happen server-side via the service role
-- (see /api/coupons/apply and /api/checkout), so there's no anon/customer
-- access path to gate.
create table if not exists public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null,
  code_lower text generated always as (lower(code)) stored,
  discount_type text not null check (discount_type in ('percentage', 'fixed')),
  discount_value numeric(10, 2) not null check (discount_value > 0),
  expires_at timestamptz,
  usage_limit integer,
  redemption_count integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (code_lower)
);

alter table public.coupons enable row level security;
-- No policies — service-role only.

-- Orders: delivery fee / discount / final charged total, coupon actually
-- used (snapshot — a coupon can change or be deleted after the order),
-- guest checkout (nullable user_id + the email a guest checked out with),
-- and cancellation bookkeeping. `total` is what was actually charged to the
-- payment provider; `subtotal` keeps meaning "sum of line items" so
-- existing dashboard/report math isn't silently redefined by this
-- migration — call sites are updated in this same change to read `total`
-- for revenue instead.
alter table public.orders add column if not exists delivery_fee numeric(10, 2) not null default 0;
alter table public.orders add column if not exists discount_amount numeric(10, 2) not null default 0;
alter table public.orders add column if not exists coupon_code text;
alter table public.orders add column if not exists total numeric(10, 2);
update public.orders set total = subtotal where total is null;
alter table public.orders alter column total set not null;

alter table public.orders alter column user_id drop not null;
alter table public.orders add column if not exists guest_email text;
alter table public.orders drop constraint if exists orders_user_or_guest_check;
alter table public.orders add constraint orders_user_or_guest_check
  check (user_id is not null or guest_email is not null);

alter table public.orders add column if not exists cancelled_at timestamptz;
alter table public.orders add column if not exists cancellation_reason text;
-- 'customer' or an admin's email — who actually cancelled it.
alter table public.orders add column if not exists cancelled_by text;

-- The existing "Users insert/read their own orders" policies (auth.uid() =
-- user_id) still work unchanged for the logged-in flow. Guest orders have
-- no auth.uid() at all, so they're written via the service role from
-- /api/checkout, same as the stock-decrement/notification writes already
-- there — no new policy needed for guests.
--
-- Customer self-cancellation needs an UPDATE policy that didn't exist
-- before (customers could only ever insert/read). Scoped tightly: only the
-- order's own owner, only flipping status to 'cancelled', only while
-- pending/processing. The time-window check happens in the API route
-- (reading the configurable minutes from site_settings isn't expressible
-- here without another round trip), so the route is the real gate — this
-- policy is a floor, not the only check.
drop policy if exists "Users cancel their own pending orders" on public.orders;
create policy "Users cancel their own pending orders"
  on public.orders
  for update
  using (auth.uid() = user_id and status in ('pending', 'processing'))
  with check (auth.uid() = user_id and status = 'cancelled');

-- ============================================================
-- Phase 11: product-level discount price
-- ============================================================

-- Optional sale price. Null = no discount, storefront shows the regular
-- price exactly as before. When set, it must be strictly lower than price
-- — enforced here AND in the admin API routes (belt and suspenders, since
-- the admin routes are the only write path but a constraint costs nothing
-- and catches any future write path that forgets to check).
alter table public.products add column if not exists discount_price numeric(10, 2);

alter table public.products drop constraint if exists products_discount_price_check;
alter table public.products add constraint products_discount_price_check
  check (discount_price is null or discount_price < price);

-- ============================================================
-- Mandatory post-signup profile step (name, gender, age range)
-- ============================================================
-- Nullable at the DB level — enforcement that these are required lives in
-- the /complete-profile flow (redirected to right after signup), not here.
alter table public.customer_profiles add column if not exists full_name text;
alter table public.customer_profiles add column if not exists gender text;

alter table public.customer_profiles drop constraint if exists customer_profiles_gender_check;
alter table public.customer_profiles add constraint customer_profiles_gender_check
  check (gender is null or gender in ('male', 'female'));

-- ============================================================
-- Segment-targeted coupon eligibility
-- ============================================================
-- 'anyone' (default, existing behaviour) | 'first_order' (only customers/
-- guests with zero prior orders) | 'inactive' (no order in the last
-- inactive_days days — a customer who has never ordered also counts as
-- inactive). Enforced server-side in src/lib/coupons.ts at both preview
-- (/api/coupons/apply) and redemption (/api/checkout) time — never trust a
-- client-reported "I qualify".
alter table public.coupons add column if not exists eligibility text not null default 'anyone';
alter table public.coupons drop constraint if exists coupons_eligibility_check;
alter table public.coupons add constraint coupons_eligibility_check
  check (eligibility in ('anyone', 'first_order', 'inactive'));

alter table public.coupons add column if not exists inactive_days integer;
alter table public.coupons drop constraint if exists coupons_inactive_days_check;
alter table public.coupons add constraint coupons_inactive_days_check
  check (inactive_days is null or inactive_days > 0);

-- ============================================================
-- AI pet-care chat assistant
-- ============================================================
-- One conversation belongs to EITHER a logged-in customer (user_id) OR a
-- guest browser session (guest_session_id — a random id held in an httpOnly
-- session cookie, see src/lib/chat/identity.ts). Guests have no Supabase
-- session, so RLS can't identify them: guest rows are only ever read or
-- written by /api/chat through the service role, after matching the cookie.
-- Logged-in customers' history is read through their own session, so the
-- policies below are what keep one customer out of another's chats.
create table if not exists public.chat_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete cascade,
  guest_session_id text,
  locale text not null default 'en',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint chat_conversations_owner_check
    check ((user_id is not null) <> (guest_session_id is not null))
);

create index if not exists chat_conversations_user_idx
  on public.chat_conversations (user_id, updated_at desc);
create index if not exists chat_conversations_guest_idx
  on public.chat_conversations (guest_session_id, updated_at desc);
create index if not exists chat_conversations_updated_idx
  on public.chat_conversations (updated_at desc);

-- image_paths are object paths in the private chat-images bucket (never
-- URLs — those are short-lived signed URLs minted per request).
-- product_slugs are the products the assistant showed as cards; cards are
-- re-rendered from the live products table, so price/stock are never stale.
create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.chat_conversations (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null default '',
  image_paths text[] not null default '{}',
  product_slugs text[] not null default '{}',
  created_at timestamptz not null default now()
);

create index if not exists chat_messages_conversation_idx
  on public.chat_messages (conversation_id, created_at);
-- Daily/monthly usage counts and the global daily cap.
create index if not exists chat_messages_created_idx
  on public.chat_messages (created_at) where role = 'user';

alter table public.chat_conversations enable row level security;
alter table public.chat_messages enable row level security;

-- Read-only for customers, and only their own. No insert/update/delete
-- policies: every write goes through /api/chat with the service role, after
-- rate limiting, the kill switch and input validation.
drop policy if exists "Customers read their own chat conversations" on public.chat_conversations;
create policy "Customers read their own chat conversations"
  on public.chat_conversations
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Customers read their own chat messages" on public.chat_messages;
create policy "Customers read their own chat messages"
  on public.chat_messages
  for select
  to authenticated
  using (
    exists (
      select 1 from public.chat_conversations c
      where c.id = conversation_id and c.user_id = auth.uid()
    )
  );

-- PRIVATE bucket for customer chat photos: no public URL ever works. The
-- server uploads with the service role and hands out 10-minute signed URLs
-- only after checking the conversation belongs to the caller. Objects live
-- under '<user uuid>/...' or 'guest/<session id>/...'. The policy lets a
-- logged-in customer read only their own folder directly; nothing grants
-- anon access, and no insert/update/delete policy exists at all.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('chat-images', 'chat-images', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Customers read their own chat images" on storage.objects;
create policy "Customers read their own chat images"
  on storage.objects
  for select
  to authenticated
  using (bucket_id = 'chat-images' and (storage.foldername(name))[1] = auth.uid()::text);

-- Admin-controlled switches (Admin -> Settings). 'true'/'false' and a
-- whole number of customer messages per day across the whole store.
insert into public.site_settings (key, value) values
  ('ai_chat_enabled', 'true'),
  ('ai_chat_daily_cap', '500')
on conflict (key) do nothing;

-- Privacy policy: append an AI chat section to the existing row. Guarded
-- by the heading text so re-running schema.sql never adds it twice, and it
-- appends rather than replaces, so anything an admin already edited stays.
update public.legal_pages
set body_en = body_en || E'\n\n7. AI Chat Assistant\n\nOur website offers an AI pet-care assistant. When you use it, the messages you type and any photos you attach are sent to our AI provider, [AI PROVIDER NAME, e.g. Anthropic, PBC], to generate a reply. The assistant is not a veterinarian and its answers are not veterinary advice.\n\nWe store your chat messages and photos so you can see your conversation again and so we can review the service for quality and safety. The assistant is available only to customers who are logged in, and your chats are linked to your account. When you add a product to your cart from a chat, we record that so we can see whether the assistant's suggestions lead to orders. Photos are kept in private storage and are never publicly accessible.\n\nWe keep chat data for [RETENTION PERIOD, e.g. 12 months], after which it is deleted. You can ask us to delete your chats at any time by contacting [CONTACT EMAIL]. [Describe whether the AI provider retains or uses data for training, per your agreement with them.]\n\n[PLACEHOLDER — have this section reviewed by a lawyer before launch.]',
    updated_at = now()
where slug = 'privacy-policy'
  and body_en not like '%AI Chat Assistant%';

-- ============================================================
-- AI chat: token usage + sales attribution
-- ============================================================

-- Tokens each assistant reply used, summed over its product-search rounds
-- (customer messages stay 0). output_tokens includes the model's hidden
-- thinking, so these match what the API bills.
alter table public.chat_messages add column if not exists input_tokens integer not null default 0;
alter table public.chat_messages add column if not exists output_tokens integer not null default 0;
alter table public.chat_messages add column if not exists cache_read_tokens integer not null default 0;
alter table public.chat_messages add column if not exists cache_write_tokens integer not null default 0;

-- One row per (order, product) where the customer had added that product
-- to their cart from a chat product card (see chat_cart_adds) within 7 days
-- before the order. Products the chat only mentioned, then bought from the
-- shop, don't count. Written by /api/checkout with the service role; RLS on
-- with no policies, so only the admin panel (service role) can read it.
create table if not exists public.chat_sales (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  conversation_id uuid not null references public.chat_conversations (id) on delete cascade,
  product_slug text not null,
  quantity integer not null check (quantity > 0),
  revenue numeric(10, 2) not null,
  added_to_cart_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique (order_id, product_slug)
);

-- Databases that created chat_sales before the add-to-cart rule have the
-- old column name.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'chat_sales' and column_name = 'recommended_at'
  ) then
    alter table public.chat_sales rename column recommended_at to added_to_cart_at;
  end if;
end $$;

-- Every "Add to cart" click on a chat product card, recorded by
-- /api/chat/cart-add after checking the conversation is the customer's and
-- that it really showed that product. Service role only (RLS, no policies).
create table if not exists public.chat_cart_adds (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  conversation_id uuid not null references public.chat_conversations (id) on delete cascade,
  product_slug text not null,
  created_at timestamptz not null default now()
);

create index if not exists chat_cart_adds_user_idx on public.chat_cart_adds (user_id, created_at desc);

alter table public.chat_cart_adds enable row level security;

create index if not exists chat_sales_conversation_idx on public.chat_sales (conversation_id);
create index if not exists chat_sales_created_idx on public.chat_sales (created_at desc);

alter table public.chat_sales enable row level security;

-- Totals for the admin AI Chats page, computed in the database (summing
-- rows in the app would silently cap at PostgREST's 1000-row limit).
-- Chat sales exclude cancelled orders. security_invoker keeps the base
-- tables' RLS in force, and anon/authenticated lose access outright: only
-- the admin panel's service role reads these.
create or replace view public.chat_conversation_stats
with (security_invoker = true) as
select
  c.id as conversation_id,
  coalesce(m.message_count, 0)::int as message_count,
  coalesce(m.input_tokens, 0)::bigint as input_tokens,
  coalesce(m.output_tokens, 0)::bigint as output_tokens,
  coalesce(m.cache_read_tokens, 0)::bigint as cache_read_tokens,
  coalesce(m.cache_write_tokens, 0)::bigint as cache_write_tokens,
  coalesce(s.order_count, 0)::int as sale_order_count,
  coalesce(s.revenue, 0)::numeric(10, 2) as sale_revenue
from public.chat_conversations c
left join (
  select conversation_id,
    count(*) as message_count,
    sum(input_tokens) as input_tokens,
    sum(output_tokens) as output_tokens,
    sum(cache_read_tokens) as cache_read_tokens,
    sum(cache_write_tokens) as cache_write_tokens
  from public.chat_messages
  group by conversation_id
) m on m.conversation_id = c.id
left join (
  select cs.conversation_id, count(distinct cs.order_id) as order_count, sum(cs.revenue) as revenue
  from public.chat_sales cs
  join public.orders o on o.id = cs.order_id
  where o.status <> 'cancelled'
  group by cs.conversation_id
) s on s.conversation_id = c.id;

revoke all on public.chat_conversation_stats from anon, authenticated;

create or replace function public.chat_usage_since(since timestamptz)
returns table (input_tokens bigint, output_tokens bigint, cache_read_tokens bigint, cache_write_tokens bigint)
language sql stable security invoker set search_path = public as $$
  select coalesce(sum(input_tokens), 0)::bigint, coalesce(sum(output_tokens), 0)::bigint,
         coalesce(sum(cache_read_tokens), 0)::bigint, coalesce(sum(cache_write_tokens), 0)::bigint
  from public.chat_messages
  where created_at >= since;
$$;

create or replace function public.chat_sales_since(since timestamptz)
returns table (order_count bigint, item_count bigint, revenue numeric)
language sql stable security invoker set search_path = public as $$
  select count(distinct cs.order_id)::bigint, coalesce(sum(cs.quantity), 0)::bigint, coalesce(sum(cs.revenue), 0)
  from public.chat_sales cs
  join public.orders o on o.id = cs.order_id
  where cs.created_at >= since and o.status <> 'cancelled';
$$;

revoke execute on function public.chat_usage_since(timestamptz) from public, anon, authenticated;
revoke execute on function public.chat_sales_since(timestamptz) from public, anon, authenticated;

-- ============================================================
-- Saved delivery address (checkout prefill)
-- ============================================================

-- One saved address per customer, written only when they tick "Save this
-- address" at checkout (after the order succeeds) and read back to prefill
-- the next checkout. Covered by the existing "Users manage their own
-- profile" policy: a customer can only read or write their own row.
alter table public.customer_profiles add column if not exists saved_phone text;
alter table public.customer_profiles add column if not exists saved_address text;
alter table public.customer_profiles add column if not exists saved_city text;
