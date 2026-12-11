import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { Toaster } from 'react-hot-toast';
import App from './App';
import ErrorBoundary from './components/ErrorBoundary';
import ThemeColors from './components/ThemeColors';
import { applyThemeVars, readCachedColors } from './lib/colors';
import { loadGoogleTranslate } from './lib/googleTranslate';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { NotificationProvider } from './context/NotificationContext';
import { ShopProvider } from './context/ShopContext';
import { ThemeProvider } from './context/ThemeContext';
import './styles/base.css';
import './styles/components.css';
import './styles/pages.css';
import './styles/features.css';
import './styles/responsive.css'; // toujours en dernier : téléphone / tablette / PC

// Mode (clair/sombre) et couleurs de la boutique appliqués avant l'affichage : aucun flash au chargement
const savedTheme = localStorage.getItem('catalogue_theme') || (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
document.documentElement.dataset.theme = savedTheme;
applyThemeVars(readCachedColors(), savedTheme);

// Google Traduction : traduit toute la page dans la langue choisie (mémorisée) ; sans connexion, le site reste en français
loadGoogleTranslate().catch(() => {});

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
    <BrowserRouter>
      <ThemeProvider>
        <ShopProvider>
          <AuthProvider>
            <CartProvider>
              <NotificationProvider>
              {/* reducedMotion="user" : respecte le réglage « réduire les animations » de l'appareil */}
              <MotionConfig reducedMotion="user">
                <ThemeColors />
                <App />
              </MotionConfig>
              <Toaster
                position="top-center"
                toastOptions={{
                  className: 'toast-bar',
                  duration: 3200,
                  style: { background: 'var(--surface)', color: 'var(--text)', border: '1px solid var(--border)', borderRadius: '14px', boxShadow: 'var(--shadow-md)' },
                }}
              />
              </NotificationProvider>
            </CartProvider>
          </AuthProvider>
        </ShopProvider>
      </ThemeProvider>
    </BrowserRouter>
    </ErrorBoundary>
  </React.StrictMode>
);
