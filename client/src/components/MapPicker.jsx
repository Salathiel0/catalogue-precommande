// Carte de choix de la position de la boutique (espace admin) : clic ou glisser-déposer du repère, ou recherche d'adresse
import { useEffect, useRef, useState } from 'react';
import { t } from '../texts';
import { Search } from 'lucide-react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { pinIcon, TILES, useTilesError } from './MapView';
import Button from './ui/Button';

const DEFAULT_CENTER = [5.3599517, -4.0082563]; // Abidjan, tant qu'aucune position n'est choisie

export default function MapPicker({ lat, lng, onPick, address }) {
  const el = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const onPickRef = useRef(onPick);
  onPickRef.current = onPick;
  const [failed, attach] = useTilesError();
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [message, setMessage] = useState('');

  const valid = Number.isFinite(parseFloat(lat)) && Number.isFinite(parseFloat(lng));
  const position = valid ? [parseFloat(lat), parseFloat(lng)] : null;

  // Création de la carte (une seule fois)
  useEffect(() => {
    const map = L.map(el.current, { scrollWheelZoom: false }).setView(position || DEFAULT_CENTER, position ? 15 : 12);
    attach(L.tileLayer(TILES.url, { maxZoom: 19, attribution: TILES.attribution }).addTo(map));
    mapRef.current = map;

    const place = (latlng) => {
      const point = [Number(latlng.lat.toFixed(6)), Number(latlng.lng.toFixed(6))];
      if (!markerRef.current) {
        markerRef.current = L.marker(point, { icon: pinIcon(), draggable: true }).addTo(map);
        markerRef.current.on('dragend', () => place(markerRef.current.getLatLng()));
      } else markerRef.current.setLatLng(point);
      onPickRef.current(point[0], point[1]);
    };
    if (position) {
      markerRef.current = L.marker(position, { icon: pinIcon(), draggable: true }).addTo(map);
      markerRef.current.on('dragend', () => place(markerRef.current.getLatLng()));
    }
    map.on('click', (e) => place(e.latlng));
    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Les champs latitude / longitude saisis à la main déplacent le repère
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !position) return;
    if (!markerRef.current) {
      markerRef.current = L.marker(position, { icon: pinIcon(), draggable: true }).addTo(map);
    } else markerRef.current.setLatLng(position);
    map.setView(position, Math.max(map.getZoom(), 14));
  }, [lat, lng]); // eslint-disable-line react-hooks/exhaustive-deps

  // Recherche d'une adresse avec Nominatim (OpenStreetMap), gratuit, sans clé
  const search = async (e) => {
    e?.preventDefault();
    const q = query.trim() || address?.trim();
    if (!q) return setMessage(t('map.typeAddress'));
    setSearching(true);
    setMessage('');
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&accept-language=fr&q=${encodeURIComponent(q)}`);
      const results = await res.json();
      if (!results.length) setMessage(t('map.notFound'));
      else onPickRef.current(Number(Number(results[0].lat).toFixed(6)), Number(Number(results[0].lon).toFixed(6)));
    } catch {
      setMessage(t('map.searchFailed'));
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="map-picker">
      <div className="map-search">
        <input className="input" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('map.searchPlaceholder')} aria-label={t('map.searchPlaceholder')}
          onKeyDown={(e) => e.key === 'Enter' && search(e)} />
        <Button variant="ghost" icon={Search} onClick={search} loading={searching}>{t('map.search')}</Button>
      </div>
      {message && <p className="small warn-text" role="status" style={{ margin: 0 }}>{message}</p>}
      <div className="map-box">
        <div ref={el} className="map" role="region" aria-label={t('map.pickerLabel')} />
        {failed && <div className="map-note" role="status">{t('about.tilesError')}</div>}
      </div>
      <p className="hint small" style={{ margin: 0 }}>{t('map.pickerHint')}</p>
    </div>
  );
}
