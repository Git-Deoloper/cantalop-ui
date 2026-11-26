# Cantalop UI

**Complete flows. Considered details.**

A bilingual React interface collection, starting with one complete proposal builder. Edit a client proposal, calculate its pricing, review the live document, and keep an editable JSON backup. Every component and calculation is included in the source.

The gallery currently contains **one implemented flow**: the proposal studio. The company names and project details in its English and Arabic examples are fictional.

## Run it

Use Node.js **22.18 or newer**; CI uses Node 24.

```sh
git clone https://github.com/Git-Deoloper/cantalop-ui.git
cd cantalop-ui
npm ci
npm run dev
```

Open the local address printed by Vite. The app needs no API keys, account, backend, or environment file. After dependencies are installed, it makes no runtime requests for fonts, analytics, proposal data, or AI services.

```sh
npm run verify    # model tests, DOM interaction tests, lint, type checking, build
npm run build    # static production files in dist/
npm run preview  # serve the production build locally
```

## What you can do

| Step | Working behavior |
| --- | --- |
| Make it yours | Edit studio, client, optional email, project title, dates, overview, scope, timeline, and notes. |
| Price the work | Add or remove up to 30 services; enter quantities, prices, discount, tax, and deposit. Totals update immediately. |
| Review | See the document as you type. Validation opens the tab with the first problem and moves focus to its field. |
| Switch language | English and Arabic interface labels, RTL layout, localized money and dates, and mixed-direction content. Arabic-Indic and Persian digits work in numeric fields. |
| Change the look | Stone and Midnight interface themes. The document remains a light, readable page. |
| Keep a copy | Export versioned JSON and import it later. Invalid imports leave the current proposal untouched. |
| Print | Open the browser's print dialog with document-only A4 styles. Choose the browser's Save as PDF destination if available. |

Changing the interface language preserves the content you have written. To try the Arabic example, select **عربي**, then choose **استعادة المثال** and confirm. You can also import either file from [`examples/`](examples/).

### Clear boundaries

Proposal data stays in the current tab. **Changes are not saved automatically**; export JSON before closing or reloading. Import reads your chosen file locally and replaces the current draft only after validation. Restoring the example asks before discarding work.

The flow creates a draft proposal. It does not send email, collect payments, sign documents, track acceptance, generate work with AI, or provide tax rates. The browser handles printing and PDF generation. There is no custom PDF renderer.

USD, EUR, and EGP are supported as two-decimal currencies. Changing the currency keeps the entered amounts; it does **not** perform currency conversion.

## Reuse it

The public source entry is [`src/index.ts`](src/index.ts). It exports:

- `ProposalBuilder`: the complete editable workflow, with `locale`, `initialProposal`, and `onChange` props.
- `ProposalPreview`: the printable document without the editor.
- `AmountSummary`, `Field`, and `SectionHeading`: smaller presentation components.
- `createExample`, `validateProposal`, `parseProposal`, `calculateTotals`, and numeric formatting helpers.
- TypeScript types for the document, items, locale, currency, themes, errors, and totals.

This is a source repository and runnable gallery, not a published npm package. Copy the source modules into your project or consume them through your own workspace. The [integration guide](docs/INTEGRATION.md) covers component usage, styles, imports, and the model boundary.

## Arithmetic and validation

Prices are decimal strings converted to integer cents. Quantities allow three decimals, and percentages allow two. Integer multiplication uses `BigInt` and rounds half a cent upward. The order is:

1. Round each `quantity × unit price` line to cents, then sum the lines.
2. Round and subtract the discount from the subtotal.
3. Round tax on that discounted subtotal and add it.
4. Round the deposit on the final total; the remainder is the balance.

Zero-priced services are allowed. Quantities must be greater than zero and no more than 1,000; unit prices range from 0 to 100,000; percentages range from 0 to 100. Exponents, thousands separators, negatives, and excessive precision are rejected. Numeric fields accept Western, Arabic-Indic, and Persian digits, with either `.` or `٫` as the decimal mark.

Imports accept only schema version 1, the three supported currencies, unique item IDs, valid dates, bounded text, and valid numeric fields. Unknown object properties are discarded. The file limit is 200,000 bytes, enough for the largest valid editable document. Text is rendered through React, never inserted as HTML.

## Verification

The repository includes **11 model tests and 10 DOM interaction tests**. They check rounding and boundaries, malformed imports, Arabic numeric entry, live editing, service changes, validation and focus, RTL keyboard tabs, theme switching, Blob export/import round trips, print gating, text escaping, reset confirmation, and multiple component instances.

DOM tests use jsdom. The file-read and browser-download boundaries are substituted in tests; the native browser file picker, actual download, rendered layout, mobile overflow, and PDF pagination still need a browser pass. **No browser screenshot or visual verification is claimed for this initial version.** See the [browser QA checklist](docs/QA.md) before a release or deployment.

## Project structure

| Path | Purpose |
| --- | --- |
| `src/model.ts` | Framework-independent document parsing, validation, and arithmetic |
| `src/i18n.ts` | English and Arabic interface strings |
| `src/ProposalBuilder.tsx` | Complete form, interaction states, and import/export actions |
| `src/components.tsx` | Reusable fields, summaries, and document preview |
| `src/tokens.css`, `src/styles.css` | Themes, gallery, responsive layout, and print rules |
| `tests/` | Model and application interaction regression tests |
| `examples/` | Fictional English and Arabic JSON documents |

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Useful improvements include browser visual checks, additional tested locales, and small complete workflows with real error states.

## License

[MIT](LICENSE). You can use and adapt the components in personal or commercial projects, retaining the license notice.
