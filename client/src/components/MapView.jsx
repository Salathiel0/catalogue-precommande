// Carte interactive OpenStreetMap (Leaflet) : zoom, déplacement, repère et fenêtre d'information (popup)
import { useEffect, useRef, useState } from 'react';
import { t } from '../texts';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Repère dessiné en SVG (pas d'image à charger), à la couleur du site
export const pinIcon = () =>
  L.divIcon({
    className: 'map-pin',
    html: '<svg viewBox="0 0 36 46" width="36" height="46" aria-hidden="true"><path d="M18 1C9 1 2 8 2 17c0 12 16 28 16 28s16-16 16-28C34 8 27 1 18 1Z" fill="currentColor" stroke="#fff" stroke-width="2.5"/><circle cx="18" cy="17" r="6" fill="#fff"/></svg>',
    iconSize: [36, 46],
    iconAnchor: [18, 44],
    popupAnchor: [0, -40],
  });

export const TILES = { url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>' };

// Affiche un message si le fond de carte ne peut pas se charger (hors ligne, réseau bloqué)
export function useTilesError(layerRef) {
  const [failed, setFailed] = useState(false);
  const attach = (layer) => {
    let errors = 0;
    layer.on('tileerror', () => {
      errors += 1;
      if (errors >= 3) setFailed(true);
    });
    layer.on('tileload', () => setFailed(false));
  };
  return [failed, attach];
}

export default function MapView({ lat, lng, name, address, zoom = 15, className = '' }) {
  const el = useRef(null);
  const [failed, attach] = useTilesError();

  useEffect(() => {
    const map = L.map(el.current, { scrollWheelZoom: false }).setView([lat, lng], zoom);
    const layer = L.tileLayer(TILES.url, { maxZoom: 19, attribution: TILES.attribution }).addTo(map);
    attach(layer);

    // Contenu de la fenêtre d'information, construit sans HTML brut (pas de risque d'injection)
    const box = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = name || '';
    box.appendChild(title);
    if (address) {
      box.appendChild(document.createElement('br'));
      box.appendChild(document.createTextNode(address));
    }
    L.marker([lat, lng], { icon: pinIcon(), title: name || '', alt: name || '' }).addTo(map).bindPopup(box).openPopup();

    // La molette ne zoome la carte qu'après un clic dessus : elle ne bloque pas le défilement de la page
    map.on('click', () => map.scrollWheelZoom.enable());
    map.on('mouseout', () => map.scrollWheelZoom.disable());
    return () => map.remove();
  }, [lat, lng, name, address, zoom]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={`map-box ${className}`}>
      <div ref={el} className="map" role="region" aria-label={t('about.mapLabel')} />
      {failed && <div className="map-note" role="status">{t('about.tilesError')}</div>}
    </div>
  );
}
