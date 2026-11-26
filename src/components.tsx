import type { ReactNode } from 'react'
import { calculateTotals, formatMoney } from './model'
import type { ErrorCode, Locale, Proposal } from './model'
import { messages } from './i18n'

export function Field({ id, label, error, locale, children, hint }: { id: string; label: string; error?: ErrorCode; locale: Locale; children: ReactNode; hint?: string }) {
  return <div className={`field${error ? ' has-error' : ''}`}>
    <label htmlFor={id}>{label}</label>{children}
    {error ? <small id={`${id}-error`} className="field-error">{messages(locale)[error]}</small> : hint ? <small id={`${id}-hint`}>{hint}</small> : null}
  </div>
}

export function SectionHeading({ number, title, description }: { number: string; title: string; description: string }) {
  return <div className="section-heading"><span className="section-number" aria-hidden="true">{number}</span><div><h3>{title}</h3><p>{description}</p></div></div>
}

export function AmountSummary({ proposal, locale }: { proposal: Proposal; locale: Locale }) {
  const t = messages(locale)
  const totals = calculateTotals(proposal)
  if (!totals) return <p className="calculation-note">{t.incomplete}</p>
  const money = (value: number) => <bdi>{formatMoney(value, proposal.currency, locale)}</bdi>
  return <dl className="amount-summary">
    <div><dt>{t.subtotal}</dt><dd>{money(totals.subtotal)}</dd></div>
    {totals.discount > 0 && <div><dt>{t.discount} <bdi>({proposal.discountPercent}%)</bdi></dt><dd>−{money(totals.discount)}</dd></div>}
    {totals.tax > 0 && <div><dt>{t.tax} <bdi>({proposal.taxPercent}%)</bdi></dt><dd>{money(totals.tax)}</dd></div>}
    <div className="grand-total"><dt>{t.total}</dt><dd data-testid="proposal-total">{money(totals.total)}</dd></div>
    <div className="deposit-line"><dt>{t.deposit} <bdi>({proposal.depositPercent}%)</bdi></dt><dd>{money(totals.deposit)}</dd></div>
    <div><dt>{t.balance}</dt><dd>{money(totals.balance)}</dd></div>
  </dl>
}

export function ProposalPreview({ proposal, locale }: { proposal: Proposal; locale: Locale }) {
  const t = messages(locale)
  const totals = calculateTotals(proposal)
  const date = (value: string) => {
    const parsed = new Date(`${value}T12:00:00Z`)
    return Number.isFinite(parsed.getTime()) ? new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-US', { dateStyle: 'medium', timeZone: 'UTC' }).format(parsed) : '—'
  }
  return <article className="proposal-paper" dir={locale === 'ar' ? 'rtl' : 'ltr'} aria-label={t.preview}>
    <div className="paper-topline"><span className="studio-mark" aria-hidden="true">✳</span><span className="studio-wordmark"><bdi>{proposal.studioName || '—'}</bdi></span><span className="paper-type">{t.proposal}</span></div>
    <div className="paper-title"><span className="paper-kicker">{t.preparedFor} <bdi>{proposal.clientName || '—'}</bdi></span>{proposal.clientEmail && <span className="paper-client-email"><bdi>{proposal.clientEmail}</bdi></span>}<h2 dir="auto">{proposal.title || '—'}</h2><div className="paper-dates"><span>{t.issuedDate}<strong><bdi>{date(proposal.issuedDate)}</bdi></strong></span><span>{t.validUntil}<strong><bdi>{date(proposal.validUntil)}</bdi></strong></span></div></div>
    <section className="paper-section"><h3><span>01</span>{t.overview}</h3><p dir="auto">{proposal.summary || '—'}</p></section>
    <section className="paper-section"><h3><span>02</span>{t.deliverables}</h3><ul className="deliverables">{proposal.scope.split('\n').filter(line => line.trim()).map((line, index) => <li key={index}><span aria-hidden="true">↗</span><bdi>{line}</bdi></li>)}</ul></section>
    <section className="paper-section"><h3><span>03</span>{t.investment}</h3><div className="paper-table-wrap"><table className="paper-table"><thead><tr><th>{t.description}</th><th>{t.quantity}</th><th>{t.amount}</th></tr></thead><tbody>{proposal.items.map((item, index) => <tr key={item.id}><td><bdi>{item.description || '—'}</bdi></td><td><bdi>{item.quantity || '—'}</bdi></td><td><bdi>{totals ? formatMoney(totals.lines[index], proposal.currency, locale) : '—'}</bdi></td></tr>)}</tbody></table></div><AmountSummary proposal={proposal} locale={locale} /></section>
    <section className="paper-section"><h3><span>04</span>{t.schedule}</h3><p className="preserve-lines" dir="auto">{proposal.timeline || '—'}</p></section>
    {proposal.notes && <section className="paper-notes"><h3>{t.noteLabel}</h3><p dir="auto">{proposal.notes}</p></section>}
    <footer className="paper-footer"><span>{t.draft}</span><span>{t.noPayment}</span></footer>
  </article>
}
