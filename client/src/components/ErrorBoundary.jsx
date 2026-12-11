// Filet de sécurité : si une page plante, on affiche un message clair au lieu d'un écran vide
import { Component } from 'react';
import { t } from '../texts';

export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('Erreur d’affichage :', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', padding: '1.5rem', textAlign: 'center' }}>
        <div style={{ maxWidth: 460 }}>
          <h1 style={{ fontSize: '1.6rem' }}>{t('errors.boundaryTitle')}</h1>
          <p className="muted">{t('errors.boundaryText')}</p>
          <button className="btn btn-primary" onClick={() => window.location.reload()} type="button">{t('errors.boundaryReload')}</button>
          <pre style={{ marginTop: '1.5rem', textAlign: 'left', fontSize: '0.75rem', whiteSpace: 'pre-wrap', color: 'var(--muted)' }}>{String(this.state.error?.message || this.state.error)}</pre>
        </div>
      </div>
    );
  }
}
