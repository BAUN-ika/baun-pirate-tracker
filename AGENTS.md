
## Multi-tenant
- Tenant data carries world_id + alliance_id; a BEFORE INSERT trigger (trg_0_tenant) fills them from current_alliance_id(). Why: existing inserts keep working without passing tenant ids.
- Isolation is enforced by RESTRICTIVE "tenant scope" RLS policies (alliance_id = current_alliance_id()). Why: layers on top of existing permissive policies without rewriting them.
- Roles live in user_roles scoped by alliance_id; has_role() checks the active alliance; system_admins table grants admin in any context. Why: roles differ per alliance.
- Server code using supabaseAdmin must filter by activeAllianceId() from src/lib/tenant.ts. Why: admin client bypasses RLS.
- Cross-alliance data only via getGlobalEntries (src/lib/global.functions.ts), permission-checked and sanitized. Why: never leak operational details of other alliances.
- i18n: UI source text stays Bosnian/Serbian latin in code; src/i18n/i18n.tsx translates rendered DOM via src/i18n/locales/<lang>.json (source→translation, {0} placeholders); mark user data with data-no-i18n. Why: translates all UI without rewriting every component.
- Automatic scanner uses a same-origin popup bridge with strict origin/source/nonce checks; app sessions never leave the app origin. Why: Ikariam cannot read app cookies and must not receive credentials.
- Manual and automatic imports share highscore-import.server.ts; scanner scope comes from hostname mapping plus verified active membership, never selected context. All privileged writes include explicit alliance/world scope. Why: reuse point priorities without context races or cross-world leaks.
- Onboarding tour steps (main TOUR_STEPS + per-page PAGE_TOURS keyed by pathname, opened by the "?" in PageHeader; role filtering via `when`) live in src/components/onboarding/tour-steps.ts; tour/tooltip text never explains point-priority rules, targeting `data-tour` attributes (PageHeader exposes `page-header`); missing targets fall back to a centered card. "Don't show again" is profiles.tutorial_dismissed; per-session offer flag in sessionStorage. Why: maintainable steps, preference persists per user.
- Tooltips always use Hint/InfoHint from src/components/hint.tsx (hover, focus, tap-to-show on touch); text in Bosnian source + en.json. Why: one consistent, translated tooltip implementation.
