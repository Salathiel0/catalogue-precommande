// Applique les couleurs choisies par l'admin (ou l'aperçu en cours de réglage) à tout le site
import { useEffect } from 'react';
import { applyThemeVars, COLORS_CACHE_KEY } from '../lib/colors';
import { useShop } from '../context/ShopContext';
import { useTheme } from '../context/ThemeContext';

export default function ThemeColors() {
  const { shop, preview } = useShop();
  const { theme } = useTheme();

  const primary = preview ? preview.primary : shop?.primaryColor;
  const button = preview ? preview.button : shop?.buttonColor;

  useEffect(() => {
    applyThemeVars({ primary, button }, theme);
  }, [primary, button, theme]);

  // On mémorise les couleurs enregistrées : elles s'appliquent dès l'ouverture de la page, sans flash de l'ancienne couleur
  useEffect(() => {
    if (shop) localStorage.setItem(COLORS_CACHE_KEY, JSON.stringify({ primary: shop.primaryColor || '', button: shop.buttonColor || '' }));
  }, [shop]);

  return null;
}
