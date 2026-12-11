// Catalogue : catégories, recherche, filtres (état), tri, grille animée (layout animations)
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { t } from '../texts';
import { AnimatePresence, motion } from 'framer-motion';
import { RefreshCw, Search, X } from 'lucide-react';
import { api } from '../lib/api';
import ArticleCard from '../components/ArticleCard';
import Button from '../components/ui/Button';
import EmptyState from '../components/ui/EmptyState';
import Skeleton from '../components/ui/Skeleton';
import useDebounce from '../hooks/useDebounce';

const STATES = ['all', 'EN_STOCK', 'A_ACHE'];
const SORTS = {
  recent: (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
  price_asc: (a, b) => a.price - b.price,
  price_desc: (a, b) => b.price - a.price,
  name_asc: (a, b) => a.name.localeCompare(b.name),
};

const norm = (s) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

export default function Catalog() {
  const [params, setParams] = useSearchParams(); // la catégorie choisie reste dans l'adresse (?cat=3) : retour arrière possible
  const [articles, setArticles] = useState([]);
  const [categories, setCategories] = useState([]);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [search, setSearch] = useState('');
  const [state, setState] = useState('all');
  const [sort, setSort] = useState('recent');
  const debounced = useDebounce(search, 200);

  const load = useCallback(async () => {
    setStatus('loading');
    try {
      const [res, cats] = await Promise.all([api.get('/api/articles', { limit: 200, sort: 'recent' }), api.get('/api/categories')]);
      setArticles(res.items);
      setCategories(cats);
      setStatus('ready');
    } catch {
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const catId = Number(params.get('cat')) || null;
  const selectCategory = (id) => setParams(id ? { cat: String(id) } : {}, { replace: true });

  // Articles correspondant à la recherche et à l'état (avant le filtre par catégorie) : sert aussi à compter par catégorie
  const base = useMemo(() => {
    const q = norm(debounced.trim());
    return articles.filter((a) => (state === 'all' || a.state === state) && (!q || norm(a.name).includes(q)));
  }, [articles, debounced, state]);

  const counts = useMemo(() => {
    const map = new Map();
    base.forEach((a) => a.categoryId && map.set(a.categoryId, (map.get(a.categoryId) || 0) + 1));
    return map;
  }, [base]);

  const visible = useMemo(() => base.filter((a) => !catId || a.categoryId === catId).sort(SORTS[sort]), [base, catId, sort]);
  const usedCategories = categories.filter((c) => articles.some((a) => a.categoryId === c.id)); // pas de catégorie vide dans la liste

  const filtersActive = search || state !== 'all' || sort !== 'recent' || catId;
  const reset = () => {
    setSearch('');
    setState('all');
    setSort('recent');
    selectCategory(null);
  };

  return (
    <div className="page">
      <div className="page-head">
        <h1 className="page-title">{t('catalog.title')}</h1>
        <p className="muted">{status === 'ready' ? t('catalog.count', { count: visible.length }) : t('common.loading')}</p>
      </div>

      <div className="toolbar">
        <div className="input-icon toolbar-search">
          <Search size={18} aria-hidden />
          <input className="input" type="search" placeholder={t('catalog.search')} aria-label={t('catalog.search')} value={search} onChange={(e) => setSearch(e.target.value)} />
          {search && (
            <button className="clear-btn" onClick={() => setSearch('')} aria-label={t('catalog.clearSearch')} type="button"><X size={16} /></button>
          )}
        </div>
        <div className="segmented" role="group" aria-label={t('catalog.filterState')}>
          {STATES.map((s) => (
            <button key={s} type="button" className={state === s ? 'on' : ''} aria-pressed={state === s} onClick={() => setState(s)}>
              {state === s && <motion.span layoutId="seg" className="seg-pill" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
              <span>{s === 'all' ? t('catalog.stateAll') : t(`state.${s}`)}</span>
            </button>
          ))}
        </div>
        <select className="select toolbar-sort" aria-label={t('catalog.sortLabel')} value={sort} onChange={(e) => setSort(e.target.value)}>
          {Object.keys(SORTS).map((k) => <option key={k} value={k}>{t(`catalog.sort_${k}`)}</option>)}
        </select>
      </div>

      <div className={`catalog-layout ${usedCategories.length ? 'with-cats' : ''}`}>
        {usedCategories.length > 0 && (
          <nav className="cat-nav" aria-label={t('catalog.categories')}>
            <h2 className="cat-title">{t('catalog.categories')}</h2>
            <ul className="cat-list">
              <li>
                <button type="button" className={!catId ? 'on' : ''} aria-pressed={!catId} onClick={() => selectCategory(null)}>
                  <span>{t('catalog.allCategories')}</span><span className="cat-count">{base.length}</span>
                </button>
              </li>
              {usedCategories.map((c) => (
                <li key={c.id}>
                  <button type="button" className={catId === c.id ? 'on' : ''} aria-pressed={catId === c.id} onClick={() => selectCategory(c.id)}>
                    <span>{c?.name}</span><span className="cat-count">{counts.get(c.id) || 0}</span>
                  </button>
                </li>
              ))}
            </ul>
          </nav>
        )}

        <div className="catalog-main">
          {status === 'loading' && (
            <div className="article-grid">
              {Array.from({ length: 8 }, (_, i) => (
                <div key={i} className="skeleton-card"><Skeleton h={190} r={14} /><Skeleton h={18} w="80%" /><Skeleton h={16} w="45%" /><Skeleton h={38} r={999} /></div>
              ))}
            </div>
          )}

          {status === 'error' && (
            <EmptyState title={t('catalog.errorTitle')} text={t('common.checkConnection')}>
              <Button icon={RefreshCw} onClick={load}>{t('common.retry')}</Button>
            </EmptyState>
          )}

          {status === 'ready' && (
            visible.length === 0 ? (
              <EmptyState
                title={articles.length === 0 ? t('catalog.emptyTitle') : t('catalog.noMatchTitle')}
                text={articles.length === 0 ? t('catalog.emptyText') : t('catalog.noMatchText')}
              >
                {filtersActive && <Button variant="ghost" onClick={reset}>{t('catalog.reset')}</Button>}
              </EmptyState>
            ) : (
              <motion.div layout className="article-grid">
                <AnimatePresence mode="popLayout">
                  {visible.map((a, i) => <ArticleCard key={a.id} article={a} index={i} />)}
                </AnimatePresence>
              </motion.div>
            )
          )}
        </div>
      </div>
    </div>
  );
}
