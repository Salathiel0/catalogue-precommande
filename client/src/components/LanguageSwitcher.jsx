// Sélecteur de langue : traduit la page entière avec Google Traduction (voir lib/googleTranslate.js).
import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { t } from '../texts';
import { LANGUAGES, currentLanguage, setLanguage } from '../lib/googleTranslate';

// Drapeaux dessinés en SVG : les drapeaux « emoji » ne s'affichent pas sous Windows
const star = (cx, cy, r, rot = -90) =>
  Array.from({ length: 10 }, (_, i) => {
    const a = ((rot + i * 36) * Math.PI) / 180;
    const rad = i % 2 === 0 ? r : r * 0.382;
    return `${(cx + rad * Math.cos(a)).toFixed(2)},${(cy + rad * Math.sin(a)).toFixed(2)}`;
  }).join(' ');

const FLAGS = {
  fr: (
    <svg viewBox="0 0 30 20"><rect width="10" height="20" fill="#0055a4" /><rect x="10" width="10" height="20" fill="#fff" /><rect x="20" width="10" height="20" fill="#ef4135" /></svg>
  ),
  en: (
    <svg viewBox="0 0 60 40">
      <clipPath id="uk-s"><path d="M0,0 v40 h60 v-40 z" /></clipPath>
      <clipPath id="uk-t"><path d="M30,20 h30 v20 z v20 h-30 z h-30 v-20 z v-20 h30 z" /></clipPath>
      <g clipPath="url(#uk-s)">
        <path d="M0,0 v40 h60 v-40 z" fill="#012169" />
        <path d="M0,0 L60,40 M60,0 L0,40" stroke="#fff" strokeWidth="8" />
        <path d="M0,0 L60,40 M60,0 L0,40" clipPath="url(#uk-t)" stroke="#c8102e" strokeWidth="5" />
        <path d="M30,0 v40 M0,20 h60" stroke="#fff" strokeWidth="12" />
        <path d="M30,0 v40 M0,20 h60" stroke="#c8102e" strokeWidth="7" />
      </g>
    </svg>
  ),
  es: (
    <svg viewBox="0 0 30 20"><rect width="30" height="20" fill="#aa151b" /><rect y="5" width="30" height="10" fill="#f1bf00" /></svg>
  ),
  'zh-CN': (
    <svg viewBox="0 0 30 20">
      <rect width="30" height="20" fill="#de2910" />
      <polygon points={star(5, 5, 3)} fill="#ffde00" />
      <polygon points={star(10, 2, 1, -70)} fill="#ffde00" />
      <polygon points={star(12, 4, 1, -50)} fill="#ffde00" />
      <polygon points={star(12, 7, 1, -30)} fill="#ffde00" />
      <polygon points={star(10, 9, 1, -10)} fill="#ffde00" />
    </svg>
  ),
};

const Flag =({ code }) => <span className="flag" aria-hidden>{FLAGS[code] || null}</span>;

export default function LanguageSwitcher({ align = 'right' }) {
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState(currentLanguage);
  const [busy, setBusy] = useState(false);
  const ref = useRef(null);
  const listId = useId();
  const current = LANGUAGES.find((l) => l.code === lang) || LANGUAGES[0];

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => (e.type === 'keydown' ? e.key === 'Escape' && setOpen(false) : !ref.current?.contains(e.target) && setOpen(false));
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  const choose = async (code) => {
    setOpen(false);
    if (code === lang) return;
    setBusy(true);
    const ok = await setLanguage(code);
    setBusy(false);
    if (ok) setLang(code);
    else toast.error(t('lang.unavailable'));
  };

  // translate="no" : le sélecteur affiche toujours le nom de chaque langue dans sa propre langue
  return (
    <div className="lang notranslate" translate="no" ref={ref}>
      <button type="button" className="btn btn-ghost lang-btn" onClick={() => setOpen((o) => !o)} aria-haspopup="listbox" aria-expanded={open} aria-controls={listId} aria-label={`${t('lang.label')} : ${current.label}`} disabled={busy}>
        {busy ? <Loader2 size={16} className="spin" aria-hidden /> : <Flag code={current.code} />}
        <span className="lang-short">{current.short}</span>
        <ChevronDown size={14} aria-hidden />
      </button>
      {open && (
        <ul id={listId} className={`lang-menu glass align-${align}`} role="listbox" aria-label={t('lang.label')}>
          {LANGUAGES.map((l) => (
            <li key={l.code} role="option" aria-selected={l.code === current.code}>
              <button type="button" className={l.code === current.code ? 'on' : ''} lang={l.code} onClick={() => choose(l.code)}>
                <Flag code={l.code} />
                <span>{l.label}</span>
                {l.code === current.code && <Check size={16} aria-hidden />}
              </button>
            </li>
          ))}
          <li role="presentation" className="lang-credit">{t('lang.poweredBy')}</li>
        </ul>
      )}
    </div>
  );
}
