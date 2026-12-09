# ZENTRIX setup guide

ZENTRIX is a React + Vite + TypeScript storefront for sports equipment. It uses Supabase Auth and PostgreSQL for identity, catalog, customer data, and order records. The initial release does not process payments.

## 1. Technology stack

- React and TypeScript, built with Vite
- Tailwind CSS base and project-specific responsive CSS
- React Router for page navigation
- Supabase Auth and PostgreSQL with Row Level Security (RLS)
- Local product images served from `public/images`
- Vitest and Testing Library for focused UI tests
- CSS transitions with reduced-motion support; no paid animation service

The application dependencies are `react`, `react-dom`, `react-router-dom`, `@supabase/supabase-js`, and `lucide-react`. Development and verification dependencies are `vite`, `@vitejs/plugin-react`, `typescript`, `tailwindcss`, `postcss`, `autoprefixer`, `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, and `@testing-library/user-event`.

## 2. Prerequisites

- Node.js 20.19+ (Node 22 or newer recommended) and npm
- Git
- A Supabase account/project
- A GitHub account with access to `https://github.com/Anandc607/ZENTRIX`

In PowerShell, open the project directory:

```powershell
Set-Location 'C:\Users\ELCOT\Desktop\E-commerce'
node --version
npm --version
```

## 3. Project structure

```text
src/
  components/                  # Shared layout, catalog and feedback UI
  features/
    auth/                      # Session provider and protected routes
    catalog/                   # Supabase catalog queries
  lib/                         # Supabase client and error helpers
  pages/                       # Home, shop, product, account and admin pages
  test/                        # Vitest setup
  types/                       # Supabase database/domain types
supabase/migrations/           # Ordered PostgreSQL schema, policies and functions
images/                        # Original supplied images; retained unchanged
public/images/                 # Vite-served copies used by product records
SETUP.md
```

## 4. Install and run

From the project directory:

```powershell
npm install
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173`). Without Supabase environment values, the application deliberately shows setup guidance and empty/error states instead of fake catalog or account data.

Useful checks:

```powershell
npm run test
npm run build
npm run preview
```

## 5. Create and configure Supabase

1. Create a new Supabase project and save its database password securely.
2. In **Project Settings → API** (or **Data API** in the current dashboard), copy the project URL and the public anon/publishable key.
3. Keep the service-role/secret key private. Never add it to `.env.local`, a Vite variable, source control, or browser code.
4. Open **SQL Editor** and execute the migration files below one at a time, in order. Copy the full contents of each file into a new SQL query and run it. Do not skip earlier migrations.

### SQL execution order

1. `supabase/migrations/0001_foundation.sql`
2. `supabase/migrations/0002_catalog_and_profiles.sql`
3. `supabase/migrations/0003_customer_and_order_tables.sql`
4. `supabase/migrations/0004_row_level_security.sql`
5. `supabase/migrations/0005_customer_functions.sql`

The schema seeds Football, Cricket, and Volleyball initially. It intentionally does not insert example products, prices, sales, ratings, or customers.

## 6. Authentication configuration

In **Authentication → URL Configuration**:

- Set the Site URL to the production Netlify site origin (for example, `https://your-site.netlify.app`).
- Add the production origin and `https://your-site.netlify.app/login` to the redirect URL allow-list. For local development, also allow `http://localhost:5173` and `http://localhost:5173/login`.
- Configure email confirmation according to the project's needs. With confirmation enabled, registration asks the user to confirm by email before signing in.
- If Supabase rate-limits a confirmation email, the registration page provides a resend button after the user waits for the Supabase limit to reset. No local countdown is shown because Supabase does not provide an exact reset time; the resend remains subject to Supabase's server-side limits.
- The app sets the confirmation email redirect to the current site's `/login` route. Supabase must allow that exact URL.

Registration creates a `customer` profile through a database trigger. Cart and wishlist routes require sign-in. Database RLS remains authoritative even if a user edits or bypasses the frontend.

## 7. Environment variables

Edit `.env.local` and replace the example values:

```dotenv
VITE_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_OR_PUBLISHABLE_KEY
```

Restart `npm run dev` after changing environment values. Vite exposes `VITE_*` values to browser code, so only the public key belongs here. The service-role key bypasses RLS and must never be exposed to this frontend.

## 8. Add products and images

The original assets are under `images/`; copies served by Vite are under `public/images/`. The originals are retained. The copied inventory is:

- `public/images/football/football_adidas.png`
- `public/images/football/football_kit.png`
- `public/images/football/football_shoes_adidas.png`
- `public/images/football/football_shoes_nike.png`
- `public/images/football/football_shoes_puma.png`
- `public/images/cricket/cricket_ball.png`
- `public/images/cricket/cricket_bat_ceat.png`
- `public/images/cricket/cricket_bat_mrf.png`
- `public/images/cricket/cricket_bat_ss.png`
- `public/images/cricket/cricket_kit_pack.png`
- `public/images/volleyball/volleyball_mikasa.png`
- `public/images/volleyball/volleyball_shoes.png`
- `public/images/volleyball/football_shoes_adidas.png`

The volleyball-folder `football_shoes_adidas.png` file was checked and is byte-identical to the Football-folder Adidas-shoes file. Do not assign it as a volleyball product image unless it is intentionally replaced with the correct asset. Product filenames are not treated as verified product descriptions.

After admin access is enabled, create a category (or use one of the seeded categories), add a product type under it, and add products with actual names, unique SKUs, accurate prices, stock counts, and descriptions. Use the image path beginning with `/images/`, for example `/images/cricket/cricket_bat_ss.png`. Add alt text through the product image record (the product creation form uses the product name as its initial alt text). There is no Supabase Storage requirement for this initial local-image version.

### Optional starter catalog

The optional `supabase/seeds/001_starter_catalog.sql` script adds one product listing for each matching local image (12 products; the duplicate Volleyball/Football shoe image is excluded). It assigns 100 units to each listing and uses approximate Indian retail prices for comparable products because the exact models are not identified by the images. Review the prices, authenticity, specifications, sizes, and stock before treating these listings as real inventory. To use it, open the file in VS Code, copy its full contents, paste them into a new Supabase SQL Editor query, and run it once.

## 9. Securely configure the first administrator

1. Register the account that should be the administrator.
2. In the Supabase dashboard, open **Authentication → Users** and copy that account's user UUID.
3. In **SQL Editor**, run the following query after replacing the UUID with the verified account ID:

```sql
update public.profiles
set role = 'admin'
where id = 'REPLACE_WITH_AUTH_USER_UUID';
```

4. Confirm one row was updated, then sign out and back in so the frontend reloads the profile role.

Only a trusted project owner should run this SQL. The browser has no role-promotion control. RLS restricts category/product/order administration to admins, while a database trigger prevents customers from changing their role. Admin order controls can change fulfillment status, not payment status.

## 10. Customer and order behavior

- Customers may manage only their own profile fields, addresses, cart, wishlist, and orders.
- Product and category data is read from Supabase; the UI has explicit empty states until actual products are entered.
- Place order creates a database order with status `pending` and payment status `unpaid`, snapshots product/price/address data, and clears that submitted cart.
- No payment is collected, no order is marked paid, and inventory is not decremented/reserved. Stock can change before fulfillment; an admin may cancel an unfulfillable order.
- Customers may submit a product review after an order is marked delivered. Reviews remain hidden until an admin approves them. Product ratings are calculated from approved reviews only.
- Sales statistics count only orders with a verified `paid` state. In this initial release, expected paid sales are zero.

## 11. GitHub workflow (project-scoped, no force push)

The project directory must be its own Git repository. Do not run Git commands from `C:\Users\ELCOT`, which may resolve to a separate parent-level repository and unrelated files.

After implementation is ready, run in the project directory:

```powershell
Set-Location 'C:\Users\ELCOT\Desktop\E-commerce'
git init -b main
git status --short --branch
git remote add origin https://github.com/Anandc607/ZENTRIX.git
git remote -v
git ls-remote --heads origin
```

Review the listed project files and confirm the remote still has no branch before making the first project-only commit:

```powershell
git add .gitignore .env.example SETUP.md index.html package.json package-lock.json postcss.config.js tailwind.config.js tsconfig.json tsconfig.app.json tsconfig.node.json vite.config.ts images public src supabase
git diff --cached --stat
git diff --cached --name-only
git commit -m "Build ZENTRIX sports equipment storefront"
git push -u origin main
```

Do not stage `.env.local`, `node_modules`, `dist`, or files outside this project. If `git ls-remote` shows remote commits/branches or the remote is no longer empty, stop and inspect/reconcile the histories; do not force-push or overwrite remote work. The initial repository was observed empty, but verify again at push time.

## 12. Deployment

Build with `npm run build`; Vite outputs static files to `dist/`. Deploy `dist/` to a static host whose current free tier meets the project's needs (for example, Cloudflare Pages, Netlify, or Vercel). Free-tier terms can change, so check the provider before choosing.

- Set the two `VITE_SUPABASE_*` values in the host's build environment.
- In Netlify, set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in **Project configuration → Environment variables**, then trigger a new deploy. Netlify does not automatically read the local `.env.local` file.
- The `public/_redirects` SPA rule must be included in the deployed `dist` output so routes such as `/login` and `/register` work when opened directly or refreshed.
- Configure SPA fallback/rewrite behavior so deep links such as `/products/...` return `index.html`.
- Add the deployed domain to Supabase Auth redirect URLs.
- Smoke-test sign-in, category/product reads, signed-in cart, unpaid order creation, and admin RLS from separate customer/admin accounts.

Never copy the Supabase service-role key into hosting frontend/build variables.

## 13. Common issues

| Issue | Resolution |
|---|---|
| "Supabase is not configured" or empty storefront | Confirm `.env.local` is in the project root, values are correct, and restart Vite. |
| `Invalid API key` / network error | Re-copy the project URL and public anon/publishable key from the correct Supabase project. |
| Login succeeds but profile is missing | Confirm migration 0002 and its `auth.users` trigger ran; inspect Supabase Auth logs. |
| `cart_items_user_id_fkey` when adding to cart | Run `supabase/seeds/002_backfill_missing_profiles.sql` once in the Supabase SQL Editor, then refresh the site. This adds profiles only for existing auth users that are missing one. |
| RLS denies a query | Verify the correct user is signed in, all migrations ran in order, and the intended policy/function exists. Do not disable RLS to work around it. |
| Admin dashboard redirects away | Confirm the signed-in account's `profiles.role` is `admin`, then sign out/in and inspect the SQL update result. |
| Product cannot be added | Create its product type first, check that it belongs to the selected category, and use unique SKU/slug values. |
| Category/type deletion fails | Reassign or remove dependent products/types first; foreign keys intentionally prevent orphaned catalog data. |
| Image is broken | Confirm the file exists under `public/images`, and the database path starts with `/images/` and matches exact filename case. |
| Order submission fails | Add a saved address, ensure cart items are active/in stock, and verify migration 0005 was applied. |
| Deep link returns 404 after deployment | Configure the hosting provider's SPA fallback to serve `index.html`. |
| Git shows files outside the project | Stop; return to `C:\Users\ELCOT\Desktop\E-commerce` and verify the project-local `.git` before staging. |

## 14. Future Razorpay integration (not implemented)

Add a trusted server-side layer (for example, a Supabase Edge Function) that creates Razorpay orders using a secret stored only in server-side secrets. Keep payment creation separate from the existing unpaid order record. After verified server-side signature/webhook confirmation, update payment state using a privileged, narrowly scoped function; never trust a client redirect as proof of payment. Coordinate stock reservation/decrement and payment confirmation transactionally, handle duplicate webhooks idempotently, record provider order/payment references, verify webhook signatures, and define cancellation/refund reconciliation. Do not collect card/banking details in the ZENTRIX frontend.
