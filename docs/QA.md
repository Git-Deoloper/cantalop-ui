# Verification and browser QA

## Automated checks

Run `npm ci && npm run verify` with Node 22.18+ (Node 24 in CI).

- Model tests exercise exact money arithmetic, boundaries, real dates, schema validation, UTF-8 size limits, import allowlisting, and Arabic numeric entry.
- DOM tests exercise the complete editing flow, live document, service changes, calculated totals, error focus, language and theme switches, keyboard tabs, import/export round trips, escaped text, confirmation, and reusable instances.
- ESLint, TypeScript, and the Vite production build verify source consistency and bundling.

The interaction environment is **jsdom**, which does not render layout. Tests replace `File.text()` and the download boundary where jsdom lacks those browser APIs. They verify the exported JSON payload and import state changes, not the operating system's save dialog. Print tests verify validation and the `window.print()` call, not PDF rendering.

## Remaining browser pass

The initial implementation has not completed visual browser QA. No screenshot is supplied as evidence. Perform this pass before labeling a deployment visually verified:

1. Open the production build at widths 320, 375, 768, and 1440 pixels. Confirm no horizontal page overflow, visible actions, readable fields, and a usable paper preview.
2. Repeat in Stone and Midnight. Check focus rings and error text. Use 200% zoom and reduced-motion settings.
3. Select Arabic. Enter Arabic and Latin client names, mixed-direction project text, and Arabic digits such as `١٢٫٥٠`. Check number order, labels, tab arrow keys, and alignment.
4. Edit all three sections. Add and remove services, enter an invalid amount, and press Check proposal from another tab. Confirm the first error receives focus and its message is announced.
5. Export a JSON file through the real browser download, edit the draft, then import that saved file through the file picker. Confirm the original data returns. Try malformed, oversized, and unsupported-version files and confirm the draft remains intact.
6. Try Restore example both with Cancel and Confirm. Switch locales while editing and confirm client content remains unchanged.
7. Print a short proposal in both languages. Then print 30 line items and long notes. Check A4 pagination, repeated table headers, fonts, page margins, and the absence of gallery controls. Select Save as PDF only if the browser provides it.
8. Verify keyboard-only use, tab order, labels, error announcements, and a screen reader. A DOM pass is not a claim of full accessibility conformance.

When recording results, include browser/version, operating system, viewport, locale, theme, and the commit tested. Keep screenshots free of real client information.
