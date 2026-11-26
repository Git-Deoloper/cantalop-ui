import test from 'node:test'
import assert from 'node:assert/strict'
import { calculateTotals, createExample, formatMoney, MAX_IMPORT_BYTES, parseProposal, percentBasisPoints, priceCents, quantityUnits, validateProposal } from '../src/model.ts'

const example = () => ({ ...createExample(), issuedDate: '2026-11-26', validUntil: '2026-12-10' })
const encode = value => JSON.stringify(value, null, 2)

test('fictional example is valid, portable, and has a $2,700 total with $810 deposit', () => {
  const proposal = example()
  assert.deepEqual(validateProposal(proposal), {})
  assert.deepEqual(parseProposal(encode(proposal)), proposal)
  assert.deepEqual(calculateTotals(proposal), {
    lines: [60000, 180000, 30000], subtotal: 270000, discount: 0, tax: 0,
    total: 270000, deposit: 81000, balance: 189000,
  })
})

test('line, discount, tax, and deposit rounding is exact and ordered', () => {
  const proposal = {
    ...example(),
    items: [
      { id: 'one', description: 'A', quantity: '3', unitPrice: '19.99' },
      { id: 'two', description: 'B', quantity: '0.2', unitPrice: '0.10' },
    ], discountPercent: '12.5', taxPercent: '17.5', depositPercent: '33.33',
  }
  assert.deepEqual(calculateTotals(proposal), {
    lines: [5997, 2], subtotal: 5999, discount: 750, tax: 919,
    total: 6168, deposit: 2056, balance: 4112,
  })
  proposal.items = [{ id: 'half', description: 'Half a cent', quantity: '0.1', unitPrice: '0.05' }]
  assert.equal(calculateTotals(proposal).lines[0], 1)
})

test('money parsers reject exponents, negative values, grouping, and excess precision', () => {
  for (const input of ['', '-1', '-0', '+1', ' 1', '1 ', '1e2', 'Infinity', 'NaN', '1,000', '١٬٠٠٠', '1,5', '1.', '.5', '100000.01', '0.001']) {
    assert.equal(priceCents(input), null, input)
  }
  assert.equal(priceCents('0'), 0)
  assert.equal(priceCents('0001.20'), 120)
  assert.equal(priceCents('100000'), 10000000)
  assert.equal(quantityUnits('0.001'), 1)
  assert.equal(quantityUnits('1000.001'), null)
  assert.equal(percentBasisPoints('99.99'), 9999)
  assert.equal(percentBasisPoints('100.01'), null)
})

test('Arabic-Indic and Persian digits and Arabic decimal marks work without losing the input text', () => {
  assert.deepEqual(validateProposal(createExample('ar')), {})
  assert.equal(createExample('ar').clientName, 'مقهى بلوم')
  assert.equal(priceCents('١٢٫٥٠'), 1250)
  assert.equal(priceCents('۱۲.۵۰'), 1250)
  assert.equal(quantityUnits('٠٫٢٥'), 250)
  const proposal = { ...example(), items: [{ id: 'arabic', description: 'تصميم', quantity: '٢', unitPrice: '١٢٫٥٠' }], taxPercent: '١٠', depositPercent: '٥٠' }
  assert.deepEqual(validateProposal(proposal), {})
  assert.equal(calculateTotals(proposal).total, 2750)
  assert.equal(calculateTotals(proposal).deposit, 1375)
  assert.deepEqual(parseProposal(encode(proposal)), proposal)
})

test('incomplete inputs never silently calculate a zero total', () => {
  for (const quantity of ['0', '', '-1', '1001', '1.0001']) {
    const proposal = example()
    proposal.items[0].quantity = quantity
    assert.equal(calculateTotals(proposal), null)
    assert.equal(validateProposal(proposal)['item-discovery-quantity'], 'invalidQuantity')
  }
  for (const field of ['discountPercent', 'taxPercent', 'depositPercent']) {
    const proposal = { ...example(), [field]: '' }
    assert.equal(calculateTotals(proposal), null)
    assert.equal(validateProposal(proposal)[field], 'invalidPercent')
  }
})

test('largest allowed inputs stay within safe integer cents and preserve balance', () => {
  const proposal = { ...example(), items: Array.from({ length: 30 }, (_, index) => ({ id: `line-${index}`, description: 'Maximum', quantity: '1000', unitPrice: '100000' })), taxPercent: '100', depositPercent: '33.33' }
  const totals = calculateTotals(proposal)
  assert.equal(totals.total, 600000000000)
  assert.equal(totals.deposit + totals.balance, totals.total)
  assert.ok(Object.values(totals).flat().every(Number.isSafeInteger))
  assert.deepEqual(parseProposal(encode(proposal)), proposal)
  proposal.discountPercent = '100'
  assert.equal(calculateTotals(proposal).total, 0)
  proposal.items.push({ ...proposal.items[0], id: 'overflow' })
  assert.equal(calculateTotals(proposal), null)
})

test('validation covers required text, optional email, real dates, and chronological order', () => {
  const proposal = { ...example(), studioName: ' ', clientEmail: 'bad@', issuedDate: '2025-02-29', validUntil: '2025-02-30', scope: '', notes: 'x'.repeat(5001) }
  const errors = validateProposal(proposal)
  assert.equal(errors.studioName, 'required')
  assert.equal(errors.clientEmail, 'invalidEmail')
  assert.equal(errors.issuedDate, 'invalidDate')
  assert.equal(errors.validUntil, 'invalidDate')
  assert.equal(errors.scope, 'required')
  assert.equal(errors.notes, 'tooLong')
  assert.deepEqual(validateProposal({ ...example(), clientEmail: '', issuedDate: '2024-02-29', validUntil: '2024-02-29' }), {})
  assert.equal(validateProposal({ ...example(), validUntil: '2026-11-25' }).validUntil, 'invalidRange')
})

test('import rejects bad types, currencies, schema versions, IDs, and invalid document semantics', () => {
  const base = example()
  const badValues = [
    null, [], 'text', 42, {}, { ...base, schemaVersion: 2 },
    { ...base, currency: ['USD'] }, { ...base, currency: 'JPY' }, { ...base, title: 15 },
    { ...base, items: [] }, { ...base, items: {} }, { ...base, depositPercent: '101' },
    { ...base, items: [{ ...base.items[0], quantity: 1 }] },
    { ...base, items: [{ ...base.items[0], id: 'bad id' }] },
    { ...base, items: [base.items[0], base.items[0]] },
    { ...base, validUntil: 'wrong' }, { ...base, summary: '' },
  ]
  for (const value of badValues) assert.throws(() => parseProposal(encode(value)), /invalidFile/)
  assert.throws(() => parseProposal('{broken JSON'), /invalidFile/)
})

test('import allowlists the model and keeps user text as plain data', () => {
  const proposal = { ...example(), title: '<script>alert(1)</script>', clientName: 'عميل عربي' }
  const json = encode({ ...proposal, unknown: 'ignored', items: proposal.items.map(item => ({ ...item, hidden: 'ignored' })) })
  assert.deepEqual(parseProposal(json), proposal)
  const withPrototypeKey = json.replace('"schemaVersion": 1', '"__proto__": {"polluted":true}, "schemaVersion": 1')
  assert.equal(Object.hasOwn(parseProposal(withPrototypeKey), '__proto__'), false)
  assert.equal({}.polluted, undefined)
  assert.equal(parseProposal(json).items[0].unitPrice, '600.00')
})

test('byte cap handles multibyte text and still accepts the largest valid editable document', () => {
  assert.throws(() => parseProposal(' '.repeat(MAX_IMPORT_BYTES + 1)), /fileTooLarge/)
  assert.throws(() => parseProposal('ع'.repeat(MAX_IMPORT_BYTES / 2 + 1)), /fileTooLarge/)
  const full = { ...example(), studioName: '字'.repeat(200), clientName: '字'.repeat(200), title: '字'.repeat(200), summary: '字'.repeat(5000), scope: '字'.repeat(5000), timeline: '字'.repeat(5000), notes: '字'.repeat(5000), items: Array.from({ length: 30 }, (_, index) => ({ id: `line-${index}`, description: '字'.repeat(500), quantity: '1000', unitPrice: '100000' })) }
  assert.ok(new TextEncoder().encode(encode(full)).length < MAX_IMPORT_BYTES)
  assert.deepEqual(parseProposal(encode(full)), full)
})

test('currency formatting respects the selected document currency and locale', () => {
  assert.equal(formatMoney(123456, 'USD', 'en'), '$1,234.56')
  assert.equal(formatMoney(123456, 'EUR', 'en'), '€1,234.56')
  assert.match(formatMoney(123456, 'EGP', 'ar'), /١٬٢٣٤٫٥٦/)
})
