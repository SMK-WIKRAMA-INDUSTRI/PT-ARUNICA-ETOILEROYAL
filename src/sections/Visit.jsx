import { useState } from 'react';
import { Decor } from '../components/Garnish.jsx';
import { useI18n } from '../i18n.jsx';

const DECOR = [
  { type: 'thyme', x: '1%', y: '12%', size: 70, rot: -24, depth: 1.4, spin: 40 },
  { type: 'pepper', x: '46%', y: '90%', size: 90, rot: 8, depth: 0.8, spin: -20, hideSm: true },
  { type: 'basil', x: '94%', y: '10%', size: 58, rot: 140, depth: 1.8, spin: 60, hideSm: true }
];

export default function Visit({ restaurant, hours, faq }) {
  const { t } = useI18n();
  const [openFaq, setOpenFaq] = useState(0);
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(restaurant.address)}`;

  return (
    <section id="visit" className="scene visit-scene" data-scene aria-labelledby="visit-title">
      <Decor items={DECOR} />
      <div className="container visit-grid">
        <div className="visit-info" data-reveal>
          <p className="eyebrow">{t('findUs')}</p>
          <h2 id="visit-title" className="h2">{t('lpVisitTitle')}</h2>
          <address className="visit-address">
            {restaurant.address}<br />
            <a href={`tel:${restaurant.phone.replace(/\s/g, '')}`}>{restaurant.phone}</a>
            <span aria-hidden="true"> · </span>
            <a href={`mailto:${restaurant.email}`}>{restaurant.email}</a>
          </address>
          <a className="btn btn-outline btn-sm" href={mapsUrl} target="_blank" rel="noreferrer">{t('directions')} ↗</a>

          <h3 className="label mt">{t('openingHours')}</h3>
          <dl className="hours">
            {hours.map(([day, time]) => (
              <div key={day}><dt>{day}</dt><dd>{time}</dd></div>
            ))}
          </dl>
          <h3 className="label mt">{t('dressCode')}</h3>
          <p className="visit-dress">{restaurant.dressCode}</p>
        </div>

        <div className="faq" data-reveal style={{ '--d': 2 }}>
          <h3 className="label">{t('questions')}</h3>
          {faq.map((f, i) => (
            <div key={f.q} className="faq-item">
              <h4>
                <button type="button" className="faq-q" aria-expanded={openFaq === i} aria-controls={`faq-${i}`} onClick={() => setOpenFaq(openFaq === i ? -1 : i)}>
                  <span>{f.q}</span>
                  <span aria-hidden="true">{openFaq === i ? '–' : '+'}</span>
                </button>
              </h4>
              {openFaq === i && <p id={`faq-${i}`} className="faq-a">{f.a}</p>}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
