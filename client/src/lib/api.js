// Client HTTP : ajoute le jeton JWT, gère les erreurs et le format des réponses du backend
const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
export const apiUrl = (path) => BASE + path;
const TOKEN_KEY = 'catalogue_token';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token) => (token ? localStorage.setItem(TOKEN_KEY, token) : localStorage.removeItem(TOKEN_KEY));

// Appelé quand le serveur répond 401 (session expirée, ou compte connecté sur un autre appareil) : l'AuthContext s'y branche.
// Reçoit le code de l'erreur (« session_replaced », « session_expired »…).
let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => {
  onUnauthorized = fn;
};

// Ces routes renvoient 401 pour une simple erreur de saisie : on ne déconnecte pas l'utilisateur
const NO_LOGOUT_ON_401 = ['/api/auth/login', '/api/auth/register', '/api/auth/password'];

// code : identifiant de l'erreur envoyé par le serveur (traduit par lib/errors.js) ; params : valeurs du message
export class ApiError extends Error {
  constructor(message, status, errors, code, params) {
    super(message);
    this.status = status;
    this.errors = errors || [];
    this.code = code;
    this.params = params;
  }
}

async function request(path, { method = 'GET', body, params } = {}) {
  const query = params
    ? '?' + new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString()
    : '';
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const isForm = body instanceof FormData;
  if (body && !isForm) headers['Content-Type'] = 'application/json';

  let res;
  try {
    res = await fetch(BASE + path + (query === '?' ? '' : query), {
      method,
      headers,
      body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
    });
  } catch {
    throw new ApiError('Impossible de joindre le serveur. Vérifiez votre connexion.', 0, [], 'network');
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    // Seulement si le jeton refusé est toujours celui du navigateur (un autre onglet a pu se reconnecter entre-temps)
    if (res.status === 401 && token && token === getToken() && !NO_LOGOUT_ON_401.includes(path)) onUnauthorized(data?.code);
    throw new ApiError(data?.message || 'Une erreur est survenue. Réessayez.', res.status, data?.errors, data?.code, data?.params);
  }
  return data;
}

export const api = {
  get: (path, params) => request(path, { params }),
  post: (path, body) => request(path, { method: 'POST', body }),
  put: (path, body) => request(path, { method: 'PUT', body }),
  patch: (path, body) => request(path, { method: 'PATCH', body }),
  del: (path) => request(path, { method: 'DELETE' }),
};

// Transforme /uploads/xxx.jpg en URL complète (utile si l'API est sur un autre domaine)
export const assetUrl = (path) => (path ? (/^https?:/.test(path) ? path : BASE + path) : null);
