// Tableau de bord : compteurs animés + graphiques (commandes par jour, articles les plus commandés)
import { useEffect, useState } from 'react';
import { t } from '../../texts';
import { motion } from 'framer-motion';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Banknote, Boxes, ClipboardList, Clock, Package, PackageCheck, RefreshCw, Users } from 'lucide-react';
import { api } from '../../lib/api';
import { formatNumber, formatPrice } from '../../lib/format';
import { useNotifications } from '../../context/NotificationContext';
import AnimatedNumber from '../../components/ui/AnimatedNumber';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import Skeleton from '../../components/ui/Skeleton';

const tooltipStyle = { background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, color: 'var(--text)', boxShadow: 'var(--shadow-md)' };
const shortDay = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;

export default function Dashboard() {
  const { tick } = useNotifications();
  const [stats, setStats] = useState(null);
  const [error, setError] = useState(false);

  const load = () => {
    setError(false);
    api.get('/api/stats').then(setStats).catch(() => setError(true));
  };
  useEffect(() => {
    load();
  }, [tick]); // se met à jour quand une commande arrive

  if (error) {
    return (
      <div className="page">
        <EmptyState title={t('dash.loadError')} text={t('dash.loadErrorText')}>
          <Button icon={RefreshCw} onClick={load}>{t('common.retry')}</Button>
        </EmptyState>
      </div>
    );
  }

  const cards = stats && [
    { label: t('dash.articles'), value: stats.articlesCount, icon: Package, hint: stats.outOfStock ? t('dash.outOfStock', { count: stats.outOfStock }) : t('dash.allAvailable') },
    { label: t('dash.clients'), value: stats.clientsCount, icon: Users },
    { label: t('dash.orders'), value: stats.ordersCount, icon: ClipboardList },
    { label: t('dash.pending'), value: stats.pendingOrders, icon: Clock, tone: stats.pendingOrders > 0 ? 'warn' : '' },
    { label: t('dash.stockValue'), value: stats.stockValue, icon: Boxes, money: true, hint: t('dash.stockValueHint', { count: stats.articlesCount, units: formatNumber(stats.stockUnits) }) },
    { label: t('dash.pickedUp'), value: stats.pickedUpTotal, icon: PackageCheck, money: true, tone: 'ok', hint: t('dash.pickedUpHint', { count: stats.pickedUpCount }) },
    { label: t('dash.revenue'), value: stats.revenue, icon: Banknote, money: true, hint: t('dash.revenueHint'), wide: true },
  ];

  return (
    <div className="page admin-page">
      <div className="page-head">
        <h1 className="page-title">{t('dash.title')}</h1>
        <p className="muted">{t('dash.subtitle')}</p>
      </div>

      <div className="stat-grid">
        {!stats
          ? Array.from({ length: 7 }, (_, i) => <Skeleton key={i} h={118} r={16} />)
          : cards.map((c, i) => (
              <motion.div key={c.label} className={`card stat ${c.tone || ''} ${c.wide ? 'wide' : ''}`} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }}>
                <span className="stat-icon"><c.icon size={20} aria-hidden /></span>
                <span className="stat-label">{c.label}</span>
                <strong className="stat-value">
                  <AnimatedNumber value={c.value} format={c.money ? (n) => formatPrice(n) : (n) => formatNumber(n)} />
                </strong>
                {c.hint && <span className="muted small">{c.hint}</span>}
              </motion.div>
            ))}
      </div>

      {stats && (
        <div className="chart-grid">
          <motion.section className="card pad" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}>
            <h2 className="h-sm">{t('dash.chartOrders')}</h2>
            <div className="chart-box" role="img" aria-label={t('dash.chartOrdersAria')}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={stats.ordersPerDay} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                  <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="date" tickFormatter={shortDay} tick={{ fill: 'var(--muted)', fontSize: 12 }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
                  <YAxis allowDecimals={false} tick={{ fill: 'var(--muted)', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} labelFormatter={shortDay} formatter={(v) => [v, t('dash.tooltipOrders')]} />
                  <Line type="monotone" dataKey="count" stroke="var(--brand)" strokeWidth={3} dot={{ r: 3, fill: 'var(--brand)' }} activeDot={{ r: 6, fill: 'var(--accent)' }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </motion.section>

          <motion.section className="card pad" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 }}>
            <h2 className="h-sm">{t('dash.chartTop')}</h2>
            {stats.topArticles.length === 0 ? (
              <p className="muted">{t('dash.noOrders')}</p>
            ) : (
              <div className="chart-box" role="img" aria-label={t('dash.chartTopAria')}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.topArticles} layout="vertical" margin={{ top: 4, right: 12, left: 0, bottom: 0 }}>
                    <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" horizontal={false} />
                    <XAxis type="number" allowDecimals={false} tick={{ fill: 'var(--muted)', fontSize: 12 }} axisLine={false} tickLine={false} />
                    <YAxis type="category" dataKey="name" width={110} tick={{ fill: 'var(--text)', fontSize: 12 }} axisLine={false} tickLine={false} tickFormatter={(n) => (n.length > 15 ? `${n.slice(0, 14)}…` : n)} />
                    <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'var(--surface-2)' }} formatter={(v) => [v, t('dash.tooltipQty')]} />
                    <Bar dataKey="quantity" fill="var(--accent)" radius={[0, 8, 8, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </motion.section>
        </div>
      )}
    </div>
  );
}
