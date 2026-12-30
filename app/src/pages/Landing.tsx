import { Link } from 'react-router-dom'
import { useAppState } from '../lib/useStore'
import { useT } from '../lib/i18n'
import LangSelect from '../lib/LangSelect'
import imgHero from '../assets/lp/hero-bg.jpg'
import imgBooks from '../assets/lp/books-bg.jpg'
import imgLibertyBg from '../assets/lp/liberty-bg.jpg'

/** 실제 설계 값 (config/durations.json + data/syllabus/*_basic.json 산출) */
const PLANS = [
  { key: 'f1', weeks: 26, days: 130, topics: 127, daily: 120, scope: 'lpScopeF1' },
  { key: 'f2', weeks: 26, days: 130, topics: 114, daily: 120, scope: 'lpScopeF2' },
  { key: 'f3', weeks: 26, days: 130, topics: 166, daily: 120, scope: 'lpScopeF3' },
  { key: '6m', weeks: 26, days: 130, topics: 441, daily: 240, scope: 'lpScope6m' },
  { key: '1y', weeks: 52, days: 260, topics: 527, daily: 180, scope: 'lpScope1y' },
] as const

export default function Landing() {
  const { t, lang } = useT()
  const { profile } = useAppState()

  const cta = profile
    ? { to: profile.role === 'admin' ? '/admin' : '/today', label: t.lpCtaContinue }
    : { to: '/login', label: t.lpCta }

  const features = [
    [t.lpF1t, t.lpF1d], [t.lpF2t, t.lpF2d], [t.lpF3t, t.lpF3d],
    [t.lpF4t, t.lpF4d], [t.lpF5t, t.lpF5d], [t.lpF6t, t.lpF6d],
    [t.lpF7t, t.lpF7d], [t.lpF8t, t.lpF8d], [t.lpF9t, t.lpF9d],
  ]
  const steps = [
    [t.lpH1t, t.lpH1d], [t.lpH2t, t.lpH2d], [t.lpH3t, t.lpH3d],
  ]
  const durLabel: Record<string, string> = {
    f1: t.df1, f2: t.df2, f3: t.df3,
    '6m': { ko: 'GED 6개월', en: 'GED · 6 months', my: 'GED · 6 လ', th: 'GED · 6 เดือน' }[lang],
    '1y': { ko: 'GED 1년', en: 'GED · 1 year', my: 'GED · 1 နှစ်', th: 'GED · 1 ปี' }[lang],
  }

  return (
    <div className="lp">
      {/* ───────────────────────── 히어로 */}
      <section className="lp-hero">
        <div className="lp-hero-photo" style={{ backgroundImage: `url(${imgHero})` }} aria-hidden="true" />
        <div className="lp-hero-veil" aria-hidden="true" />

        <header className="lp-nav">
          <div className="lp-brand">
            <span className="lp-brand-mark" aria-hidden="true" />
            {t.appName}
          </div>
          <div className="lp-nav-right">
            <LangSelect className="lp-navbtn" />
            <Link className="lp-navbtn solid" to="/login">{t.lpCtaLogin}</Link>
          </div>
        </header>

        <div className="lp-hero-inner">
          <div className="lp-hero-text">
            <p className="lp-eyebrow lp-fade" style={{ animationDelay: '40ms' }}>{t.lpTagline}</p>
            <h1 className="lp-fade" style={{ animationDelay: '120ms' }}>
              {t.lpTitle1}<br /><em>{t.lpTitle2}</em>
            </h1>
            <p className="lp-sub lp-fade" style={{ animationDelay: '200ms' }}>{t.lpSub}</p>
            <div className="lp-hero-actions lp-fade" style={{ animationDelay: '280ms' }}>
              <Link className="lp-btn" to={cta.to}>{cta.label}</Link>
              <ul className="lp-badges">
                <li>{t.lpBadge1}</li><li>{t.lpBadge2}</li><li>{t.lpBadge3}</li>
              </ul>
            </div>
          </div>

          {/* 오늘의 계획표 전표 */}
          <div className="lp-slip lp-fade" style={{ animationDelay: '380ms' }}>
            <div className="lp-slip-head">
              <span className="lp-slip-title">{t.lpSlipTitle} · {t.df1}</span>
              <span className="lp-slip-day">042<span>/130</span></span>
            </div>
            <ol className="lp-slip-rows">
              <li className="done">
                <span className="lp-slip-state">{t.lpSlipDone}</span>
                <span className="lp-slip-name">{t.warmupTitle}</span>
                <span className="lp-slip-min">10</span>
              </li>
              <li className="now">
                <span className="lp-slip-state">{t.lpSlipNow}</span>
                <span className="lp-slip-name">{t.english}{t.studySuffix}</span>
                <span className="lp-slip-min">63</span>
              </li>
              <li>
                <span className="lp-slip-state">{t.lpSlipLock}</span>
                <span className="lp-slip-name">{t.math}{t.studySuffix}</span>
                <span className="lp-slip-min">42</span>
              </li>
              <li>
                <span className="lp-slip-state">{t.lpSlipLock}</span>
                <span className="lp-slip-name">{t.checkinTitle}</span>
                <span className="lp-slip-min">5</span>
              </li>
            </ol>
            <div className="lp-slip-foot">
              <span className="lp-slip-bar"><i style={{ width: '32%' }} /></span>
              <span className="lp-slip-pct">32%</span>
            </div>
          </div>
        </div>

        <dl className="lp-figures">
          <div><dt>2,139</dt><dd>{t.lpStat1}</dd></div>
          <div><dt>5</dt><dd>{t.lpStat2}</dd></div>
          <div><dt>4</dt><dd>{t.lpStat3}</dd></div>
          <div><dt>2–4</dt><dd>{t.lpStat4}</dd></div>
        </dl>
      </section>

      {/* ───────────────────────── 기간 설계 (핵심 콘텐츠) */}
      <section className="lp-section lp-plan">
        <div className="lp-head">
          <p className="lp-kicker">{t.lpKick2}</p>
          <h2>{t.lpPlanTitle}</h2>
          <p className="lp-lede">{t.lpPlanSub}</p>
        </div>

        <div className="lp-table-wrap">
          <table className="lp-table">
            <thead>
              <tr>
                <th scope="col">{t.lpColDur}</th>
                <th scope="col" className="num">{t.lpColWeeks}</th>
                <th scope="col" className="num">{t.lpColDays}</th>
                <th scope="col" className="num">{t.lpColTopics}</th>
                <th scope="col" className="num">{t.lpColDaily}</th>
                <th scope="col">{t.lpColScope}</th>
              </tr>
            </thead>
            <tbody>
              {PLANS.map(p => (
                <tr key={p.key}>
                  <th scope="row">{durLabel[p.key]}</th>
                  <td className="num">{p.weeks}<span>{t.lpDurUnitW}</span></td>
                  <td className="num">{p.days}<span>{t.lpDurUnitD}</span></td>
                  <td className="num">{p.topics}<span>{t.lpDurUnitV}</span></td>
                  <td className="num">{p.daily}<span>{t.lpDurUnitM}</span></td>
                  <td className="scope">
                    <span className="lp-meter" aria-hidden="true">
                      <i style={{ width: `${Math.round((p.topics / 527) * 100)}%` }} />
                    </span>
                    {t[p.scope]}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="lp-note">{t.lpPlanFoot}</p>

      </section>

      {/* ───────────────────────── 하루 구조 */}
      <section className="lp-section lp-day">
        <div className="lp-head">
          <p className="lp-kicker">{t.lpKick1}</p>
          <h2>{t.lpDayTitle}</h2>
          <p className="lp-lede">{t.lpDaySub}</p>
        </div>
        <div className="lp-day-grid">
          <ol className="lp-session">
            <li><span className="lp-session-min">10</span>
              <span><b>{t.lpDayWarm}</b>{t.lpDayWarmD}</span></li>
            <li className="main"><span className="lp-session-min">105</span>
              <span><b>{t.lpDayTrack}</b>{t.lpDayTrackD}</span></li>
            <li><span className="lp-session-min">5</span>
              <span><b>{t.lpDayCheck}</b>{t.lpDayCheckD}</span></li>
          </ol>
          <div className="lp-day-side">
            <h3>{t.lpRatioTitle}</h3>
            <div className="lp-ratio">
              <i className="v">{t.lpRatioVideo}</i><i className="q">{t.lpRatioQuiz}</i>
            </div>
            <p className="lp-note">{t.lpRatioNote}</p>
            <h3 className="lp-day-h2">{t.lpReviewTitle}</h3>
            <ol className="lp-spaced">
              <li>{t.lpRhythmNew}</li><li>{t.lpRhythmReview}</li><li>{t.lpRhythmNew}</li><li>{t.lpRhythmReview}</li>
              <li className="grad">{t.lpReviewGrad}</li>
            </ol>
            <p className="lp-note">{t.lpReviewNote}</p>
            <h3 className="lp-day-h2">{t.lpSpacedTitle}</h3>
            <ol className="lp-spaced">
              {[1, 3, 7, 21].map((n) => <li key={n}>{t.lpSpacedDay(n)}</li>)}
              <li className="grad">{t.lpSpacedGrad}</li>
            </ol>
            <p className="lp-note">{t.lpSpacedNote}</p>
          </div>
        </div>
      </section>

      {/* ───────────────────────── 인용 배너 */}
      <section className="lp-banner" style={{ backgroundImage: `url(${imgBooks})` }}>
        <blockquote className="lp-quote">{t.lpQuote.replace(/^"|"$/g, '')}</blockquote>
      </section>

      {/* ───────────────────────── 기능 */}
      <section className="lp-section lp-feats">
        <div className="lp-head">
          <p className="lp-kicker">{t.lpKick1}</p>
          <h2>{t.lpFeatTitle}</h2>
        </div>
        <div className="lp-grid">
          {features.map(([title, desc], i) => (
            <article key={title} className="lp-feature">
              <span className="lp-feature-n">{String(i + 1).padStart(2, '0')}</span>
              <h3>{title}</h3>
              <p>{desc}</p>
            </article>
          ))}
        </div>
        <ul className="lp-subjects">
          <li>{t.math}</li><li>{t.english}</li><li>{t.science}</li><li>{t.social}</li>
        </ul>
      </section>

      {/* ───────────────────────── 시작 3단계 (노선도) */}
      <section className="lp-section lp-how">
        <div className="lp-head">
          <p className="lp-kicker">{t.lpKick3}</p>
          <h2>{t.lpHowTitle}</h2>
        </div>
        <ol className="lp-route">
          {steps.map(([title, desc], i) => (
            <li key={title}>
              <span className="lp-route-n">{i + 1}</span>
              <h3>{title}</h3>
              <p>{desc}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* ───────────────────────── 콘텐츠 제작 과정 */}
      <section className="lp-section lp-pipe">
        <div className="lp-head">
          <p className="lp-kicker">{t.lpKick1}</p>
          <h2>{t.lpPipeTitle}</h2>
          <p className="lp-lede">{t.lpPipeSub}</p>
        </div>
        <ol className="lp-pipe-steps">
          {([[t.lpPipe1t, t.lpPipe1d, t.lpPipe1n], [t.lpPipe2t, t.lpPipe2d, t.lpPipe2n],
             [t.lpPipe3t, t.lpPipe3d, t.lpPipe3n], [t.lpPipe4t, t.lpPipe4d, t.lpPipe4n],
             [t.lpPipe5t, t.lpPipe5d, t.lpPipe5n]] as const).map(([title, desc, num], i) => (
            <li key={title}>
              <span className="lp-pipe-n">{String(i + 1).padStart(2, '0')}</span>
              <h3>{title}</h3>
              <p>{desc}</p>
              <span className="lp-pipe-num">{num}</span>
            </li>
          ))}
        </ol>
      </section>

      {/* ───────────────────────── 마무리 CTA */}
      <section className="lp-band">
        <div className="lp-band-photo" style={{ backgroundImage: `url(${imgLibertyBg})` }} aria-hidden="true" />
        <div className="lp-band-inner">
          <h2>{t.lpBandTitle}</h2>
          <p>{t.lpBandSub}</p>
          <Link className="lp-btn light" to={cta.to}>{cta.label}</Link>
        </div>
      </section>

      <footer className="lp-foot">{t.lpFootNote} · Photos: Unsplash</footer>
    </div>
  )
}
