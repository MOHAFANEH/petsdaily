# PetsDaily

E-commerce platform for [PetsDaily](https://petsdailys.com) — pet food, accessories, and grooming in Amman, Jordan. Built by [Wameed Tech](https://wameedtech.com).

Stack: Next.js (App Router) + TypeScript + Tailwind CSS, Supabase (Postgres, Auth, Storage), hosted on Vercel.

## Status

Phase 1 scaffold: project structure, design tokens, bilingual (EN/AR) storefront routing, and an isolated admin route group are in place. Supabase, auth/OTP, payments, and the admin back-office are not wired up yet — see the build brief for the full roadmap.

## Project structure

```
src/
  app/
    (storefront)/[locale]/   customer-facing routes — bilingual, dir=rtl aware
    admin/                   isolated back-office surface — own root layout & auth context
  components/                shared UI
  lib/                       i18n, supabase clients, payment adapters (as they land)
  proxy.ts                   locale-detection redirect (Next.js 16 renamed middleware -> proxy)
public/
.env.example
```

The admin route group is intentionally isolated: its own `<html>`/root layout, own font load, no shared chrome with the storefront. In production it's meant to be served from `admin.petsdailys.com` rather than `/admin` — see "Deploying" below.

## Design tokens

Palette, type pairing, and the signature "bowl-blob" card motif are defined in [`src/app/globals.css`](src/app/globals.css) via Tailwind v4's `@theme`. Colors: `marigold` `#F2A93B`, `pine` `#1F4B3F`, `coral` `#E8613C`, `mist` `#CFE8E4`, `cloud` `#F3F5F0`, `ink` `#20231F`. Fonts: Baloo 2 / Baloo Bhaijaan 2 (display) and Plus Jakarta Sans / IBM Plex Sans Arabic (body).

> Custom global CSS rules (e.g. the `body` reset) live inside `@layer base`/`@layer components` — not bare, unlayered CSS — so they don't silently out-rank Tailwind's `@layer utilities` classes on cascade layers. Keep any future hand-written CSS in a layer for the same reason.

## Local setup

Requires Node.js 20.9+.

```bash
npm install
cp .env.example .env.local   # fill in as each phase's services come online
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000) — it redirects to `/en` or `/ar` based on your browser's language.

## Deploying

Push to GitHub and import the repo into Vercel. Every branch push gets its own preview URL — use that to walk PetsDaily through progress before launch. Once approved, point `petsdailys.com` at the production deployment.

For the admin panel's `admin.petsdailys.com` subdomain: add the subdomain in Vercel's domain settings pointing at the same project, and add a rewrite/redirect (or a proxy rule) so `admin.petsdailys.com/*` maps to `/admin/*` — not yet configured, since there's no production domain to attach it to.

## Client handover (to fill in as later phases land)

- **Admin panel login:** TBD — lands with Phase 5 (admin auth + product CRUD).
- **Editing products/prices/categories:** via the admin panel once built; no direct database access needed.
- **Editing social media links:** via the admin panel's settings page (Phase 5).
- **Hosting/domain access:** Vercel project + GitHub repo ownership to be transferred/shared with PetsDaily per the proposal.
