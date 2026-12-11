// Authentification : utilisateur courant, connexion, inscription, déconnexion
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { api, getToken, setToken, setUnauthorizedHandler } from '../lib/api';
import { t } from '../texts';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!getToken()); // true tant qu'on vérifie le jeton au démarrage

  const logout = useCallback((message) => {
    setToken(null);
    setUser(null);
    if (message) toast(message);
  }, []);

  // Au chargement : si un jeton existe, on récupère l'utilisateur
  useEffect(() => {
    if (!getToken()) return;
    api
      .get('/api/auth/me')
      .then(({ user }) => setUser(user))
      .catch(() => setToken(null))
      .finally(() => setLoading(false));
  }, []);

  // Session expirée côté serveur → déconnexion automatique
  useEffect(() => {
    setUnauthorizedHandler(() => logout(t('errors.session_expired')));
  }, [logout]);

  const login = useCallback(async (phone, password) => {
    const { token, user } = await api.post('/api/auth/login', { phone, password });
    setToken(token);
    setUser(user);
    return user;
  }, []);

  // payload : { lastName, firstName, phone, password, confirmPassword } (compte CLIENT uniquement, jamais admin)
  const register = useCallback(async (payload) => {
    const { token, user } = await api.post('/api/auth/register', payload);
    setToken(token);
    setUser(user);
    return user;
  }, []);

  const value = useMemo(
    () => ({ user, loading, isAdmin: user?.role === 'ADMIN', login, register, logout }),
    [user, loading, login, register, logout]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
