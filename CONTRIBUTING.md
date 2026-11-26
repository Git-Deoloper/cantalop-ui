# Contributing

Start with a concrete use case or reproducible bug. Keep changes small enough to review.

```sh
npm ci
npm run dev
npm run verify
```

For a calculation or import change, add a regression that shows the incorrect result or rejected/accepted document. For an interaction change, exercise the user-visible behavior in a DOM test. For layout, print, or accessibility changes, follow [docs/QA.md](docs/QA.md) in a real browser and state which checks you completed.

Keep both dictionaries complete. Test English and Arabic, including mixed-direction text. Do not add network calls, analytics, storage, or submission success messages without implementing the underlying behavior and explaining the data handling.

New collection entries should implement one complete, bounded workflow with useful empty and error states. Do not add static cards that advertise missing features, invented reviews, popularity guarantees, or fake payments and signatures.

Use fictional sample data. Never put client documents, secrets, or private repository source into fixtures, screenshots, or issues.
