# tourneysmith-public: rules for AI assistants

Read this and `README.md` before changing anything.

## Working rules

- Keep the change to what was asked, as small as it can be. Reuse what is already on the page.
  No frameworks, build step or new dependencies.
- Before editing, list what the change must reach: every locale, the content module, the
  generator, tests and the sitemap.
- Never edit generated HTML or `sitemap.xml` by hand. Edit `tools/content/`, then run
  `node tools/generate-site.mjs`.
- Tests are run by the owner. Don't claim a test passed unless you saw it pass, or that a page
  looks right unless someone has seen it rendered.
- Finish with what changed, what is left, and anything skipped, unchecked or risky.

## Public repository

- Everything committed here is public. No secrets, private notes, internal decisions, customer
  data or details of private systems.
- `wrangler.jsonc` serves the repository root. Add any non-website file to `.assetsignore`.
- Commit or push only when asked. A push can deploy the site.

## Pages

- Text contrast at least 4.5:1 (3:1 for large text) in both light and dark.
- Controls work by keyboard with a visible focus, and are at least 44px to tap.
- Nothing is cut off at 320px wide, at 200% zoom or in the longest translation.
- Motion only to show a change, and none when the visitor prefers reduced motion.

## Text

- Plain, short sentences that sound like a person. Speak to the reader as "you".
- No em dashes, decorative symbols or marketing filler ("seamless", "effortless", "unlock",
  "empower"). Use the typographic apostrophe in English, French and Italian.
- Every locale follows the same rules. Legal pages may be formal, and keep each clause's meaning.

## This site

- Don't change `app-ads.txt` or the two `.well-known` app association files as part of other work.
- Keep invite links working: `_redirects`, and the token, query and fragment kept by `site.js`.
