# Little Library

Live website: https://gopireddy590.github.io/bookmark-library/

Repository: https://github.com/GopiReddy590/bookmark-library

GitHub Pages publishes the `main` branch from `/(root)`. New pushes to `main` automatically update the site. Set Supabase Authentication → URL Configuration → Site URL to the live website URL above. Admin login is available at https://gopireddy590.github.io/bookmark-library/login.html.

A responsive, public bookmark collection with a private curator workspace. Plain HTML, CSS and JavaScript; Supabase provides the database, authentication and authorization. No build step or backend server is required. Includes a clearly labeled, read-only sample collection until Supabase is configured.

## Run locally

Open `index.html` through an HTTP server (ES modules need HTTP). If Node is available, run `npm start` and visit http://127.0.0.1:4173. Node is only a development convenience; it is not used in production. To run the optional checks, run `npm ci` then `npm test`. PGlite is a development-only dependency that executes the actual SQL in local PostgreSQL WASM; it is never loaded by the website. Tests cover public/non-admin/admin policies, draft visibility, database CRUD, hierarchy constraints, atomic ordering, search, sorting, URL safety and escaping.

## Connect Supabase

**Where to find the two config values:** open [Supabase Dashboard](https://supabase.com/dashboard), select your project, then click **Connect** at the top to copy the **Project URL** (`https://YOUR-PROJECT.supabase.co`). Find the **Publishable key** (`sb_publishable_...`) in **Project Settings → API Keys → Publishable and secret API keys**. The Connect dialog may also show the publishable key. See [Supabase's API key guide](https://supabase.com/docs/guides/getting-started/api-keys).

Paste them into **js/config.js** (the filename is `config.js`):

```js
export const SUPABASE_URL = 'https://YOUR-PROJECT.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_YOUR_KEY';
```

Keep the existing variable name `SUPABASE_ANON_KEY`; it accepts the newer publishable key as well. Do not paste a `sb_secret_...` or service-role key. GitHub Actions secrets are not needed for these public frontend settings.

1. Create a free Supabase project. In its SQL Editor, run **database/schema.sql**, then **database/policies.sql**, in that order. These are initial setup scripts for an empty database, not repeatable migrations.
2. In Authentication → Providers → Email, disable **Allow new users to sign up**. Create your admin user from the Dashboard's Authentication → Users section. Set a strong password and ensure the email is confirmed. The site deliberately has no registration or public password-reset flow. Manage account recovery in the Supabase Dashboard.
3. Copy that user's UUID and run this in the SQL Editor:

   ```sql
   insert into public.admin_users(user_id) values ('YOUR-ADMIN-USER-UUID');
   ```

   Only insert the intended admin. No browser role has access to this table. To revoke an admin, delete their row using the SQL Editor.
4. Edit **js/config.js** with the project's URL and **publishable key** (or legacy `anon` key) from Supabase project settings. These are intentionally public. **Never use a secret or service-role key.** Once configured, the sample library is replaced by live data, including an empty state for a new database.
5. Set your Auth Site URL to the deployed library's URL, e.g. `https://YOUR-USERNAME.github.io/YOUR-REPOSITORY/`. Password login uses no redirect callback.
6. Open `login.html` and sign in. Create categories and folders, then add bookmarks. Published items become visible to visitors on their next page load. The public page also displays management controls to an authenticated admin.

The Supabase 2.89.0 browser client is bundled locally in `assets/vendor/` and loaded only when configured; there is no runtime JavaScript CDN dependency. Google Fonts is optional; system fonts are the fallback. Live bookmark favicons use Google's favicon service and fall back to a letter if loading fails. Sample cards use local lettermarks. Live browsing and authentication require network access; this is not an offline app.

## How the library works

- Public browsing: title/URL/description search, category filters, nested folder navigation (includes descendants), curator favorites, recent ordering, alphabetical/oldest/newest sorting, and persistent grid/list preference.
- Appearance: the sun/moon button changes between light and dark mode on the library and login page. The first visit follows the device's appearance. An explicit choice is stored in this browser and applied before page paint, including on navigation and reload.
- Admin: create, edit, delete, publish/unpublish bookmarks, categories and folders; favorite bookmarks; move bookmarks using their category/folder fields; move a folder within its category using its parent field. Folder paths appear in selection menus. Category/folder management uses up/down controls to reorder siblings atomically.
- Folder category is intentionally fixed once created to preserve descendant relationships. To reorganize across categories, create a destination folder, move bookmarks, then remove the old folder.
- Deleting a category deletes its folders and bookmarks. Deleting a folder deletes descendant folders and moves their bookmarks to the category root. Confirmation dialogs explain this before deletion.
- Unpublishing a category hides its content; unpublishing a folder hides that folder and all descendants. An admin can still see and edit drafts. Re-publishing restores visibility without editing descendants.
- Recent view sorts all bookmarks from newest to oldest, rather than applying an arbitrary date cutoff. Favorites are the curator's recommendations, shared by all visitors.

## Security model

`admin_users` is an allowlist tied to `auth.users`. It has RLS enabled, no browser privileges and no client policies. Membership is maintained exclusively through trusted database administration. `is_admin()` checks the authenticated user against that allowlist; user-editable metadata is never trusted.

All content tables have RLS. Anonymous visitors and authenticated non-admins can only SELECT published content whose category and folder ancestors are public. Only allowlisted admins can INSERT, UPDATE or DELETE. Public registration being disabled is an additional account-management control; the allowlist and RLS remain the write-security boundary even if another user exists.

Security-definer helpers have a fixed empty search path, explicit execution grants, and return only authorization/publication booleans. Reordering uses an invoker-rights RPC that checks admin membership and retains RLS. Database triggers reject folder cycles and mismatched bookmark/category assignments. HTML is escaped and only HTTP(S) bookmark links render as clickable URLs. External tabs use `noopener noreferrer`. No frontend control is treated as authorization.

Policies follow [Supabase RLS guidance](https://supabase.com/docs/guides/database/postgres/row-level-security). Supabase is the production backend; verify the policies on your configured project before sharing it.

## Deploy to GitHub Pages (free)

1. Put these files at the root of a GitHub repository and commit them, including `.nojekyll` and your public Supabase configuration.
2. In repository **Settings → Pages**, select **Deploy from a branch**, your main branch, and **/(root)**. Save.
3. Open the URL GitHub provides after deployment, typically `https://USERNAME.github.io/REPOSITORY/`.
4. Complete the Supabase Auth Site URL setting above. Verify public browsing in an incognito window and login in your normal window.

Every app link, module and asset path is relative, supporting repository subpaths without a router or rewrite rules. Each page (`index.html`, `login.html`, `admin.html`) is a real file. No workflow, paid service or Node deployment is needed. Do not publish local screenshots or test output unnecessarily.

## Verification checklist for your Supabase project

The automated local suite does not substitute for testing a live project's database policies. No database credentials are bundled.

- In an incognito window: published content loads; drafts and content under unpublished ancestors are absent; admin.html redirects to login; no management controls appear.
- Using the public key in a REST client, attempt POST, PATCH and DELETE on each content table without a JWT: all writes must fail. Attempts to write `admin_users` must fail too.
- Sign in with a non-allowlisted test account created through the Dashboard: public reads work, admin access and writes fail. A non-admin cannot grant itself membership through REST or RPC.
- Sign in as the allowlisted admin: test every CRUD form, favorite/publish toggles, nested folder creation/moves, category/folder reordering, and sign out. Verify a second public browser sees only published items after reloading.
- Try assigning a bookmark to a folder in a different category, creating a folder cycle, and reordering unrelated folders directly through the API: database validation must reject these.
- Check 320, 360, 375, 390, 414, 430, 768 and 1024px layouts. Mobile has a bottom nav, scrolling category strip, and no sidebar. At 320px, cards switch to one column.

## Files

`index.html` public library · `login.html` admin login · `admin.html` protected management entry · `css/style.css` responsive styles · `js/` UI, data, auth and shared helpers · `database/` initial schema and policies · `tests/` local checks and optional server.

Lucide SVG path subset is used under the ISC license; see `assets/LUCIDE-LICENSE.txt`.

## Implementation validation

The 15 local automated checks passed, including execution of the actual schema and policies in PGlite with anonymous, authenticated non-admin and allowlisted admin roles. Browser checks verified search, favorites, category/folder navigation, sorting, view switching, empty states, and the anonymous admin redirect. All requested widths (320, 360, 375, 390, 414, 430, 768 and 1024px) were checked for page overflow; mobile buttons met the 44px minimum height. Live Supabase password login and GitHub Pages deployment are not verified until the project/account configuration is supplied. The local PostgreSQL tests simulate the Supabase auth role contract; they do not exercise Supabase's hosted Auth or REST services.

The light/dark redesign was also checked at every listed width and 1440px with no page overflow in either theme. Theme switching, reload persistence, library-to-login navigation, the 320px login layout, search, and favorites after theme changes were verified in the browser.
