# Build Status

Last updated: 2026-12-16

## What was built

Estate Sale Kit is a static, local-first HTML/CSS print template for families and volunteers pricing a household after a move or a loss. It replaces index cards and marker with four coordinated, large-type sheets:

- **Item tags** (`tags.html`) — eight editable tags per US Letter sheet with category, lot number, item name, large price, and condition note.
- **Category signs** (`signs.html`) — two editable signs per sheet with category name, code, typical price range, included items, and shopper note.
- **Bundle labels** (`bundles.html`) — four editable labels per sheet with one price, bundle code, name, contents list, and note.
- **Room checklist** (`checklist.html`) — two editable room cards per sheet with ten standard steps, room lead, tag goal, and notes.

Each builder page has realistic sample content, in-place editing, add, duplicate, remove with confirmation, clear, restore samples, debounced save to `localStorage`, a live status region, and an empty state. Shared behavior lives in `js/app.js`; screen and print styles live in `css/styles.css`.

Supporting pages and files:

- `index.html` — home page with workflow, sheet links, and print expectations.
- `sample-sale.html` — fictional Cedar House sale walkthrough tying all four sheets together.
- `samples/sample-tags.html`, `samples/sample-signs.html`, `samples/sample-bundles.html`, `samples/sample-checklist.html` — static, ready-to-print sample sheets with a print button and links back to the editable versions.
- `tests/site.test.mjs` — offline Node test suite covering required files, document structure, accessibility landmarks, local-only assets, links and fragments, builder/template field schemas, sample sheets, print stylesheet rules, JavaScript syntax and safety constraints, README and license requirements, and secret-pattern checks.
- `favicon.svg`, `css/styles.css`, `js/app.js` — local-only assets with no CDN, remote fonts, network calls, or build step.
- `README.md` — usage, printing notes, troubleshooting, privacy, accessibility, customization, structure, testing, and credit.
- `LICENSE` — MIT License with `Copyright (c) 2026 Asdale Dynamics, LLC`.
- `idea.md`, `package.json` — product note and dependency-free test metadata.

Work completed in this pass: added the missing `STATUS.md`, expanded the README with audience, troubleshooting, and scope sections, ignored verification and preview artifacts in `.gitignore`, confirmed all checks pass, and committed the project to git.

## How to run it

No install or build is required.

Preview locally:

```bash
python3 -m http.server 8000
```

Open <http://localhost:8000> in a modern browser, or open `index.html` directly. For printing, choose US Letter portrait, scale `100%`, no browser headers/footers; background graphics are optional because print styles use black on white.

Run the tests (Node.js 20+):

```bash
npm test
```

or:

```bash
node --test
```

## Verification results

- `npm test` / `node --test`: **31 tests, 31 passed, 0 failed** (offline, no `npm install`).
- `node --check js/app.js`: syntax valid.
- Required-file, link/fragment, structure, sample-sheet, template-schema, print-CSS, license, credit, placeholder, and secret-pattern checks all pass.
- Headless Chrome printed `samples/sample-signs.html` to a 3-page PDF, matching the documented six signs at two per sheet. Remaining page counts follow the tested print dimensions (`2.38in` tags, `4.9in` signs, `2.34in` bundles, `4.92in` checklist cards with `0.12in` gaps inside `0.4in` Letter margins).
- No external URLs, CDN assets, trackers, secrets, or personal data are present in source files.

## Known gaps

- Editing and `localStorage` behavior are designed for modern browsers; there is no automated browser-interaction test suite, and the print buttons require JavaScript (browser Print still works without them).
- Saved edits are per browser and per origin, so `file://` and `http://localhost` do not share storage, and private windows may discard it.
- Print layouts intentionally clamp long fields to fixed line counts; overly long text is clipped on paper rather than shrinking the sheet. Users must shorten or split that content.
- The kit is English-only and targets US Letter portrait paper; A4 is not specifically tuned.
- Pricing, appraisal, payments, legal, tax, and financial decisions are out of scope; sample content is fictional and no medical advice is provided.
- `.preview/` screenshots from earlier manual checks remain on disk but are ignored by git and not part of the distributed app.
