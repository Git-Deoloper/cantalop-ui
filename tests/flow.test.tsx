import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import App from '../src/App'
import { ProposalBuilder } from '../src/ProposalBuilder'
import { createExample, MAX_IMPORT_BYTES, parseProposal } from '../src/model'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  document.documentElement.dir = 'ltr'
  document.documentElement.lang = 'en'
})

const preview = () => within(screen.getByRole('article', { name: 'Live preview' }))
const change = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const upload = (content: string) => {
  const file = new File([content], 'proposal.json', { type: 'application/json' })
  // jsdom does not implement File.text(); only the native file-read boundary is substituted.
  Object.defineProperty(file, 'text', { value: async () => content })
  fireEvent.change(screen.getByLabelText('Import JSON'), { target: { files: [file] } })
}
const blobText = (blob: Blob) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader()
  reader.onload = () => resolve(String(reader.result))
  reader.onerror = reject
  reader.readAsText(blob)
})

describe('complete proposal workflow', () => {
  it('edits client and project fields and immediately updates the document', () => {
    render(<App />)
    expect(preview().getByTestId('proposal-total').textContent).toBe('$2,700.00')
    change('Your studio', 'North Studio')
    change('Client name', 'River Books')
    change('Client email (optional)', 'team@example.com')
    change('Project title', 'A new home for stories')
    change('Project overview', 'A welcoming and accessible bookshop experience.')
    expect(preview().getByText('North Studio')).toBeTruthy()
    expect(preview().getByText('River Books')).toBeTruthy()
    expect(preview().getByText('team@example.com')).toBeTruthy()
    expect(preview().getByRole('heading', { name: 'A new home for stories' })).toBeTruthy()
    expect(preview().getByText('A welcoming and accessible bookshop experience.')).toBeTruthy()
    fireEvent.click(screen.getByRole('tab', { name: /Scope & delivery/ }))
    change('Included deliverables', 'A discovery session\nA finished design system')
    change('Timeline', 'Week 1: research\nWeek 2: delivery')
    expect(preview().getAllByRole('listitem')).toHaveLength(2)
    expect(preview().getByText('A finished design system')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Check proposal' }))
    expect(screen.getByRole('status').textContent).toMatch(/ready to review/)
  })

  it('adds and removes services and applies discount, tax, deposit, and currency', () => {
    render(<App />)
    fireEvent.click(screen.getByRole('tab', { name: /Services & pricing/ }))
    fireEvent.change(screen.getAllByLabelText('Qty')[0], { target: { value: '2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add a service' }))
    const last = within(screen.getByRole('group', { name: 'Service 4' }))
    fireEvent.change(last.getByLabelText('Service'), { target: { value: 'Editorial support' } })
    fireEvent.change(last.getByLabelText('Qty'), { target: { value: '2' } })
    fireEvent.change(last.getByLabelText('Unit price (USD)'), { target: { value: '250.00' } })
    change('Discount %', '10')
    change('Tax %', '5')
    change('Deposit %', '25')
    expect(preview().getByTestId('proposal-total').textContent).toBe('$3,591.00')
    expect(preview().getByText('$897.75')).toBeTruthy()
    expect(preview().getByText('$2,693.25')).toBeTruthy()
    change('Currency', 'EUR')
    expect(preview().getByTestId('proposal-total').textContent).toBe('€3,591.00')
    fireEvent.click(screen.getByRole('button', { name: 'Remove service 4' }))
    expect(preview().queryByText('Editorial support')).toBeNull()
    expect(preview().getByTestId('proposal-total').textContent).toBe('€3,118.50')
  })

  it('finds hidden errors, focuses the field, and only prints a valid proposal', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => {})
    render(<App />)
    change('Your studio', '')
    fireEvent.click(screen.getByRole('tab', { name: /Scope & delivery/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Print / save PDF' }))
    expect(print).not.toHaveBeenCalled()
    expect(screen.getByRole('alert').textContent).toMatch(/need attention/)
    const field = screen.getByLabelText('Your studio')
    expect(field.getAttribute('aria-invalid')).toBe('true')
    expect(document.getElementById(field.getAttribute('aria-describedby')!)?.textContent).toBe('Please fill in this field.')
    await waitFor(() => expect(document.activeElement).toBe(field))
    change('Your studio', 'North Studio')
    fireEvent.click(screen.getByRole('button', { name: 'Print / save PDF' }))
    expect(print).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('status').textContent).toMatch(/ready to review/)
  })

  it('does not export or print invalid numbers or pretend they are zero', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => {})
    render(<App />)
    fireEvent.click(screen.getByRole('tab', { name: /Services & pricing/ }))
    const price = screen.getAllByLabelText('Unit price (USD)')[0]
    fireEvent.change(price, { target: { value: '1e2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Export JSON' }))
    expect(screen.getByRole('alert').textContent).toMatch(/need attention/)
    expect(price.getAttribute('aria-invalid')).toBe('true')
    await waitFor(() => expect(document.activeElement).toBe(price))
    expect(preview().queryByTestId('proposal-total')).toBeNull()
    expect(preview().getByText(/Complete the highlighted amounts/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Print / save PDF' }))
    expect(print).not.toHaveBeenCalled()
  })

  it('switches Arabic direction and theme without discarding work, with RTL keyboard tabs', () => {
    render(<App />)
    change('Client name', 'مكتبة النهر')
    fireEvent.click(screen.getByRole('button', { name: 'عربي' }))
    expect(document.documentElement.lang).toBe('ar')
    expect(document.documentElement.dir).toBe('rtl')
    expect((screen.getByLabelText('اسم العميل') as HTMLInputElement).value).toBe('مكتبة النهر')
    const paper = screen.getByRole('article', { name: 'معاينة مباشرة' })
    expect(paper.getAttribute('dir')).toBe('rtl')
    expect(within(paper).getByText('مكتبة النهر')).toBeTruthy()
    const details = screen.getByRole('tab', { name: /التفاصيل الأساسية/ })
    fireEvent.keyDown(details, { key: 'ArrowLeft' })
    expect(screen.getByRole('tab', { name: /الخدمات والأسعار/ }).getAttribute('aria-selected')).toBe('true')
    fireEvent.keyDown(document.activeElement!, { key: 'End' })
    expect(screen.getByRole('tab', { name: /النطاق والتسليم/ }).getAttribute('aria-selected')).toBe('true')
    fireEvent.click(screen.getByRole('button', { name: 'المظهر: حجري' }))
    expect(paper.closest('.cantalop-app')?.getAttribute('data-theme')).toBe('midnight')
    fireEvent.click(screen.getByRole('button', { name: 'EN' }))
    expect(document.documentElement.dir).toBe('ltr')
    expect((screen.getByLabelText('Client name') as HTMLInputElement).value).toBe('مكتبة النهر')
  })

  it('exports an editable backup that can be imported with all fields intact', async () => {
    let savedBlob: Blob | undefined
    let download = ''
    const BrowserURL = URL
    vi.stubGlobal('URL', class extends BrowserURL {
      static createObjectURL(blob: Blob) { savedBlob = blob; return 'blob:proposal-test' }
      static revokeObjectURL() {}
    })
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { download = this.download })
    render(<App />)
    change('Project title', 'A portable project')
    change('Client name', 'عميل جديد')
    fireEvent.click(screen.getByRole('button', { name: 'Export JSON' }))
    expect(download).toBe('cantalop-proposal.json')
    expect(savedBlob?.type).toBe('application/json')
    const content = await blobText(savedBlob!)
    const parsed = parseProposal(content)
    expect(parsed.title).toBe('A portable project')
    expect(parsed.clientName).toBe('عميل جديد')
    change('Project title', 'Changed after export')
    upload(content)
    await waitFor(() => expect(screen.getByRole('status').textContent).toMatch(/Proposal imported/))
    expect((screen.getByLabelText('Project title') as HTMLInputElement).value).toBe('A portable project')
    expect(preview().getByText('عميل جديد')).toBeTruthy()
    expect((screen.getByLabelText('Import JSON') as HTMLInputElement).value).toBe('')
  })

  it('leaves the current work intact after corrupt, incompatible, or oversized imports', async () => {
    render(<App />)
    change('Project title', 'Keep this draft')
    for (const content of ['{broken', JSON.stringify({ ...createExample(), currency: ['USD'] }), ' '.repeat(MAX_IMPORT_BYTES + 1)]) {
      upload(content)
      await waitFor(() => expect(screen.getByRole('alert')).toBeTruthy())
      expect((screen.getByLabelText('Project title') as HTMLInputElement).value).toBe('Keep this draft')
      expect(preview().getByRole('heading', { name: 'Keep this draft' })).toBeTruthy()
    }
    expect(screen.getByRole('alert').textContent).toMatch(/200 KB/)
  })

  it('keeps imported HTML-looking content as text, never executable markup', async () => {
    render(<App />)
    const title = '<img src=x onerror="window.compromised=true">'
    upload(JSON.stringify({ ...createExample(), title }))
    await waitFor(() => expect(preview().getByRole('heading', { name: title })).toBeTruthy())
    expect(screen.getByRole('article', { name: 'Live preview' }).querySelector('img')).toBeNull()
  })

  it('restores the example only after confirmation', () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
    render(<App />)
    change('Project title', 'Keep this draft')
    fireEvent.click(screen.getByRole('button', { name: 'Restore example' }))
    expect((screen.getByLabelText('Project title') as HTMLInputElement).value).toBe('Keep this draft')
    confirm.mockReturnValue(true)
    fireEvent.click(screen.getByRole('button', { name: 'Restore example' }))
    expect((screen.getByLabelText('Project title') as HTMLInputElement).value).toBe(createExample().title)
    expect(screen.getByRole('status').textContent).toBe('Fictional example restored.')
  })

  it('supports independent reusable instances with unique labels and scoped keyboard focus', async () => {
    const onChange = vi.fn()
    render(<><ProposalBuilder initialProposal={{ ...createExample(), clientName: 'First client' }} /><ProposalBuilder initialProposal={{ ...createExample(), clientName: 'Second client' }} onChange={onChange} /></>)
    const regions = screen.getAllByRole('region', { name: 'The proposal studio' })
    const first = within(regions[0])
    const second = within(regions[1])
    const ids = [...document.querySelectorAll('[id]')].map(element => element.id)
    expect(new Set(ids).size).toBe(ids.length)
    fireEvent.change(second.getByLabelText('Your studio'), { target: { value: '' } })
    fireEvent.click(second.getByRole('button', { name: 'Check proposal' }))
    await waitFor(() => expect(document.activeElement).toBe(second.getByLabelText('Your studio')))
    expect((first.getByLabelText('Your studio') as HTMLInputElement).value).toBe('Juniper Studio')
    expect(onChange.mock.lastCall?.[0].studioName).toBe('')
  })
})
