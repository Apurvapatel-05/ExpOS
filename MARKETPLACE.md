# ExpOS marketplace

The React app uses one Supabase project for Auth, PostgreSQL, Storage and Realtime. The optional Python service supplies the existing synthetic charts. The World Bank panel on Global Markets requests annual indicators NE.EXP.GNFS.CD and NE.IMP.GNFS.CD directly from the World Bank API. Each shows its own observation year in current USD. Missing data shows as unavailable. Demo chart values never determine marketplace prices, stock or transactions.

## Local accounts without Supabase

Run Vite with both VITE_SUPABASE variables unset and open http://127.0.0.1:5173/register. Choose an email and a password of at least eight characters, then complete your company, country and role. Use the same origin for sign-in. The local service stores the account and marketplace in .expos-local under the project root. Keep this directory private and run one local development server per database. A seven-day HTTP-only cookie maintains the session. Local accounts skip email verification and do not transfer to Supabase. Local updates poll every four seconds. Use Supabase for shared deployments.

The Vite middleware in frontend/local-market.mjs reuses the PostgreSQL schema bootstrap in frontend/postgres-schema.mjs and the marketplace migration. Run node account-test.mjs from frontend with Edge installed and the Vite variables unset to test against .expos-auth-test. The test checks the inherited font stack, registration, profile creation, reload, logout, wrong passwords and sign-in.

## First project

1. Start with a fresh development Supabase project. The migration creates tables and bucket IDs and assumes the standard auth and storage schemas and supabase_realtime publication. Review name collisions before applying it to an existing project. Back up any existing data. No SQLite users, credentials, products or orders are imported.
2. Run the complete [migration](supabase/migrations/202612290001_market.sql) once in the Supabase SQL editor as the database owner. Alternatively link the Supabase CLI to the intended project and run `supabase db push` from the repository root. Use one method per environment. Check that the publication includes the eleven application tables other than audit. Keep public schema access enabled in the Data API. The trade function performs writes and RLS limits reads.
3. Enable email/password signup and **Confirm email**. Configure an SMTP sender you control for non-test delivery. Set Site URL to the intended application origin. Allow the exact redirect URLs `http://localhost:5173/app`, `http://127.0.0.1:5173/app` and `https://expos-seven.vercel.app/app` as appropriate. Add exact preview URLs only for deployments you trust. The default confirmation template must retain its confirmation link.
4. Copy `frontend/.env.example` to `frontend/.env.local`. Set VITE_SUPABASE_URL to the project's HTTPS URL and VITE_SUPABASE_PUBLISHABLE_KEY to its publishable key. Never put the database password, secret key or service role key in a Vite variable. Restart Vite after configuring keys. The root .env.example belongs to the older Python prototype.
5. Verify the catalog bucket is public and limited to JPEG, PNG and WebP up to 5 MiB each. The private bucket accepts the same formats and PDF up to 10 MiB. Ensure project limits allow these sizes. Catalog URLs remain public after archiving. Upload confidential material only through Profile or Messages.
6. Register, confirm the emailed link and finish the company form. The business role is picked once, after verification. Apply both migrations in timestamp order. The second migration adds invitation-only administrator access without replacing a user's trading role.

### Administrator invitations

A trusted database owner can invite a specific email in the Supabase SQL editor. Confirm the intended recipient before running this statement and share the returned code privately.

```sql
insert into public.admin_invitations(email) values(lower('REPLACE_WITH_APPROVED_EMAIL'))
returning code, expires_at;
```

New users choose Admin > Create admin account, enter their invited email, code and password, verify their mailbox and accept the invitation. Existing users sign in under Admin with their existing credentials. The verified email must match the invitation. Invitations expire in 24 hours and are consumed once. To revoke an outstanding invitation, delete its admin_invitations row. To revoke an accepted grant, delete the corresponding admin_access row. Legacy users with businesses.role = 'admin' retain their original access. The invitation flow requires hosted Supabase. Administrators cannot review their own documents.
 Editing the business profile resets verification. A supplier may list before approval. The marketplace provides a verified-only filter.

## Local development and deployment

Use Node 24 and Python 3.11+ with a virtual environment. From the repository root on Windows run the following in PowerShell.

```powershell
npm.cmd ci --prefix frontend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt uvicorn
.\.venv\Scripts\python.exe -m uvicorn api.index:app --host 127.0.0.1 --port 8000
```

In a second terminal run `npm.cmd run dev --prefix frontend` and open http://localhost:5173. Alternatively use start.bat after installation. Use api.index for the two chart endpoints. Running backend.main directly exposes legacy demonstration routes.

For Vercel, use the repository root and the included vercel.json. Set both VITE variables in project settings for each target environment before building. Use separate staging and production databases. The install command needs development dependencies for Vite. Include api/index.py, backend Python sources, requirements.txt and the frontend lockfile. Run the staging checks below before promoting the build. Verify /app and /messages survive a hard refresh, /api/trade and /api/analytics return JSON and /api/products returns 404. Roll back a release by restoring the previous compatible deployment and database backup if required.

## Trading behavior

- Each listing has one supplier. The cart keeps quantities and saved flags in the database. Open a cart item to change its quantity or order it. Checkout is per listing. Price filters use nominal units, so choose a single currency for comparisons.
- Messages belong to one product and buyer pair. A foreground session sends a heartbeat every 45 seconds. Online recently means a heartbeat in the last 90 seconds. Messages receive a read timestamp when their conversation is visible. Realtime refreshes the workspace, with a one-minute fallback.
- An RFQ establishes quantity, destination and specifications. Negotiate via chat. A new quotation supersedes the previous one. Rejecting a quotation leaves the request open for another offer. Acceptance reserves inventory and creates the order in one database transaction. A product edit requires a new offer. Dates are checked against the database date.
- Stock is available inventory. A pending order already reserves units. A supplier rejection or buyer cancellation while pending restores units exactly once. The supplier confirms, starts processing, enters a carrier and tracking reference when shipping, then records delivery. The buyer marks delivery complete. Tracking is supplier-reported. Download summary exports a JSON record including agreed terms.
- Sandbox payments record a simulation only. No card data, settlement, currency conversion, taxes or live carrier events are involved. Totals equal the agreed unit price times quantity. FOB, CIF and EXW are recorded terms. Specify named ports, freight and other obligations explicitly in RFQ requirements.
- The server limits successful RPC calls per user to 90 per minute and logs actor, operation, target and time in audit. Configure Auth throttling, CAPTCHA, storage quotas, abuse monitoring and upload scanning before public rollout. Failed requests and file uploads are outside that RPC counter. Use provider logs for failed attempts. Treat attachments as untrusted. The initial implementation refreshes accessible rows in pages of 500 and filters in the browser. Load-test before scaling and plan storage retention, orphan cleanup and backups.

## Verification

From frontend run `npm test`, `npm run test:race`, `npm run test:browser`, `npm run lint` and `npm run build`. The fast test uses PGlite. The race test starts disposable PostgreSQL on port 55489 and queues two seven-unit orders against ten available units. The browser test includes the race and uses installed Microsoft Edge, two isolated contexts and Vite on port 55220. It intercepts test Auth, PostgREST and WebSocket traffic locally and executes real SQL against the temporary database. It does not verify hosted services. The fixture creates mock Supabase schemas solely in disposable databases. Never run fixture.mjs against a project.

### Staging acceptance checklist

1. In two independent browser profiles sign up with separate supplier and buyer mailboxes. Verify an unconfirmed user cannot trade. Follow each email in the correct profile. Check sign-out, sign-in and persistence after refresh.
2. Submit a supplier PDF. Verify the buyer cannot download it. Approve it from a separate admin session and confirm the verified filter. Publish a listing with two images, MOQ 2, stock 10 and USD 5. Verify search, filters, gallery, business profile, save and cart. Attempt an edit as another supplier and confirm it fails.
3. Open Contact supplier. Exchange messages and a PDF, leave the inbox, check unread counts, reopen it and check receipts without refreshing. Confirm a third account sees no thread, message, private file or order. Check database policies with real user sessions, never a service key.
4. Request three units, reject one offer, revise another to USD 4 CIF and accept once. Verify USD 12, stock 7 and the immutable summary. Retry acceptance from another tab and check for one order. Confirm, simulate payment, process, ship with a test reference, record delivery and complete. Observe both dashboards after each change.
5. Try fixed orders of 0, 1, fractional and excess quantities. Submit a valid three-unit order with a forged client price and verify USD 15. Retry the same token, try an invalid status jump, cancel or reject the pending order and confirm stock returns once. Race two buyers for the last stock. Verify a stale listing editor cannot overwrite a reservation. Archive the listing and confirm it disappears for buyers.
6. Check the World Bank panel with network access and with requests blocked. Check mobile navigation, private uploads, email redirect settings and both themes on the deployed preview.

## File map

- frontend/src/main.jsx, App.jsx, Workspace.jsx and Workspace.css contain the application entry point, shared branding and charts, marketplace screens and responsive styling.
- frontend/package.json and package-lock.json contain dependencies and test commands. frontend/.env.example lists public configuration.
- supabase/migrations/202612290001_market.sql contains tables, policies, storage, publication and transaction logic.
- api/index.py and start.bat select the read-only chart service. README.md links to this guide.
- frontend/fixture.mjs, test.mjs, integration.mjs and browser.mjs contain isolated tests and transport adapters.

