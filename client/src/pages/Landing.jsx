// Page d'accueil publique : hero animé (parallax léger), articles en vedette, infos de la boutique
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { t } from '../texts';
import { motion, useScroll, useTransform } from 'framer-motion';
import { ArrowRight, Clock, Info, Mail, MapPin, MessageCircle, PackageCheck, Phone, Send, Sparkles, Store } from 'lucide-react';
import { api, assetUrl } from '../lib/api';
import { formatPrice, whatsappLink } from '../lib/format';
import { useAuth } from '../context/AuthContext';
import { useShop } from '../context/ShopContext';
import { homeFor } from '../components/layout/RouteGuards';
import { PublicFooter, PublicHeader } from '../components/layout/PublicChrome';
import { LinkButton } from '../components/ui/Button';
import Reveal from '../components/ui/Reveal';
import Skeleton from '../components/ui/Skeleton';
import ArticleImage from '../components/ui/ArticleImage';
import ArticleCard from '../components/ArticleCard';
import { EmptyIllustration } from '../components/ui/EmptyState';

function Hero({ shop, featured, loading }) {
  const ref = useRef(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const yText = useTransform(scrollYProgress, [0, 1], [0, 70]);
  const yStack = useTransform(scrollYProgress, [0, 1], [0, -50]);
  const banner = assetUrl(shop?.banner);
  const stack = featured.filter((a) => a.image).slice(0, 3);

  return (
    <section className="hero" ref={ref} style={banner ? { '--banner': `url(${banner})` } : undefined} data-banner={!!banner}>
      <div className="container hero-grid">
        <motion.div className="hero-copy" style={{ y: yText }}>
          {loading ? (
            <>
              <Skeleton h={56} w="80%" />
              <Skeleton h={20} w="95%" style={{ marginTop: 18 }} />
              <Skeleton h={20} w="70%" style={{ marginTop: 8 }} />
            </>
          ) : (
            <>
              {shop?.city && (
                <motion.p className="hero-city" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
                  <MapPin size={16} aria-hidden /> {shop.city}
                </motion.p>
              )}
              <motion.h1 initial={{ opacity: 0, y: 26 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}>
                {shop?.name || t('common.defaultShopName')}
              </motion.h1>
              <motion.p className="hero-lead" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.24, duration: 0.6 }}>
                {shop?.description || t('landing.defaultLead')}
              </motion.p>
            </>
          )}
          <motion.div className="row-wrap" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.36, duration: 0.6 }}>
            <LinkButton to="/register" variant="accent" size="lg" icon={Sparkles}>{t('auth.registerCta')}</LinkButton>
            <LinkButton to="/login" variant="ghost" size="lg" className="on-hero">{t('auth.loginCta')}</LinkButton>
          </motion.div>
        </motion.div>

        <motion.div className="hero-stack" style={{ y: yStack }} aria-hidden={stack.length > 0}>
          {stack.length > 0 ? (
            stack.map((a, i) => {
              const rot = [-8, 2, 9][i];
              const x = [-122, 0, 122][i];
              const y = [20, 0, 28][i];
              return (
                <motion.figure
                  key={a.id}
                  className="stack-card"
                  style={{ zIndex: i + 1 }}
                  initial={{ opacity: 0, y: 80, rotate: 0, x: 0 }}
                  animate={{ opacity: 1, y, rotate: rot, x }}
                  transition={{ delay: 0.45 + i * 0.14, type: 'spring', stiffness: 120, damping: 14 }}
                  whileHover={{ rotate: 0, y: -10, zIndex: 9, transition: { type: 'spring', stiffness: 300 } }}
                >
                  <ArticleImage src={a.image} alt="" />
                  <figcaption>
                    <strong className="clamp-2">{a?.name}</strong>
                    <span>{formatPrice(a.price)}</span>
                  </figcaption>
                </motion.figure>
              );
            })
          ) : (
            <div className="stack-empty"><EmptyIllustration /></div>
          )}
        </motion.div>
      </div>
    </section>
  );
}

function ShopDetails({ shop }) {
  const specialties = (shop?.specialties || '').split(/[,;\n]/).map((s) => s.trim()).filter(Boolean);
  const hasContact = shop?.whatsapp || shop?.phone || shop?.email;

  return (
    <section className="section" id="boutique">
      <div className="container shop-grid">
        <Reveal>
          <h2>{t('landing.shopTitle')}</h2>
          <p className="lead">{shop?.description || t('landing.shopFallback')}</p>
          {specialties.length > 0 && (
            <div className="chips" aria-label={t('landing.specialties')}>
              {specialties.map((s) => <span className="chip" key={s}>{s}</span>)}
            </div>
          )}
          <p style={{ marginTop: '1.25rem' }}>
            <LinkButton to="/about" variant="ghost" size="sm" icon={Info}>{t('landing.learnMore')}</LinkButton>
          </p>
        </Reveal>

        <Reveal delay={0.1} className="card info-card">
          <ul className="info-list">
            {(shop?.address || shop?.city) && (
              <li><MapPin size={20} aria-hidden /><div><strong>{t('landing.address')}</strong><span>{[shop.address, shop.city].filter(Boolean).join(', ')}</span></div></li>
            )}
            {shop?.hours && (
              <li><Clock size={20} aria-hidden /><div><strong>{t('landing.hours')}</strong><span style={{ whiteSpace: 'pre-line' }}>{shop?.hours}</span></div></li>
            )}
            {shop?.whatsapp && (
              <li><MessageCircle size={20} aria-hidden /><div><strong>WhatsApp</strong><a href={whatsappLink(shop.whatsapp)} target="_blank" rel="noreferrer">+{shop.whatsapp}</a></div></li>
            )}
            {shop?.phone && (
              <li><Phone size={20} aria-hidden /><div><strong>{t('landing.phone')}</strong><a href={`tel:${shop.phone}`}>{shop.phone}</a></div></li>
            )}
            {shop?.email && (
              <li><Mail size={20} aria-hidden /><div><strong>{t('landing.email')}</strong><a href={`mailto:${shop.email}`}>{shop.email}</a></div></li>
            )}
            {!shop?.address && !shop?.city && !shop?.hours && !hasContact && (
              <li className="muted">{t('landing.infoSoon')}</li>
            )}
          </ul>
        </Reveal>
      </div>
    </section>
  );
}

export default function Landing() {
  const { user } = useAuth();
  const { shop, loading: shopLoading } = useShop();
  const [featured, setFeatured] = useState([]);
  const [loadingArticles, setLoadingArticles] = useState(true);

  useEffect(() => {
    api
      .get('/api/articles', { limit: 8, sort: 'recent' })
      .then((r) => setFeatured(r.items.filter((a) => a.stock > 0).slice(0, 4).concat(r.items.filter((a) => a.stock <= 0)).slice(0, 4)))
      .catch(() => {})
      .finally(() => setLoadingArticles(false));
  }, []);

  const steps = [
    { icon: Store, title: t('landing.step1Title'), text: t('landing.step1Text') },
    { icon: Send, title: t('landing.step2Title'), text: t('landing.step2Text') },
    { icon: PackageCheck, title: t('landing.step3Title'), text: t('landing.step3Text') },
  ];

  return (
    <div className="landing">
      <PublicHeader landing />
      <Hero shop={shop} featured={featured} loading={shopLoading} />

      <section className="section" id="how">
        <div className="container">
          <Reveal><h2>{t('landing.howTitle')}</h2></Reveal>
          <ol className="steps">
            {steps.map(({ icon: Icon, title, text }, i) => (
              <Reveal as="li" key={title} delay={i * 0.1} className="card step">
                <span className="step-n" aria-hidden>{i + 1}</span>
                <Icon size={26} aria-hidden />
                <h3>{title}</h3>
                <p className="muted">{text}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      <section className="section alt" id="featured">
        <div className="container">
          <Reveal className="row-wrap section-head">
            <h2>{t('landing.featuredTitle')}</h2>
            <span className="spacer" />
            <LinkButton to={user ? '/catalog' : '/login'} variant="ghost" size="sm" icon={ArrowRight}>{t('landing.seeAll')}</LinkButton>
          </Reveal>
          {loadingArticles ? (
            <div className="article-grid">{[0, 1, 2, 3].map((i) => <Skeleton key={i} h={330} r={16} />)}</div>
          ) : featured.length === 0 ? (
            <p className="muted">{t('landing.noArticles')}</p>
          ) : (
            <div className="article-grid">
              {featured.map((a, i) => <ArticleCard key={a.id} article={a} index={i} quickAdd={false} />)}
            </div>
          )}
        </div>
      </section>

      <ShopDetails shop={shop} />

      <section className="cta-band">
        <Reveal className="container cta-inner">
          <h2>{t('landing.ctaTitle')}</h2>
          <p>{t('landing.ctaText')}</p>
          <LinkButton to={user ? homeFor(user) : '/register'} variant="accent" size="lg" icon={ArrowRight}>{user ? t('landing.ctaAccess') : t('auth.registerCta')}</LinkButton>
        </Reveal>
      </section>

      <PublicFooter />
    </div>
  );
}
