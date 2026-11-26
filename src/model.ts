export type Locale = 'en' | 'ar'
export type Theme = 'stone' | 'midnight'
export type Currency = 'USD' | 'EUR' | 'EGP'
export interface LineItem { id: string; description: string; quantity: string; unitPrice: string }
export interface Proposal {
  schemaVersion: 1
  studioName: string
  clientName: string
  clientEmail: string
  title: string
  issuedDate: string
  validUntil: string
  currency: Currency
  summary: string
  scope: string
  timeline: string
  notes: string
  items: LineItem[]
  discountPercent: string
  taxPercent: string
  depositPercent: string
}
export type ErrorCode = 'required' | 'invalidEmail' | 'invalidDate' | 'invalidRange' | 'invalidAmount' | 'invalidQuantity' | 'invalidPercent' | 'tooLong'
export type ValidationErrors = Record<string, ErrorCode>
export interface Totals { lines: number[]; subtotal: number; discount: number; tax: number; total: number; deposit: number; balance: number }
// Larger than the maximum valid document, including UTF-8 text and JSON spacing.
export const MAX_IMPORT_BYTES = 200_000

const scaled = (value: string, digits: number, max: number): number | null => {
  const normalized = value.replace(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, digit => String(digit.charCodeAt(0) - 0x06f0)).replace(/٫/g, '.')
  if (!new RegExp(`^\\d{1,7}(?:\\.\\d{1,${digits}})?$`).test(normalized)) return null
  const [whole, fraction = ''] = normalized.split('.')
  const result = Number(whole) * 10 ** digits + Number(fraction.padEnd(digits, '0'))
  return Number.isSafeInteger(result) && result <= max ? result : null
}
export const priceCents = (value: string) => scaled(value, 2, 10_000_000)
export const quantityUnits = (value: string) => scaled(value, 3, 1_000_000)
export const percentBasisPoints = (value: string) => scaled(value, 2, 10_000)
const roundedRatio = (value: number, multiplier: number, denominator: number) =>
  Number((BigInt(value) * BigInt(multiplier) + BigInt(denominator / 2)) / BigInt(denominator))

export function calculateTotals(proposal: Proposal): Totals | null {
  const discounts = percentBasisPoints(proposal.discountPercent)
  const taxes = percentBasisPoints(proposal.taxPercent)
  const deposits = percentBasisPoints(proposal.depositPercent)
  if (discounts === null || taxes === null || deposits === null || proposal.items.length < 1 || proposal.items.length > 30) return null
  const lines: number[] = []
  for (const item of proposal.items) {
    const price = priceCents(item.unitPrice)
    const quantity = quantityUnits(item.quantity)
    if (price === null || quantity === null || quantity === 0) return null
    lines.push(roundedRatio(price, quantity, 1000))
  }
  const subtotal = lines.reduce((sum, value) => sum + value, 0)
  const discount = roundedRatio(subtotal, discounts, 10_000)
  const tax = roundedRatio(subtotal - discount, taxes, 10_000)
  const total = subtotal - discount + tax
  const deposit = roundedRatio(total, deposits, 10_000)
  return { lines, subtotal, discount, tax, total, deposit, balance: total - deposit }
}

function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = new Date(`${value}T12:00:00Z`)
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

export function validateProposal(proposal: Proposal): ValidationErrors {
  const errors: ValidationErrors = {}
  for (const key of ['studioName', 'clientName', 'title', 'summary', 'scope', 'timeline'] as const) {
    if (!proposal[key].trim()) errors[key] = 'required'
    else if (proposal[key].length > (['studioName', 'clientName', 'title'].includes(key) ? 200 : 5000)) errors[key] = 'tooLong'
  }
  if (proposal.clientEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(proposal.clientEmail)) errors.clientEmail = 'invalidEmail'
  if (proposal.clientEmail.length > 254) errors.clientEmail = 'tooLong'
  if (proposal.notes.length > 5000) errors.notes = 'tooLong'
  if (!validDate(proposal.issuedDate)) errors.issuedDate = 'invalidDate'
  if (!validDate(proposal.validUntil)) errors.validUntil = 'invalidDate'
  else if (validDate(proposal.issuedDate) && proposal.validUntil < proposal.issuedDate) errors.validUntil = 'invalidRange'
  for (const item of proposal.items) {
    if (!item.description.trim()) errors[`item-${item.id}-description`] = 'required'
    if (item.description.length > 500) errors[`item-${item.id}-description`] = 'tooLong'
    if (priceCents(item.unitPrice) === null) errors[`item-${item.id}-unitPrice`] = 'invalidAmount'
    if (!quantityUnits(item.quantity)) errors[`item-${item.id}-quantity`] = 'invalidQuantity'
  }
  for (const key of ['discountPercent', 'taxPercent', 'depositPercent'] as const) {
    if (percentBasisPoints(proposal[key]) === null) errors[key] = 'invalidPercent'
  }
  if (proposal.items.length < 1 || proposal.items.length > 30) errors.items = 'invalidQuantity'
  return errors
}

export function parseProposal(content: string): Proposal {
  if (new TextEncoder().encode(content).length > MAX_IMPORT_BYTES) throw new Error('fileTooLarge')
  let value: unknown
  try { value = JSON.parse(content) } catch { throw new Error('invalidFile') }
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('invalidFile')
  const input = value as Record<string, unknown>
  const fields = ['studioName', 'clientName', 'clientEmail', 'title', 'issuedDate', 'validUntil', 'summary', 'scope', 'timeline', 'notes', 'discountPercent', 'taxPercent', 'depositPercent'] as const
  if (input.schemaVersion !== 1 || !fields.every(key => typeof input[key] === 'string') ||
      typeof input.currency !== 'string' || !['USD', 'EUR', 'EGP'].includes(input.currency) || !Array.isArray(input.items) || input.items.length > 30) throw new Error('invalidFile')
  const items: LineItem[] = input.items.map(item => {
    if (!item || typeof item !== 'object' || !['id', 'description', 'quantity', 'unitPrice'].every(key => typeof item[key] === 'string') ||
        !/^[a-zA-Z0-9_-]{1,64}$/.test(item.id)) throw new Error('invalidFile')
    return { id: item.id, description: item.description, quantity: item.quantity, unitPrice: item.unitPrice }
  })
  if (new Set(items.map(item => item.id)).size !== items.length) throw new Error('invalidFile')
  const proposal = Object.fromEntries(fields.map(key => [key, input[key]])) as unknown as Proposal
  proposal.schemaVersion = 1
  proposal.currency = input.currency as Currency
  proposal.items = items
  if (Object.keys(validateProposal(proposal)).length) throw new Error('invalidFile')
  return proposal
}

export const formatMoney = (cents: number, currency: Currency, locale: Locale) =>
  new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-US', { style: 'currency', currency }).format(cents / 100)

export function createExample(locale: Locale = 'en'): Proposal {
  const today = new Date()
  const isoDate = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  const expires = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 14)
  const example: Proposal = {
    schemaVersion: 1, studioName: 'Juniper Studio', clientName: 'Bloom Coffee', clientEmail: 'hello@example.com',
    title: 'A fresh presence for Bloom.', issuedDate: isoDate(today), validUntil: isoDate(expires), currency: 'USD',
    summary: 'A thoughtful digital home for a coffee brand that brings people together. Clear stories, warm details, and an effortless experience on every screen.',
    scope: 'Discovery workshop & creative direction\nResponsive website design · 5 key pages\nAccessible component system & developer handoff',
    timeline: 'Week 01 · Discover & align\nWeeks 02–03 · Design & refine\nWeek 04 · Deliver & hand over',
    notes: 'Includes two rounds of feedback. Copywriting, hosting and third-party subscriptions are outside this scope. All company names and project details in this example are fictional.',
    items: [
      { id: 'discovery', description: 'Discovery & creative direction', quantity: '1', unitPrice: '600.00' },
      { id: 'design', description: 'Website design & component system', quantity: '1', unitPrice: '1800.00' },
      { id: 'handoff', description: 'Developer handoff & support', quantity: '4', unitPrice: '75.00' },
    ], discountPercent: '0', taxPercent: '0', depositPercent: '30',
  }
  if (locale === 'en') return example
  return {
    ...example, studioName: 'استوديو جونيبر', clientName: 'مقهى بلوم', title: 'حضور جديد لمقهى بلوم.',
    summary: 'مساحة رقمية مدروسة لعلامة قهوة تجمع الناس. قصص واضحة وتفاصيل دافئة وتجربة سلسة على كل الشاشات.',
    scope: 'ورشة اكتشاف وتحديد الاتجاه الإبداعي\nتصميم موقع متجاوب من خمس صفحات رئيسية\nنظام مكونات يراعي إمكانية الوصول وتسليم للمطور',
    timeline: 'الأسبوع الأول · الاكتشاف والاتفاق\nالأسبوعان الثاني والثالث · التصميم والمراجعة\nالأسبوع الرابع · التسليم',
    notes: 'يشمل العرض جولتين من الملاحظات. كتابة المحتوى والاستضافة والاشتراكات الخارجية خارج نطاق العمل. جميع أسماء الشركات وتفاصيل المشروع في هذا المثال خيالية.',
    items: [
      { ...example.items[0], description: 'الاكتشاف والاتجاه الإبداعي' },
      { ...example.items[1], description: 'تصميم الموقع ونظام المكونات' },
      { ...example.items[2], description: 'التسليم للمطور والدعم' },
    ],
  }
}
