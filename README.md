# TourneySmith public website

Static marketing, invitation, privacy, Terms of Service, and account-deletion
pages for [tourneysmith.com](https://tourneysmith.com). Cloudflare Workers
Static Assets serves the repository root with no production build step.

## Locales and routes

| Locale | Route prefix | Pages |
|---|---|---|
| `en` | `/` | landing, privacy, terms, delete-account, player |
| `es` | `/es/` | landing, privacy, terms, delete-account, player |
| `es-ES` | `/es-ES/` | landing, privacy, terms, delete-account, player |
| `pt-BR` | `/pt/` | landing, privacy, terms, delete-account, player |
| `fr` | `/fr/` | landing, privacy, terms, delete-account, player |
| `it` | `/it/` | landing, privacy, terms, delete-account, player |

Every page has a visible language selector. Every page but the player page has
localized canonical metadata and reciprocal `hreflang` links. Only landing,
invitation and player views may use a saved or browser language automatically. Legal pages never redirect by language.
The footer offers a language selector. The site follows the device’s light
or dark appearance. The first-party `tourneysmith-preferences` cookie
remembers the language for up to one year. Until a language is chosen, the site honors the earlier browser
storage preference when present.

## Source and generated files

The deployed HTML is committed. `tools/generate-site.mjs` generates the 30 HTML
pages and `sitemap.xml` from the localized content modules. Run it only when
editing site copy:

```bash
node tools/generate-site.mjs
```

`tools`, `docs`, and `test` are excluded from deployed assets by
`.assetsignore`. `styles.css` and `site.js` are shared by every locale.

## Invitation routing

The landing accepts `/invite/<token>`, `/?invite=<token>`, and localized
equivalents. `_redirects` rewrites path-based invitations to the matching
locale landing without changing the visible path or query. `site.js` preserves
the path token, query string, and fragment when the visitor changes language,
then opens `tourneysmith://invite/<token>` on request.

## Player links

The app shares `https://tourneysmith.com/player/<code>`, a six-character player
code, so others can add that person. When the app doesn't open it, `_redirects`
rewrites `/player/*` and its localized equivalents to that locale's
`player.html` without changing the visible path. `site.js` reads the code with
the app's rules, shows it, and opens `tourneysmith://player/<code>` on load, and
again when the visitor taps Open in app. A link without exactly one code says it can't be
opened and offers no button. Player pages carry no code in their metadata,
aren't indexed or listed in the sitemap, and are never stored by caches. The
player reader is separate from invitations, and a player link never claims one.

Store URLs remain placeholders. Set live store links only after the listings
are known. Do not change `app-ads.txt`, `.well-known/assetlinks.json`, or
`.well-known/apple-app-site-association` as part of localization. The Android
association covers the local release certificate and every Play signing path.
The Apple association identifies Team ID `25ADYD99Q3`, bundle ID
`com.jamdailytools.tourneysmith`, and only `/invite/*` and `/player/*` URLs.

## Legal boundary and launch decision

The planned distribution is the provisional Latin American and Caribbean list
in `docs/launch-compliance-decisions.md`. Held and optional neighboring markets
remain candidates until the owner enables them. EEA and UK
storefronts are deferred. Apple’s standard EULA governs the iOS app license;
the website Terms govern TourneySmith accounts and hosted services. See
`docs/launch-compliance-decisions.md` for the exact market record and
`docs/native-review-checklists.md` for translation review status.

All legal text is prepared for qualified legal review. It must not be described
as a legal-compliance certification.

## Owner-run tests

The repository rules prohibit the assistant from running tests. The owner runs:

```bash
node --test test/*.test.mjs
```

Expected result: 24 passing tests.

## Deployment notes

`wrangler.jsonc` serves the repository root. A push to the connected deployment
branch can deploy automatically, so review generated HTML and owner-run test
results before pushing. Publish the feature copy alongside the app and spectator
viewer release. `tourneysmith.com` must be attached as the Worker custom
domain when launch configuration is ready.

The Cloudflare origin and Apple's association CDN served the exact AASA file on
2026-09-28. The live Android association also matched the repository with the
release certificate and all three Play signing paths.

Before launch, replace store placeholders and confirm Associated Domains is
enabled for the Apple Bundle ID and present in the distribution signature. With
the first TestFlight build installed, tap an HTTPS invite from Notes or Messages
on a real iPhone. A borrowed compatible iPhone is sufficient; TestFlight does not
require registering its UDID.

## Cloudflare launch checks

1. In Workers & Pages, open `tourneysmith-public` and confirm that
   `tourneysmith.com` is its custom domain. Check whether any clients use the
   `workers.dev` hostname before disabling that hostname. Review public preview
   URLs separately and keep test previews isolated from live invite traffic.
2. In the `tourneysmith.com` zone, confirm HTTP DDoS protection and review WAF
   Security Events. Keep zone-wide Bot Fight Mode and blanket browser challenges
   off for launch. Link verification and native clients need plain HTTP
   responses. Scope abuse rules to the exact hostname and endpoint, based on
   observed traffic. Set uptime alerts for the homepage and both app-link
   association files. Check HTTP 200 and JSON content type for the association
   files so a challenge page triggers an alert.
3. Review Cache Rules. Bypass cache for `/invite/*`, `/player/*`, their
   localized paths, and requests with an `invite` query parameter. Preserve revalidation for HTML
   and association files. Let Cloudflare serve static assets at the edge.
   Avoid Cache Everything for this hostname. The site’s Content Security
   Policy also blocks Cloudflare Web Analytics injection. If browser
   performance telemetry is enabled in the zone, scope it to public marketing
   routes and keep all invite URLs out of collection before allowing it in CSP.
4. With a staged deployment, check English and localized homepages, a throwaway
   invite in both URL forms, and a real invite on each mobile platform. Fetch
   `/.well-known/assetlinks.json`, `/.well-known/apple-app-site-association`,
   and `/app-ads.txt` without cookies. Expect HTTP 200 and no challenge.
   Confirm CSP and referrer headers on landing and invite responses. Verify
   `/wrangler.jsonc` returns 404. Run a mobile Lighthouse profile and compare
   it to the current site before deploying.
5. Before enabling the spectator viewer, follow WV-03 and WV-06 in the app
   repository. Limit redemption attempts and refreshes on the viewer routes,
   cap work that can reach Firebase, and skip cached data when authorization
   expires. Verify sharing revocation and that a large venue behind one IP can
   still watch. Monitor viewer 429/5xx responses and Firebase reads and cost.
   Configure a way to switch off public viewing independently of native scoring.

Cloudflare references:
[Workers static-asset headers](https://developers.cloudflare.com/workers/static-assets/headers/),
[WAF and DDoS interoperability](https://developers.cloudflare.com/waf/feature-interoperability/),
[Bot Fight Mode limitations](https://developers.cloudflare.com/bots/get-started/bot-fight-mode/),
and [rate-limiting rules](https://developers.cloudflare.com/waf/rate-limiting-rules/).
