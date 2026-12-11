// Informations de la boutique (« Ma boutique »), chargées une fois et partagées
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';

const ShopContext = createContext(null);

export function ShopProvider({ children }) {
  const [shop, setShop] = useState(null);
  const [loading, setLoading] = useState(true);
  const [preview, setPreview] = useState(null); // couleurs en cours de réglage (non enregistrées)

  const refresh = useCallback(async () => {
    try {
      setShop(await api.get('/api/shopinfo'));
    } catch {
      /* on garde les anciennes infos ; la page affichera des valeurs par défaut */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const value = useMemo(() => ({ shop, loading, refresh, setShop, preview, setPreview }), [shop, loading, refresh, preview]);
  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
}

export const useShop = () => useContext(ShopContext);
