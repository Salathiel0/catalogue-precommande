// Logo + nom de la boutique (données de « Ma boutique »)
import { Link } from 'react-router-dom';
import { t } from '../../texts';
import { ShoppingBag } from 'lucide-react';
import { useShop } from '../../context/ShopContext';
import { assetUrl } from '../../lib/api';

export default function BrandMark({ to = '/' }) {
  const { shop } = useShop();
  const logo = assetUrl(shop?.logo);
  return (
    <Link to={to} className="brand-mark" aria-label={t('nav.homeOf', { name: shop?.name || t('common.defaultShopName') })}>
      {logo ? <img className="logo" src={logo} alt="" /> : <span className="logo"><ShoppingBag size={20} /></span>}
      {/* Le nom de la boutique n'est jamais traduit */}
      <span className="name notranslate" translate="no">{shop?.name || t('common.defaultShopName')}</span>
    </Link>
  );
}
