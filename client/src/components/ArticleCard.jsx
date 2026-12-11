// Carte article : animations d'entrée en cascade, survol (élévation + zoom photo), ajout rapide au panier
import { forwardRef } from 'react';
import { Link } from 'react-router-dom';
import { t } from '../texts';
import { motion } from 'framer-motion';
import { Plus } from 'lucide-react';
import toast from 'react-hot-toast';
import { useCart } from '../context/CartContext';
import { formatPrice } from '../lib/format';
import ArticleImage from './ui/ArticleImage';
import { ArticleStateBadge } from './ui/Badge';

// forwardRef : requis par AnimatePresence (mode popLayout) pour animer la sortie et le réagencement des cartes
const ArticleCard = forwardRef(function ArticleCard({ article, index = 0, quickAdd = true }, ref) {
  const { add, quantityOf } = useCart();
  const soldOut = article.stock <= 0;
  const inCart = quantityOf(article.id);
  const maxed = inCart >= article.stock;

  const handleAdd = () => {
    const added = add(article, 1);
    if (added) toast.success(t('cart.added', { name: article?.name }));
    else toast.error(t('cart.maxStock'));
  };

  return (
    <motion.article
      ref={ref}
      layout
      className={`article-card ${soldOut ? 'sold-out' : ''}`}
      initial={{ opacity: 0, y: 28 }}
      animate={{ opacity: 1, y: 0, transition: { delay: Math.min(index, 10) * 0.05, duration: 0.45, ease: [0.22, 1, 0.36, 1] } }}
      exit={{ opacity: 0, scale: 0.92, transition: { duration: 0.18 } }}
      whileHover={soldOut ? undefined : { y: -6 }}
      transition={{ layout: { type: 'spring', stiffness: 380, damping: 36 } }}
    >
      <Link to={`/catalog/${article.id}`} className="article-link" aria-label={t('article.view', { name: article?.name })}>
        <div className="article-photo">
          <ArticleImage src={article.image} alt={article?.name} />
          <span className="article-badge"><ArticleStateBadge state={article.state} stock={article.stock} /></span>
        </div>
        <div className="article-info">
          <h3 className="clamp-2">{article?.name}</h3>
          <p className="article-price">{formatPrice(article.price)}</p>
          <p className="article-stock">{soldOut ? t('article.unavailable') : t('article.available', { count: article.stock })}</p>
        </div>
      </Link>
      {quickAdd && (
        <button className="btn btn-primary btn-sm btn-block article-add" onClick={handleAdd} disabled={soldOut || maxed} type="button">
          <Plus size={16} aria-hidden /> {soldOut ? t('state.soldOut') : maxed ? t('article.maxReached') : inCart ? t('article.addWithCart', { count: inCart }) : t('article.add')}
        </button>
      )}
    </motion.article>
  );
});

export default ArticleCard;
