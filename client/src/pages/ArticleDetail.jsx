// Détail d'un article : photo avec zoom, quantité limitée au stock, articles similaires
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { t } from '../texts';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, Check, Minus, Plus, ShoppingCart, Tag } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../lib/api';
import { formatPrice } from '../lib/format';
import { useCart } from '../context/CartContext';
import ArticleCard from '../components/ArticleCard';
import ArticleImage from '../components/ui/ArticleImage';
import { ArticleStateBadge } from '../components/ui/Badge';
import Button, { LinkButton } from '../components/ui/Button';
import EmptyState from '../components/ui/EmptyState';
import Skeleton from '../components/ui/Skeleton';

export default function ArticleDetail() {
  const { id } = useParams();
  const { add, quantityOf } = useCart();
  const [article, setArticle] = useState(null);
  const [similar, setSimilar] = useState([]);
  const [status, setStatus] = useState('loading'); // loading | ready | notfound | error
  const [qty, setQty] = useState(1);
  const [justAdded, setJustAdded] = useState(false);
  const [zoom, setZoom] = useState(null); // { x, y } en % quand la souris survole la photo

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    setQty(1);
    api
      .get(`/api/articles/${id}`)
      .then(async (a) => {
        if (cancelled) return;
        setArticle(a);
        setStatus('ready');
        // Articles similaires : même catégorie si elle existe, sinon même état ; sans l'article courant
        const filter = a.categoryId ? { categoryId: a.categoryId } : { state: a.state };
        const res = await api.get('/api/articles', { ...filter, exclude: a.id, limit: 4 }).catch(() => ({ items: [] }));
        if (!cancelled) setSimilar(res.items);
      })
      .catch((err) => !cancelled && setStatus(err.status === 404 ? 'notfound' : 'error'));
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (status === 'loading') {
    return (
      <div className="page detail">
        <Skeleton h={22} w={160} />
        <div className="detail-grid" style={{ marginTop: 18 }}>
          <Skeleton h={420} r={26} />
          <div className="stack"><Skeleton h={30} w="40%" /><Skeleton h={44} w="75%" /><Skeleton h={30} w="35%" /><Skeleton h={110} /><Skeleton h={54} r={999} /></div>
        </div>
      </div>
    );
  }
  if (status !== 'ready') {
    return (
      <div className="page">
        <EmptyState title={status === 'notfound' ? t('article.notFoundTitle') : t('article.loadFailed')} text={status === 'notfound' ? t('article.notFoundText') : t('common.checkConnection')}>
          <LinkButton to="/catalog" icon={ArrowLeft}>{t('article.backToCatalog')}</LinkButton>
        </EmptyState>
      </div>
    );
  }

  const soldOut = article.stock <= 0;
  const inCart = quantityOf(article.id);
  const remaining = Math.max(0, article.stock - inCart);

  const handleAdd = () => {
    const added = add(article, qty);
    if (!added) return toast.error(t('cart.maxStock'));
    toast.success(added < qty ? t('cart.addedLimited', { count: added }) : t('cart.added', { name: article?.name }));
    setJustAdded(true);
    setQty(1);
    setTimeout(() => setJustAdded(false), 1600);
  };

  const onMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
  };

  return (
    <div className="page detail">
      <Link to="/catalog" className="back-link"><ArrowLeft size={18} /> {t('article.backToCatalog')}</Link>

      <div className="detail-grid">
        <motion.div className="detail-photo" onMouseMove={onMove} onMouseLeave={() => setZoom(null)} initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.4 }}>
          <ArticleImage
            src={article.image}
            alt={article?.name}
            style={zoom ? { transform: 'scale(1.9)', transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
            loading="eager"
          />
        </motion.div>

        <motion.div className="detail-info" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1, duration: 0.45 }}>
          <div className="row-wrap">
            <ArticleStateBadge state={article.state} stock={article.stock} />
            {article.category && (
              <Link to={`/catalog?cat=${article.category.id}`} className="chip cat-chip"><Tag size={13} aria-hidden /> {article.category?.name}</Link>
            )}
          </div>
          <h1 className="detail-title">{article?.name}</h1>
          <p className="detail-price">{formatPrice(article.price)}</p>
          <p className="muted">{soldOut ? t('article.soldOutText') : t('article.available', { count: article.stock })}</p>
          <p className="detail-desc">{article?.description}</p>

          {!soldOut && (
            <>
              <div className="qty-row">
                <span id="qty-label" className="qty-label">{t('article.quantity')}</span>
                <div className="stepper" role="group" aria-labelledby="qty-label">
                  <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1} aria-label={t('article.decrease')}><Minus size={18} /></button>
                  <output aria-live="polite">{qty}</output>
                  <button type="button" onClick={() => setQty((q) => Math.min(Math.max(remaining, 1), q + 1))} disabled={qty >= remaining} aria-label={t('article.increase')}><Plus size={18} /></button>
                </div>
                {inCart > 0 && <span className="muted small">{t('article.inCart', { count: inCart })}</span>}
              </div>

              <Button size="lg" block variant={justAdded ? 'accent' : 'primary'} onClick={handleAdd} disabled={remaining === 0}>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span key={justAdded ? 'ok' : 'add'} className="row" style={{ justifyContent: 'center' }} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.15 }}>
                    {justAdded ? <><Check size={20} /> {t('article.addedShort')}</> : <><ShoppingCart size={20} /> {remaining === 0 ? t('article.maxReached') : t('article.addToOrder')}</>}
                  </motion.span>
                </AnimatePresence>
              </Button>
            </>
          )}
        </motion.div>
      </div>

      {similar.length > 0 && (
        <section className="similar">
          <h2>{t('article.similar')}</h2>
          <div className="article-grid">
            {similar.map((a, i) => <ArticleCard key={a.id} article={a} index={i} />)}
          </div>
        </section>
      )}
    </div>
  );
}
