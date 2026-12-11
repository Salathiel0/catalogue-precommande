// « À propos de nous » : présentation, secteur, localisation et carte interactive (Leaflet / OpenStreetMap)
import { t } from '../texts';
import { Clock, Mail, MapPin, MessageCircle, Navigation, Phone, Tag } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { whatsappLink } from '../lib/format';
import MapView from '../components/MapView';
import Reveal from '../components/ui/Reveal';
import Skeleton from '../components/ui/Skeleton';

export default function About() {
  const { shop, loading } = useShop();

  if (loading && !shop) return <div className="page container"><Skeleton h={40} w="50%" /><Skeleton h={300} r={26} style={{ marginTop: 20 }} /></div>;

  const name = shop?.name || t('common.defaultShopName');
  const address = [shop?.address, shop?.city].filter(Boolean).join(', ');
  const specialties = (shop?.specialties || '').split(/[,;\n]/).map((s) => s.trim()).filter(Boolean);
  const hasMap = Number.isFinite(shop?.latitude) && Number.isFinite(shop?.longitude);
  const presentation = shop?.about || shop?.description || t('about.fallback');

  return (
    <div className="page about container">
      <Reveal as="header" className="about-head">
        <h1 className="page-title">{t('about.title', { name })}</h1>
        {shop?.sector && <p className="chip about-sector"><Tag size={14} aria-hidden /> {shop?.sector}</p>}
      </Reveal>

      <div className="about-grid">
        <Reveal className="about-text">
          <section className="card pad">
            <h2 className="h-sm">{t('about.presentation')}</h2>
            <p className="about-body">{presentation}</p>
            {specialties.length > 0 && (
              <>
                <h3 className="h-xs">{t('about.specialties')}</h3>
                <div className="chips" style={{ marginTop: 0 }}>{specialties.map((s) => <span className="chip" key={s}>{s}</span>)}</div>
              </>
            )}
          </section>

          <section className="card pad">
            <h2 className="h-sm">{t('about.practical')}</h2>
            <ul className="info-list">
              {shop?.sector && <li><Tag size={20} aria-hidden /><div><strong>{t('about.sector')}</strong><span>{shop?.sector}</span></div></li>}
              {address && <li><MapPin size={20} aria-hidden /><div><strong>{t('about.location')}</strong><span>{address}</span></div></li>}
              {shop?.hours && <li><Clock size={20} aria-hidden /><div><strong>{t('landing.hours')}</strong><span style={{ whiteSpace: 'pre-line' }}>{shop?.hours}</span></div></li>}
              {shop?.whatsapp && <li><MessageCircle size={20} aria-hidden /><div><strong>WhatsApp</strong><a href={whatsappLink(shop.whatsapp)} target="_blank" rel="noreferrer">+{shop.whatsapp}</a></div></li>}
              {shop?.phone && <li><Phone size={20} aria-hidden /><div><strong>{t('landing.phone')}</strong><a href={`tel:${shop.phone}`}>{shop.phone}</a></div></li>}
              {shop?.email && <li><Mail size={20} aria-hidden /><div><strong>{t('landing.email')}</strong><a href={`mailto:${shop.email}`}>{shop.email}</a></div></li>}
            </ul>
          </section>
        </Reveal>

        <Reveal delay={0.1} className="about-map card">
          {hasMap ? (
            <>
              <MapView lat={shop.latitude} lng={shop.longitude} name={name} address={address} />
              <div className="about-map-foot">
                <span className="muted small">{address || t('about.mapHint')}</span>
                <a className="btn btn-primary btn-sm" href={`https://www.google.com/maps/dir/?api=1&destination=${shop.latitude},${shop.longitude}`} target="_blank" rel="noreferrer">
                  <Navigation size={16} aria-hidden /> {t('about.directions')}
                </a>
              </div>
            </>
          ) : (
            <div className="empty"><MapPin size={32} aria-hidden /><h3>{t('about.noMapTitle')}</h3><p>{t('about.noMapText')}</p></div>
          )}
        </Reveal>
      </div>
    </div>
  );
}
