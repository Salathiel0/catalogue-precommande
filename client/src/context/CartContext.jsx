// Panier : persistant dans le localStorage, un panier par compte (retrouvé après reconnexion)
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from './AuthContext';

const CartContext = createContext(null);
const keyFor = (userId) => `catalogue_cart_${userId}`;

const read = (userId) => {
  try {
    return JSON.parse(localStorage.getItem(keyFor(userId))) || [];
  } catch {
    return [];
  }
};

export function CartProvider({ children }) {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const loadedFor = useRef(null);
  const itemsRef = useRef(items); // lecture synchrone du panier (les updaters React s'exécutent plus tard)
  itemsRef.current = items;

  // Charge le panier du compte connecté ; le vide de l'écran (pas du disque) à la déconnexion
  useEffect(() => {
    loadedFor.current = user?.id ?? null;
    setItems(user ? read(user.id) : []);
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Sauvegarde à chaque modification (seulement une fois le panier du bon compte chargé)
  useEffect(() => {
    if (user && loadedFor.current === user.id) localStorage.setItem(keyFor(user.id), JSON.stringify(items));
  }, [items, user]);

  // Ajoute un article sans dépasser le stock. Retourne la quantité réellement ajoutée (0 si le stock est atteint).
  const add = useCallback((article, quantity = 1) => {
    const current = itemsRef.current.find((i) => i.articleId === article.id)?.quantity || 0;
    const next = Math.min(current + quantity, article.stock);
    if (next - current <= 0) return 0;
    const snapshot = { articleId: article.id, name: article.name, price: article.price, image: article.image, stock: article.stock, quantity: next };
    setItems((prev) =>
      prev.some((i) => i.articleId === article.id)
        ? prev.map((i) => (i.articleId === article.id ? snapshot : i))
        : [...prev, snapshot]
    );
    return next - current;
  }, []);

  const setQuantity = useCallback((articleId, quantity) => {
    setItems((prev) =>
      prev.map((i) => (i.articleId === articleId ? { ...i, quantity: Math.max(1, Math.min(quantity, i.stock)) } : i))
    );
  }, []);

  const remove = useCallback((articleId) => setItems((prev) => prev.filter((i) => i.articleId !== articleId)), []);
  const clear = useCallback(() => setItems([]), []);

  // Met à jour prix / stock / nom depuis le catalogue réel. Retire les articles supprimés ou épuisés.
  // Retourne { removed: [noms], changed: [noms] } pour informer le client.
  const sync = useCallback((articles) => {
    const report = { removed: [], changed: [] };
    const byId = new Map(articles.map((a) => [a.id, a]));
    const next = itemsRef.current.flatMap((i) => {
      const fresh = byId.get(i.articleId);
      if (!fresh || fresh.stock <= 0) {
        report.removed.push(i.name);
        return [];
      }
      const quantity = Math.min(i.quantity, fresh.stock);
      if (fresh.price !== i.price || quantity !== i.quantity) report.changed.push(fresh.name);
      else if (fresh.name !== i.name || fresh.image !== i.image || fresh.stock !== i.stock) report.refreshed = true; // mise à jour silencieuse
      return [{ articleId: i.articleId, name: fresh.name, price: fresh.price, image: fresh.image, stock: fresh.stock, quantity }];
    });
    if (report.removed.length || report.changed.length || report.refreshed) setItems(next);
    return report;
  }, []);

  const count = useMemo(() => items.reduce((s, i) => s + i.quantity, 0), [items]);
  const total = useMemo(() => items.reduce((s, i) => s + i.price * i.quantity, 0), [items]);
  const quantityOf = useCallback((id) => items.find((i) => i.articleId === id)?.quantity || 0, [items]);

  const value = useMemo(
    () => ({ items, count, total, add, setQuantity, remove, clear, sync, quantityOf }),
    [items, count, total, add, setQuantity, remove, clear, sync, quantityOf]
  );
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => useContext(CartContext);
