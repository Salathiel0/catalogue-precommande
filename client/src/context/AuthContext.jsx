// Authentification : utilisateur courant, connexion, inscription, déconnexion.
// Une seule session par compte : si le compte se connecte sur un autre appareil, celui-ci est déconnecté
// (à la requête suivante, ou tout de suite par le flux temps réel des notifications).
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { api, getToken, setToken, setUnauthorizedHandler } from '../lib/api';
import { t } from '../texts';

const AuthContext = createContext(null);
const TOKEN_KEY = 'catalogue_token';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!getToken()); // true tant qu'on vérifie le jeton au démarrage

  // Déconnexion locale (sans appel au serveur) : session expirée ou remplacée
  const dropSession = useCallback((message) => {
    setToken(null);
    setUser(null);
    if (message) toast(message, { id: 'session', duration: 7000 });
  }, []);

  // Déconnexion demandée par l'utilisateur : le serveur ferme aussi la session (le jeton ne sert plus à rien)
  const logout = useCallback(async () => {
    if (getToken()) await api.post('/api/auth/logout').catch(() => {});
    dropSession();
  }, [dropSession]);

  // Le serveur a refusé la session : message adapté à la raison
  const sessionEnded = useCallback(
    (code) => {
      if (code === 'logged_out') return dropSession(); // déconnexion faite dans un autre onglet
      dropSession(code === 'session_replaced' ? t('errors.session_replaced') : t('errors.session_expired'));
    },
    [dropSession]
  );

  // Au chargement : si un jeton existe, on récupère l'utilisateur. Sans réseau, on garde le jeton (on réessaiera).
  useEffect(() => {
    if (!getToken()) return;
    api
      .get('/api/auth/me')
      .then(({ user }) => setUser(user))
      .catch((err) => err.status === 401 && setToken(null))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(sessionEnded);
  }, [sessionEnded]);

  // Plusieurs onglets du même navigateur : une connexion ou déconnexion dans l'un s'applique aux autres
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key !== TOKEN_KEY) return;
      if (!e.newValue) setUser(null);
      else api.get('/api/auth/me').then(({ user }) => setUser(user)).catch(() => {});
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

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
    () => ({ user, loading, isAdmin: user?.role === 'ADMIN', login, register, logout, sessionEnded }),
    [user, loading, login, register, logout, sessionEnded]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
