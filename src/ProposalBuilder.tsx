import { useEffect, useId, useRef, useState } from 'react'
import { AmountSummary, Field, ProposalPreview, SectionHeading } from './components'
import { calculateTotals, createExample, formatMoney, MAX_IMPORT_BYTES, parseProposal, validateProposal } from './model'
import type { Currency, LineItem, Locale, Proposal } from './model'
import { messages } from './i18n'
import type { Messages } from './i18n'

export interface ProposalBuilderProps { locale?: Locale; initialProposal?: Proposal; onChange?: (proposal: Proposal) => void }

export function ProposalBuilder({ locale = 'en', initialProposal, onChange }: ProposalBuilderProps) {
  const instanceId = useId()
  const domId = (key: string) => `${instanceId}-${key}`
  const [proposal, setProposal] = useState<Proposal>(() => initialProposal ?? createExample(locale))
  const [checked, setChecked] = useState(false)
  const [status, setStatus] = useState<{ key: keyof Messages; error: boolean } | null>(null)
  const [activeSection, setActiveSection] = useState('details')
  const fileInput = useRef<HTMLInputElement>(null)
  const t = messages(locale)
  const errors = checked ? validateProposal(proposal) : {}
  const totals = calculateTotals(proposal)

  useEffect(() => { onChange?.(proposal) }, [onChange, proposal])

  const update = <K extends keyof Proposal>(key: K, value: Proposal[K]) => {
    setProposal(current => ({ ...current, [key]: value }))
    setStatus(null)
  }
  const updateItem = (id: string, key: keyof Omit<LineItem, 'id'>, value: string) =>
    update('items', proposal.items.map(item => item.id === id ? { ...item, [key]: value } : item))

  const check = () => {
    const validation = validateProposal(proposal)
    setChecked(true)
    if (Object.keys(validation).length) {
      setStatus({ key: 'validationFailed', error: true })
      const first = Object.keys(validation)[0]
      if (['studioName', 'clientName', 'clientEmail', 'title', 'issuedDate', 'validUntil', 'summary'].includes(first)) setActiveSection('details')
      else if (first.startsWith('item-') || ['items', 'discountPercent', 'taxPercent', 'depositPercent'].includes(first)) setActiveSection('services')
      else setActiveSection('scope')
      window.setTimeout(() => document.getElementById(domId(first))?.focus(), 0)
      return false
    }
    setStatus({ key: 'ready', error: false })
    return true
  }

  const exportJson = () => {
    if (!check()) return
    const url = URL.createObjectURL(new Blob([JSON.stringify(proposal, null, 2)], { type: 'application/json' }))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'cantalop-proposal.json'
    anchor.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    setStatus({ key: 'exported', error: false })
  }

  const importJson = async (file?: File) => {
    if (!file) return
    try {
      if (file.size > MAX_IMPORT_BYTES) throw new Error('fileTooLarge')
      const imported = parseProposal(await file.text())
      setProposal(imported)
      setChecked(false)
      setStatus({ key: 'imported', error: false })
    } catch (error) {
      setStatus({ key: error instanceof Error && error.message === 'fileTooLarge' ? 'fileTooLarge' : 'invalidFile', error: true })
    } finally {
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  const textField = (key: 'studioName' | 'clientName' | 'clientEmail' | 'title' | 'issuedDate' | 'validUntil', type = 'text') =>
    <Field id={domId(key)} label={t[key]} error={errors[key]} locale={locale}>
      <input id={domId(key)} value={proposal[key]} type={type} dir={type === 'date' ? 'ltr' : 'auto'} maxLength={key === 'clientEmail' ? 254 : 200}
        aria-invalid={Boolean(errors[key])} aria-describedby={errors[key] ? `${domId(key)}-error` : undefined}
        onChange={event => update(key, event.target.value)} />
    </Field>

  const textArea = (key: 'summary' | 'scope' | 'timeline' | 'notes', rows: number) =>
    <Field id={domId(key)} label={t[key]} error={errors[key]} locale={locale}>
      <textarea id={domId(key)} value={proposal[key]} rows={rows} dir="auto" maxLength={5000}
        placeholder={key === 'scope' ? t.scopePlaceholder : undefined} aria-invalid={Boolean(errors[key])}
        aria-describedby={errors[key] ? `${domId(key)}-error` : undefined} onChange={event => update(key, event.target.value)} />
    </Field>

  return <section className="flow-workspace" aria-label={t.proposalBuilder} dir={locale === 'ar' ? 'rtl' : 'ltr'}>
    <div className="workspace-toolbar">
      <div className="workspace-name"><span className="tiny-mark" aria-hidden="true">✳</span><span>{t.proposalBuilder}</span><span className="version">01</span></div>
      <div className="toolbar-actions">
        <button className="button button-quiet" onClick={() => fileInput.current?.click()}><span aria-hidden="true">↑</span>{t.importJson}</button>
        <button className="button button-quiet" onClick={exportJson}><span aria-hidden="true">↓</span>{t.exportJson}</button>
        <input className="visually-hidden" ref={fileInput} type="file" accept=".json,application/json" aria-label={t.importJson} onChange={event => void importJson(event.target.files?.[0])} />
        <button className="button button-primary" onClick={() => { if (check()) window.print() }}>{t.print}<span aria-hidden="true">↗</span></button>
      </div>
    </div>
    {status && <div className={`status-message ${status.error ? 'status-error' : 'status-success'}`} role={status.error ? 'alert' : 'status'}>{t[status.key]}</div>}
    <div className="workspace-body">
      <div className="editor-pane">
        <div className="pane-heading"><h2>{t.edit}</h2><span className="step-indicator">{activeSection === 'details' ? '01' : activeSection === 'services' ? '02' : '03'} / 03</span></div>
        <div className="editor-tabs" role="tablist" aria-label={t.edit}>
          {(['details', 'services', 'scope'] as const).map((section, index) => <button key={section} id={domId(`tab-${section}`)} role="tab" aria-selected={activeSection === section} aria-controls={domId(`panel-${section}`)} tabIndex={activeSection === section ? 0 : -1}
            onClick={() => setActiveSection(section)} onKeyDown={event => {
              if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return
              event.preventDefault()
              const direction = (event.key === 'ArrowRight' ? 1 : -1) * (locale === 'ar' ? -1 : 1)
              const next = event.key === 'Home' ? 0 : event.key === 'End' ? 2 : (index + direction + 3) % 3
              const key = ['details', 'services', 'scope'][next]
              setActiveSection(key)
              document.getElementById(domId(`tab-${key}`))?.focus()
            }}><span>0{index + 1}</span>{t[section === 'scope' ? 'scopeSection' : section]}</button>)}
        </div>
        <form noValidate onSubmit={event => { event.preventDefault(); check() }}>
          <div role="tabpanel" id={domId('panel-details')} aria-labelledby={domId('tab-details')} hidden={activeSection !== 'details'}>
            <SectionHeading number="01" title={t.details} description={t.detailsHint} />
            <div className="form-stack">{textField('studioName')}<div className="form-grid">{textField('clientName')}{textField('clientEmail', 'email')}</div>{textField('title')}<div className="form-grid">{textField('issuedDate', 'date')}{textField('validUntil', 'date')}</div>{textArea('summary', 5)}</div>
          </div>
          <div role="tabpanel" id={domId('panel-services')} aria-labelledby={domId('tab-services')} hidden={activeSection !== 'services'}>
            <SectionHeading number="02" title={t.services} description={t.servicesHint} />
            <Field id={domId('currency')} label={t.currency} hint={t.currencyHint} locale={locale}><select id={domId('currency')} aria-describedby={`${domId('currency')}-hint`} value={proposal.currency} onChange={event => update('currency', event.target.value as Currency)}><option value="USD">USD · US dollar</option><option value="EUR">EUR · Euro</option><option value="EGP">EGP · Egyptian pound</option></select></Field>
            <div className="line-items" id={domId('items')} tabIndex={-1}>
              {proposal.items.map((item, index) => <fieldset className="line-item" key={item.id}><legend>{t.description} {index + 1}</legend><button type="button" className="remove-item" disabled={proposal.items.length <= 1} onClick={() => update('items', proposal.items.filter(entry => entry.id !== item.id))} aria-label={`${t.removeItem} ${index + 1}`}>×</button>
                <Field id={domId(`item-${item.id}-description`)} label={t.description} error={errors[`item-${item.id}-description`]} locale={locale}><input id={domId(`item-${item.id}-description`)} value={item.description} dir="auto" maxLength={500} aria-invalid={Boolean(errors[`item-${item.id}-description`])} aria-describedby={errors[`item-${item.id}-description`] ? `${domId(`item-${item.id}-description`)}-error` : undefined} onChange={event => updateItem(item.id, 'description', event.target.value)} /></Field>
                <div className="form-grid"><Field id={domId(`item-${item.id}-quantity`)} label={t.quantity} error={errors[`item-${item.id}-quantity`]} locale={locale}><input id={domId(`item-${item.id}-quantity`)} inputMode="decimal" value={item.quantity} dir="ltr" maxLength={12} aria-invalid={Boolean(errors[`item-${item.id}-quantity`])} aria-describedby={errors[`item-${item.id}-quantity`] ? `${domId(`item-${item.id}-quantity`)}-error` : undefined} onChange={event => updateItem(item.id, 'quantity', event.target.value)} /></Field><Field id={domId(`item-${item.id}-unitPrice`)} label={`${t.unitPrice} (${proposal.currency})`} error={errors[`item-${item.id}-unitPrice`]} locale={locale}><input id={domId(`item-${item.id}-unitPrice`)} inputMode="decimal" value={item.unitPrice} dir="ltr" maxLength={12} aria-invalid={Boolean(errors[`item-${item.id}-unitPrice`])} aria-describedby={errors[`item-${item.id}-unitPrice`] ? `${domId(`item-${item.id}-unitPrice`)}-error` : undefined} onChange={event => updateItem(item.id, 'unitPrice', event.target.value)} /></Field></div>
              </fieldset>)}
            </div>
            <button type="button" className="button button-outline add-service" disabled={proposal.items.length >= 30} onClick={() => update('items', [...proposal.items, { id: crypto.randomUUID(), description: '', quantity: '1', unitPrice: '0.00' }])}><span aria-hidden="true">＋</span>{t.addItem}</button>
            <div className="payment-settings"><h4>{t.terms}</h4><div className="form-grid three-columns">{(['discountPercent', 'taxPercent', 'depositPercent'] as const).map(key => <Field key={key} id={domId(key)} label={t[key]} error={errors[key]} locale={locale}><input id={domId(key)} inputMode="decimal" dir="ltr" value={proposal[key]} maxLength={6} aria-invalid={Boolean(errors[key])} aria-describedby={errors[key] ? `${domId(key)}-error` : undefined} onChange={event => update(key, event.target.value)} /></Field>)}</div><p className="form-hint">{t.estimate}</p><AmountSummary proposal={proposal} locale={locale} /></div>
          </div>
          <div role="tabpanel" id={domId('panel-scope')} aria-labelledby={domId('tab-scope')} hidden={activeSection !== 'scope'}>
            <SectionHeading number="03" title={t.scopeSection} description={t.scopeHint} />
            <div className="form-stack">{textArea('scope', 6)}{textArea('timeline', 5)}{textArea('notes', 5)}</div>
          </div>
          <div className="editor-footer"><button type="submit" className="button button-dark">{t.check}<span aria-hidden="true">✓</span></button><button type="button" className="text-button" onClick={() => {
            if (!window.confirm(t.resetConfirm)) return
            setProposal(createExample(locale)); setChecked(false); setStatus({ key: 'restored', error: false })
          }}>{t.reset}</button></div>
        </form>
        <p className="privacy-note"><span aria-hidden="true">◈</span>{t.privacy}</p>
      </div>
      <div className="preview-pane">
        <div className="preview-toolbar"><span>{t.preview}</span><span className="live-label"><i />{t.live}</span><span className="preview-format">A4 / PDF</span></div>
        <div className="paper-surround"><ProposalPreview proposal={proposal} locale={locale} /></div>
        <div className="preview-bottom"><span>{t.total}</span><strong><bdi>{totals ? formatMoney(totals.total, proposal.currency, locale) : '—'}</bdi></strong></div>
      </div>
    </div>
  </section>
}
