import { useEffect, useState } from 'react'
import { ProposalBuilder } from './ProposalBuilder'
import { messages } from './i18n'
import type { Locale, Theme } from './model'

export default function App() {
  const [locale, setLocale] = useState<Locale>('en')
  const [theme, setTheme] = useState<Theme>('stone')
  const t = messages(locale)
  useEffect(() => { document.documentElement.lang = locale; document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr' }, [locale])
  return <div className="cantalop-app" data-theme={theme}>
    <header className="site-header"><a href="#top" className="brand" aria-label="Cantalop UI home"><span className="brand-symbol" aria-hidden="true">c</span><span>Cantalop<span className="brand-ui">UI</span></span></a><span className="header-label">{t.gallery}</span><div className="preferences"><div className="segmented" role="group" aria-label={t.language}><button aria-pressed={locale === 'en'} onClick={() => setLocale('en')} lang="en">EN</button><button aria-pressed={locale === 'ar'} onClick={() => setLocale('ar')} lang="ar">عربي</button></div><button className="theme-button" aria-label={`${t.theme}: ${theme === 'stone' ? t.stone : t.midnight}`} onClick={() => setTheme(theme === 'stone' ? 'midnight' : 'stone')}><span aria-hidden="true">{theme === 'stone' ? '◐' : '◑'}</span><span>{theme === 'stone' ? t.stone : t.midnight}</span></button><a className="github-link" href="https://github.com/Git-Deoloper/cantalop-ui" aria-label={t.source}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 19c-4 1-4-2-6-2m12 4v-4a3.5 3.5 0 0 0-1-3c3 0 6-1.5 6-5a4 4 0 0 0-1-3c0-1 .1-2-.2-3-1 0-2.7.8-3.8 1a12 12 0 0 0-6 0c-1.1-.2-2.8-1-3.8-1-.3 1-.2 2-.2 3a4 4 0 0 0-1 3c0 3.5 3 5 6 5a3.5 3.5 0 0 0-1 3v4" /></svg></a></div></header>
    <main id="top">
      <section className="hero"><div className="hero-content"><p className="eyebrow"><span />{t.openSource}</p><h1>{t.headline}</h1><p className="hero-intro">{t.intro}</p></div><div className="hero-detail" aria-hidden="true"><div className="orbit-lines"><span>01</span><span>↗</span></div><p>FORM / FUNCTION<br />IN GOOD COMPANY.</p></div></section>
      <section className="flow-intro"><div><span className="flow-label">{t.flowNumber}</span><h2>{t.proposalBuilder}</h2><p>{t.flowDescription}</p></div><div className="example-caption"><span className="caption-dot" />{t.exampleNote}<small>{t.localNote}</small></div></section>
      <ProposalBuilder locale={locale} />
      <section className="collection-details"><p className="eyebrow">{t.builtFor}</p><div className="feature-grid">{(['One', 'Two', 'Three'] as const).map((number, index) => <article key={number}><span className="feature-number">0{index + 1}</span><h3>{t[`feature${number}`]}</h3><p>{t[`feature${number}Text`]}</p></article>)}</div><div className="source-callout"><div><h2>{t.useFlow}</h2><p>React · TypeScript · CSS · MIT</p></div><a className="button button-dark" href="https://github.com/Git-Deoloper/cantalop-ui">{t.source} <span aria-hidden="true">↗</span></a><a className="text-button" href="https://github.com/Git-Deoloper/cantalop-ui/blob/main/docs/INTEGRATION.md">{t.docs}</a></div></section>
    </main>
    <footer className="site-footer"><span>{t.footer}</span><span>Cantalop UI <span className="muted">/</span> v0.1</span></footer>
  </div>
}
