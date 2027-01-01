# FarmPilot v1.0 — Complete Starter Release

FarmPilot is a static public marketing website plus an authenticated poultry-farm workspace for broiler and layer operations.

## Included
- Public pages: Home, Features, About, Contact, Privacy, Terms, 404
- SEO foundations: unique titles/descriptions, canonical placeholders, Open Graph/Twitter metadata, JSON-LD, sitemap, robots
- App: sign up/sign in, farm creation/switching, dashboard, flocks, inventory, egg production, sales, expenses, reports and CSV export
- Supabase Auth + PostgreSQL schema + Row Level Security tenant isolation
- Responsive layout, light/dark mode, Chart.js visualization
- Vercel headers configuration

## Technology
HTML5, CSS, vanilla JavaScript, Supabase JS v2 CDN, Supabase Auth, PostgreSQL, RLS, Chart.js, Vercel.

## 1. Configure Supabase
1. Create a Supabase project.
2. Open SQL Editor and run `supabase/schema.sql`.
3. Open `app/js/config.js`.
4. Replace `https://YOUR-PROJECT.supabase.co` with your Project URL.
5. Replace the key placeholder with your Supabase **publishable key** (preferred) or legacy anon key.
6. Never place a `service_role` or secret key in browser code.
7. In Supabase Auth settings, configure your Site URL and allowed redirect URLs for your deployed domain and local development URL.
8. Decide whether email confirmation is enabled. If enabled, users must confirm their email before signing in.

## 2. Run locally
Because the app uses root-relative paths, serve the project from its root using a local static server, not by double-clicking the HTML file. For example:
- VS Code Live Server, root folder = this project
- Or `python -m http.server 8000` from this folder, then open `http://localhost:8000`

## 3. Deploy to Vercel
1. Push the project folder to a GitHub repository.
2. Import the repository into Vercel as a static site.
3. Use the project root as the Root Directory and no build command is required.
4. Add your production domain and configure Supabase Auth Site URL / redirect allow-list.
5. Replace every `(https://farmpilot-lime.vercel.app/)` placeholder in canonical tags, Open Graph tags, `robots.txt` and `sitemap.xml`.
6. Replace `SUPPORT-EMAIL@example.com` in `contact.html` with your real support address.
7. Replace legal placeholders in Privacy and Terms pages after legal review.

## 4. Important security notes
- RLS policies isolate rows by farm ownership. Do not disable RLS.
- This version assumes one authenticated account owns each farm; it does not yet implement staff invitations, role-based farm teams, or shared farm memberships.
- The `owns_farm` helper is SECURITY INVOKER. Policies must be tested using two separate accounts before launch.
- Public browser keys are expected to be visible. Security depends on RLS and database permissions, not hiding the publishable key.
- Use HTTPS, strong passwords, email confirmation, backups and account recovery settings.
- Do not store highly sensitive personal data in this MVP.

## 5. Current MVP boundaries
- Inventory records are current quantities, not a full stock movement ledger.
- Bird mortality, vaccination, medication schedules, feed conversion ratio, brooding, payroll, supplier management, invoices, staff roles and notifications are not included yet.
- Dashboard/report totals use a bounded recent-record query. They are useful for an MVP overview, not audited accounting statements. Add SQL aggregate functions and pagination for larger deployments.
- Sales total is a generated database column. The client intentionally does not insert it.
- Contact form uses `mailto:` and requires a real support email.
- Legal pages are starter templates and must be reviewed.
- This source package has not been connected to your Supabase project or live-tested against your data. Follow the verification checklist before production use.

## 6. Release verification checklist
- [ ] Configure Supabase URL and publishable key.
- [ ] Run `schema.sql` successfully.
- [ ] Register Account A and create Farm A.
- [ ] Add a flock, inventory item, egg record, sale and expense.
- [ ] Register Account B in a separate browser/private session.
- [ ] Confirm Account B cannot see Account A's farm or records.
- [ ] Test switching between two farms owned by one account.
- [ ] Test invalid inputs, empty states, deletes and sign-out.
- [ ] Check mobile, tablet and desktop layouts.
- [ ] Replace domain and legal placeholders.
- [ ] Run Lighthouse and accessibility checks.
- [ ] Confirm Supabase backups, email settings and recovery process.

## Brand colors
- Forest green: `#14532D`
- Fresh green: `#22C55E`
- Soft green: `#DCFCE7`
- Warm cream: `#FAFAF5`
- White: `#FFFFFF`
- Charcoal: `#1F2937`
- Slate: `#64748B`
- Amber: `#F59E0B`
- Red: `#EF4444`

## Project layout
```
FarmPilot-v1/
  index.html, features.html, about.html, contact.html
  privacy.html, terms.html, 404.html
  robots.txt, sitemap.xml, manifest.webmanifest, vercel.json
  favicon.svg
  assets/css/site.css
  assets/js/site.js
  assets/images/social-preview.svg
  app/index.html
  app/css/app.css
  app/js/config.js
  app/js/app.js
  supabase/schema.sql
  supabase/verification.sql
```
