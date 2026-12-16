# Estate Sale Kit

A free, local-first print kit for families and volunteers pricing a household after a move or a loss. It replaces index cards and marker with four consistent, large-type sheets: **item tags**, **category signs**, **bundle labels**, and a **room checklist**.

Everything runs in a modern browser from this folder. There is no account, no upload, no build step, no CDN, and no third-party dependency.

Built and maintained by **Asdale Dynamics, LLC**.

## Who it is for

Families clearing a parent's home after a move or a loss, neighbours helping for a weekend, church and charity sale crews, and volunteer estate-sale organizers. You do not need appraisal experience or design software, and you do not need to create an account or upload a list of household items. If you can type in a browser and press print, you can run this kit.

## What you get

- **Item tags** (`tags.html`): eight editable tags per letter sheet, each with category, item name, large price, condition note, and lot number.
- **Category signs** (`signs.html`): two large signs per letter sheet, each with a category name, typical price range, included items, and a shopper note.
- **Bundle labels** (`bundles.html`): four wide labels per letter sheet, each with one price, a contents list, a bundle code, and a note.
- **Room checklist** (`checklist.html`): two room cards per letter sheet, each with ten standard steps, a room lead, a tag goal, and room notes.
- **Sample sale** (`sample-sale.html`): a fictional filled-in sale showing how all four sheets work together, plus four ready-to-print sample sheets in `samples/`.
- **Tests** (`tests/site.test.mjs`): offline checks for structure, links, samples, and the print stylesheet.

Every editable sheet starts with realistic sample content. You can edit it in place, add or duplicate cards, clear a sheet, or restore the samples.

## Usage

No install or build is required. The only optional tool is Node.js 20 or newer for the automated tests.

### 1. Start a local preview

Open a terminal in this folder and run:

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000> in your browser. Press `Ctrl+C` in the terminal to stop the server.

You can also open `index.html` by double-clicking it. A local server is recommended because it keeps browser storage and relative links consistent across browsers.

### 2. Fill and print the sheets

1. Open **Item tags** from the home page.
2. Click any field and type. Press `Enter` to finish a field.
3. Use **Add tag** for a new blank tag, **Duplicate** to copy a card, and **Remove** to delete one.
4. Check or uncheck room steps on **Room checklist**; your progress is saved too.
5. Choose **Print tags** (or the matching print button) and use these browser settings:
   - Letter paper, portrait orientation
   - Scale `100%` (do not use "Fit to page")
   - Browser headers and footers off
   - Background graphics optional; the sheets are designed for plain black-and-white printing
6. Cut on the dashed borders and attach the tags, signs, labels, or checklists.

Edits save automatically in this browser. Nothing is uploaded.

### 3. Print the sample sheets directly

Open the sample sale from the home page, or go straight to these files after starting the preview server:

- <http://localhost:8000/samples/sample-tags.html> — 8 tags on 1 sheet
- <http://localhost:8000/samples/sample-signs.html> — 6 signs on 3 sheets
- <http://localhost:8000/samples/sample-bundles.html> — 4 bundle labels on 1 sheet
- <http://localhost:8000/samples/sample-checklist.html> — 4 room checklists on 2 sheets

Each sample page has a **Print this sheet** button and a link to the matching editable sheet.

### 4. Run the tests

From this folder, run either command:

```bash
npm test
```

or:

```bash
node --test
```

The tests use only Node's built-in test runner. They need no network access and no `npm install`.

## Sheets at a glance

| Sheet | File | Sample cards | Cards per letter sheet | Template ID |
| --- | --- | --- | --- | --- |
| Item tags | `tags.html` | 8 tags | 8 (2 columns × 4 rows) | `tag-template` |
| Category signs | `signs.html` | 6 signs | 2 (1 column × 2 rows) | `sign-template` |
| Bundle labels | `bundles.html` | 4 labels | 4 (1 column × 4 rows) | `bundle-template` |
| Room checklist | `checklist.html` | 4 rooms | 2 (1 column × 2 rows) | `room-template` |

## Printing notes

- All print layouts target **US Letter portrait** with `0.4in` page margins.
- The screens use warm colors for comfortable editing; print styles switch to black text on white paper.
- Item tags fit item names and notes of about two lines. Category signs fit a two-line heading, two lines of included items, and a two-line note. Bundle labels fit about two lines each for name, contents, and note. Room notes fit about three lines.
- If a long field is clipped on paper, shorten it on screen or split it into a second tag or bundle.
- The browser print dialog should show the expected page count:
  - Tags: 8 cards = 1 page
  - Signs: 6 cards = 3 pages
  - Bundle labels: 4 cards = 1 page
  - Room checklists: 4 cards = 2 pages
- All cards use `break-inside: avoid`, so a card is never cut in half between pages.

## Troubleshooting

- **A sheet prints on more pages than expected.** Check that the print scale is `100%`, paper is US Letter, and margins are set by the page stylesheet (`Default` or `None`, not `Minimum` with custom scaling). Do not use "Fit to page".
- **A long item name or note is clipped on paper.** Shorten the text on screen, or split it across two tags or bundles. Print styles deliberately cap lines so every card keeps the same height and cut line.
- **Edits disappear when you reopen the page.** Make sure you are opening the same file or the same `http://localhost:8000` address in the same browser. Storage is per browser and per origin, and private browsing windows may discard it when closed.
- **The status line says browser storage is unavailable.** Storage may be blocked by a privacy setting or a locked-down browser. Editing and printing still work for the current visit, but changes will not be saved after you close the tab.
- **The print button does nothing.** The button relies on JavaScript. Allow scripts for this local page, or press `Ctrl+P` (`Cmd+P` on macOS) from the browser menu.
- **"Restore samples" or "Clear sheet" asks for confirmation.** That is expected because both replace your current edits. Choose Cancel to keep your work.
- **You want to start over completely.** Choose Restore samples on each sheet, or clear site data for `localhost` in the browser.

## Privacy and saved data

- Each sheet saves to this browser's `localStorage` under a versioned key:
  - `estate-sale-kit:tags:v1`
  - `estate-sale-kit:signs:v1`
  - `estate-sale-kit:bundles:v1`
  - `estate-sale-kit:checklist:v1`
- There are no analytics, trackers, cookies, remote fonts, or network calls in the pages, styles, or scripts.
- **Clear sheet** removes every card on the current sheet; **Restore samples** replaces the current sheet with the built-in sample content.
- To wipe everything at once, clear site data for `localhost` in the browser. Because storage is per browser and per origin, a sheet edited at `http://localhost:8000` is not shared with one opened from `file://`.
- If browser storage is blocked, editing and printing still work for the current visit, and the status line warns that storage is unavailable.

## Accessibility

- Every page has a skip link, one `main` landmark, a single `h1`, labeled navigation, and a logical heading order.
- Editable text fields are labeled textboxes with `aria-label`; checkboxes use wrapping labels and native checked state.
- Buttons are native `<button>` elements with visible focus rings, and Remove/Duplicate buttons include the card name in their accessible label.
- The color palette keeps text contrast high, and the print styles raise contrast further by using black on white.
- Motion is reduced automatically when `prefers-reduced-motion: reduce` is set.
- Type sizes are generous on screen and in print so prices and category names remain readable at arm's length.

## Customizing the kit

- **Colors and typography:** edit the custom properties at the top of `css/styles.css`.
- **Sample content:** edit the static cards inside the `.print-grid` on the builder pages, then update the matching template or tests if you change field names.
- **Print sizing:** the `@media print` block at the bottom of `css/styles.css` controls card heights, font sizes, gaps, and page breaks. Built-in tests check that the core print rules stay present.
- **Storage keys:** if you change a key in a page's `data-storage-key`, use a new version suffix so old saved data does not collide.
- **No build required:** save a file and refresh the browser.

## Project structure

```text
estate-sale-tag-and-sign-template/
├── index.html                  Home page and workflow
├── tags.html                   Editable item tags
├── signs.html                  Editable category signs
├── bundles.html                Editable bundle labels
├── checklist.html              Editable room checklist
├── sample-sale.html            Fictional filled-in sale walkthrough
├── css/
│   └── styles.css              Screen styles and print stylesheet
├── js/
│   └── app.js                  Editing, saving, adding, removing, printing
├── samples/
│   ├── sample-tags.html        Print-ready sample tags
│   ├── sample-signs.html       Print-ready sample signs
│   ├── sample-bundles.html     Print-ready sample bundle labels
│   └── sample-checklist.html   Print-ready sample room checklists
├── tests/
│   └── site.test.mjs           Offline Node tests
├── idea.md                     Product note and build verdict
├── README.md                   This file
├── LICENSE                     MIT License
├── STATUS.md                   Build and verification notes
└── package.json                Test script and project metadata
```

## Testing

The offline test suite checks:

- the required files exist, including all pages and sample sheets;
- every page has valid document structure, one `h1`, one `main`, a skip link, shared local CSS and JS, and no external resources;
- every internal link, fragment, stylesheet, script, and image reference resolves to a real local target;
- each builder page has the expected sample count, template field coverage, storage key, action buttons, and numbered checklist steps;
- the sample pages contain the expected number of print-ready cards and link back to the editable sheet;
- the print stylesheet includes `@page`, letter sizing, print hiding for screen-only controls, break-inside rules, high-contrast print colors, and no external imports;
- the JavaScript parses cleanly with `node --check`;
- the license line, README usage commands, and Asdale Dynamics, LLC credit are present.

## Scope and limits

Estate Sale Kit helps you write and print clear tags, signs, labels, and checklists. It does not set prices, appraise items, handle payments, or give legal, tax, or financial advice. Sample items, names, prices, and the Cedar House sale are fictional. Check local rules for signs and sales, and use your own judgment on anything valuable or uncertain.

## License

MIT License. See [LICENSE](LICENSE).

Copyright (c) 2026 Asdale Dynamics, LLC.

## Credit

Estate Sale Kit is a free, local-first template by **Asdale Dynamics, LLC**, built to be plain-English, private, and useful on a hard week.
