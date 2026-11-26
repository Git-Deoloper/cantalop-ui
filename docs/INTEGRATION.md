# Integration guide

## Add the complete flow

Copy `src/model.ts`, `src/i18n.ts`, `src/components.tsx`, `src/ProposalBuilder.tsx`, `src/index.ts`, `src/tokens.css`, and `src/styles.css` into a `cantalop` directory in your React project. This source uses React 19, TypeScript, CSS custom properties, and modern browser APIs (`File.text`, `crypto.randomUUID`, `Blob`, `Intl`, and `BigInt`).

```tsx
import { ProposalBuilder } from './cantalop'
import './cantalop/styles.css'

export function ProposalPage() {
  return (
    <div className="cantalop-app" data-theme="stone" lang="en" dir="ltr">
      <ProposalBuilder locale="en" />
    </div>
  )
}
```

`styles.css` imports the theme tokens. It includes gallery-level resets and global print rules for the demo. When integrating into an existing application, review those selectors, scope them to your page, and adapt the print rules to your shell. The CSS is ordinary source intended to be changed; it is not an isolated Shadow DOM widget.

Use `data-theme="midnight"` for the dark interface. The proposal paper stays light in both themes. Set the host's `lang` and `dir` as shown below for an Arabic page; the builder also sets its own direction.

```tsx
<div className="cantalop-app" data-theme="midnight" lang="ar" dir="rtl">
  <ProposalBuilder locale="ar" />
</div>
```

The initial fictional example matches the initial locale. Later locale changes translate interface labels and formatting without replacing client content. Restoring the example uses the current locale.

## Supply an initial document

`initialProposal` is read on mount. Treat the document as immutable. To load untrusted saved data, call `parseProposal` first; a TypeScript cast is not runtime validation.

```tsx
import { ProposalBuilder, parseProposal } from './cantalop'

const proposal = parseProposal(savedJson) // throws invalidFile or fileTooLarge

<ProposalBuilder initialProposal={proposal} locale="en" />
```

Handle those errors in the host before rendering. The built-in import action already does this and preserves the existing draft on failure. To deliberately replace `initialProposal` from outside after mount, remount with a new React `key` or add controlled state to the component for your application.

## Observe changes

```tsx
import { useCallback, useRef } from 'react'
import { ProposalBuilder } from './cantalop'
import type { Proposal } from './cantalop'

export function Editor() {
  const latest = useRef<Proposal | null>(null)
  const handleChange = useCallback((draft: Proposal) => {
    latest.current = draft
  }, [])

  return <ProposalBuilder onChange={handleChange} />
}
```

`onChange` runs after the initial mount and every edit, including partially completed states. React Strict Mode can run the initial effect twice in development. Keep the callback stable and do not mutate its argument. If you add storage, display its actual saved/error state, handle storage failures, and explain where client data goes. The included gallery has no persistence or network submission.

## Render a document without an editor

```tsx
import { ProposalPreview, parseProposal } from './cantalop'

const proposal = parseProposal(savedJson)

<ProposalPreview proposal={proposal} locale="ar" />
```

`AmountSummary` renders subtotal, discount, tax, total, deposit, and remaining balance. `Field` associates its label and error message with the supplied `id`; pass that ID and appropriate `aria-describedby`/`aria-invalid` attributes to the child input. `SectionHeading` renders the numbered section title and description.

Each `ProposalBuilder` creates unique input IDs and scopes tab and validation focus to its own instance. Multiple interactive instances can coexist. The demo's print stylesheet prints every visible proposal preview on the page, so render only the document being printed in a host print view.

## Model contract

All monetary results from `calculateTotals` are **integer cents**, not currency units:

```ts
import { calculateTotals, createExample, formatMoney, validateProposal } from './cantalop'

const proposal = createExample('en')
const errors = validateProposal(proposal) // {} for the example
const totals = calculateTotals(proposal)

if (totals && Object.keys(errors).length === 0) {
  console.log(totals.total) // 270000 cents
  console.log(formatMoney(totals.total, proposal.currency, 'en')) // $2,700.00
}
```

`calculateTotals` returns `null` for incomplete numeric inputs. It does not validate the descriptive text. Use `validateProposal` before treating a typed in-memory draft as complete, and `parseProposal` for external JSON.

Prices, quantities, and percentages remain strings so the editor can represent incomplete input without silently replacing it with zero. Arithmetic accepts Western, Arabic-Indic, and Persian digits and converts them only for calculation; JSON retains the text entered by the user.

The serializable `Proposal` has `schemaVersion: 1`. It contains no locale, theme, generated total, executable markup, remote assets, or browser state. A total is always recalculated from its line items. The importer constructs an allowlisted object and drops extra properties. The examples directory contains valid complete documents.

### Extending the supported currencies

USD, EUR, and EGP each use two decimal places here. To add a currency, update `Currency`, the import allowlist, the select options, and the tests. A currency with zero or three fractional digits also needs a new arithmetic scale and formatting policy; simply adding its code would produce wrong amounts.

### Extending locales

`src/i18n.ts` makes the Arabic dictionary implement every English key. Add a locale type, dictionary, numeric/date formatter, direction rule, and matching interaction tests. Client-entered text must remain unchanged when switching locales. Review content with a fluent speaker and test mixed-direction text.

## Print and hosting

The print action validates before calling `window.print()`. CSS hides the gallery and editor, sets A4 page margins, repeats table headers, and discourages splitting rows and totals. Long proposals may span multiple pages. Browser print settings determine the final output; review pagination, background graphics, and page headers before sharing.

`npm run build` produces `dist/` with relative asset URLs, suitable for a static host at a root or subdirectory. No hosting or Pages deployment is configured by this repository. `npm run preview` lets you inspect a production build before choosing a host.
