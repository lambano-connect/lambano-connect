## Context
Next.js App Router serves the client web store and the admin back-office (A1-A8). Desktop first for admin, but client pages are mobile first (360 px).

## Tasks
- [ ] App Router skeleton with two layouts: client/store (mobile-first, hosts the synced catalog screens E1-E10 and C-screens) and admin (sidebar layout for A1-A8)
- [ ] Store routes stubbed: `/boutique` (E1), `/boutique/[category]` (E2), `/recherche` (E3), `/produit/[id]` (E4), `/panier` (E6). Product pages server-rendered for SEO and slow connections
- [ ] Design tokens in `packages/shared` so web and mobile share them: magenta `#F2186E` (primary action), dark raspberry `#A00F48`, black, white, plus success/warning/error/greys
- [ ] Typography: serif capitals for the "LAMBANO" wordmark, light spaced sans-serif for UI
- [ ] Login (C1) wired to Better-Auth (HTTP-only cookie); admin routes require the `admin` role server-side
- [ ] Base components from the brief's kit: button, input, order card, status badge, status timeline, quote line

## Acceptance criteria
- [ ] Login works and sets an HTTP-only cookie; non-admins get 403 on `/admin/*`
- [ ] Lighthouse accessibility >= 90 on the login page at 360 px
- [ ] Token contrast checked: **white on `#F2186E` is 4.09:1**, below AA for body text. Use it for large/bold text only, or use `#A00F48` (7.9:1) for small white text

## Notes
Exact logo fonts are still to be extracted from the logo file (brief §12.1). Gray in wireframes = content to define.

## Sources
- [MVP scope](https://github.com/lambano-connect/lambano-connect/blob/main/docs/MVP_SCOPE.md) catalog sync, E-screens
- [90-day roadmap & FinOps](https://github.com/lambano-connect/lambano-connect/blob/main/docs/roadmap-90-days-finops.md) §1 web app
- [Designer brief](https://github.com/lambano-connect/lambano-connect/blob/main/docs/designer-brief.md) §1 deliverables (component kit), §6 admin screens, §9-10 design and brand
- [Wireframes MVP](https://github.com/lambano-connect/lambano-connect/blob/main/docs/wireframes-mvp.md) colour legend
