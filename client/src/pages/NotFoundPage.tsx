import { ArrowRight, Globe, House } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Link } from 'react-router'
import lostParcel from '../assets/lost-parcel.webp'
import { useI18n } from '../lib/i18n'
import './NotFoundPage.css'

export default function NotFoundPage() {
  const { lang, setLang, t } = useI18n()
  const headingRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true })
  }, [])

  return (
    <div className="not-found">
      <header className="not-found__header">
        <Link to="/" className="not-found__brand">
          <img src="/favicon.svg" width="36" height="36" alt="" />
          <span>Nopiko <span className="text-orange-300">Ecom</span></span>
        </Link>
        <button
          type="button"
          className="not-found__language"
          aria-label={t('nav.langTooltip')}
          onClick={() => setLang(lang === 'vi' ? 'en' : 'vi')}
        >
          <Globe size={16} aria-hidden="true" />
          <span aria-hidden="true">{lang.toUpperCase()}</span>
        </button>
      </header>

      <main className="not-found__main" aria-labelledby="not-found-heading">
        <div className="not-found__copy">
          <h1 id="not-found-heading" ref={headingRef} tabIndex={-1}>
            <span className="not-found__code">404</span>
            <span className="not-found__title">{t('notFound.title')}</span>
          </h1>
          <p className="not-found__description">{t('notFound.desc')}</p>
          <Link to="/" className="not-found__home">
            <House size={19} aria-hidden="true" />
            {t('common.backHome')}
            <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </div>
        <div className="not-found__art" aria-hidden="true">
          <img className="not-found__moon" src={lostParcel} width="1024" height="1024" alt="" />
          <img className="not-found__parcel" src={lostParcel} width="1024" height="1024" alt="" />
        </div>
      </main>
    </div>
  )
}
