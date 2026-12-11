// « Ma boutique » : infos affichées sur le site, page « À propos » (texte, secteur, carte), heures de retrait,
// numéro WhatsApp qui reçoit les commandes, couleurs du site et des boutons, avec aperçu en direct
import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { t } from '../../texts';
import { motion } from 'framer-motion';
import { Clock, ImagePlus, MapPin, MessageCircle, Save, Tag, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { api, assetUrl } from '../../lib/api';
import { codeText, errorText, fieldErrors } from '../../lib/errors';
import { isHex, readableOn } from '../../lib/colors';
import { isEmail } from '../../lib/validators';
import { timeSlots } from '../../lib/pickup';
import { useShop } from '../../context/ShopContext';
import Button from '../../components/ui/Button';
import Field from '../../components/ui/Field';
import Skeleton from '../../components/ui/Skeleton';

const MapPicker = lazy(() => import('../../components/MapPicker')); // la carte n'est chargée que sur cette page

const FIELDS = ['name', 'description', 'about', 'sector', 'address', 'city', 'specialties', 'whatsapp', 'phone', 'email', 'hours', 'openTime', 'closeTime', 'primaryColor', 'buttonColor'];
const MAX_MB = 5;

// Couleurs proposées en un clic (l'admin peut aussi choisir n'importe quelle autre couleur)
const PRESETS = [
  { name: 'Indigo', hex: '#2b2f8f' },
  { name: 'Bleu', hex: '#1d4ed8' },
  { name: 'Vert', hex: '#0f7a56' },
  { name: 'Violet', hex: '#7c3aed' },
  { name: 'Rose', hex: '#db2777' },
  { name: 'Rouge', hex: '#c0283a' },
  { name: 'Orange', hex: '#ea580c' },
  { name: 'Noir', hex: '#111111' },
];

// Sélecteur de couleur : pastilles, palette libre et code #rrggbb. Vide = couleur d'origine.
function ColorField({ label, hint, value, onChange, defaultHex, error }) {
  const current = value.toLowerCase();
  return (
    <div className="color-field">
      <span className="lbl" style={{ fontWeight: 600, fontSize: '0.9rem' }}>{label}</span>
      <div className="swatches" role="group" aria-label={t('shop.colorPresets', { label })}>
        {PRESETS.map((p) => (
          <button key={p.hex} type="button" className="swatch" title={p.name} aria-label={p.name} aria-pressed={current === p.hex}
            style={{ background: p.hex, '--sw-fg': readableOn(p.hex) }} onClick={() => onChange(p.hex)} />
        ))}
      </div>
      <div className="color-row">
        <input type="color" className="color-input" value={isHex(value) ? value : defaultHex} onChange={(e) => onChange(e.target.value)} aria-label={t('shop.colorPick', { label })} />
        <input className="input color-hex" value={value} placeholder={defaultHex} maxLength={7} spellCheck={false} aria-label={t('shop.colorCode', { label })}
          onChange={(e) => onChange(e.target.value && !e.target.value.startsWith('#') ? `#${e.target.value}` : e.target.value)} />
        <Button variant="ghost" size="sm" onClick={() => onChange('')} disabled={!value}>{t('shop.colorReset')}</Button>
      </div>
      {error ? <span className="error" role="alert">{error}</span> : hint && <span className="hint">{hint}</span>}
    </div>
  );
}

function ImagePicker({ label, id, preview, onPick, onRemove, error, tall }) {
  return (
    <div className={`field ${error ? 'has-error' : ''}`}>
      <label htmlFor={id}>{label}</label>
      <label className={`dropzone ${tall ? 'wide' : ''}`} htmlFor={id}>
        {preview ? <img src={preview} alt={t('shop.imagePreview', { label })} /> : <span><ImagePlus size={26} aria-hidden /><br />{t('art.choosePhoto')}</span>}
      </label>
      <input id={id} className="sr-only" type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={onPick} />
      {preview && <div><Button variant="ghost" size="sm" icon={Trash2} onClick={onRemove}>{t('shop.removeImage')}</Button></div>}
      {error && <span className="error" role="alert">{error}</span>}
    </div>
  );
}

const Section = ({ id, title, text, children }) => (
  <section className="form-section" aria-labelledby={id}>
    <h2 className="h-sm" id={id}>{title}</h2>
    {text && <p className="muted small" style={{ margin: '-0.4rem 0 0' }}>{text}</p>}
    {children}
  </section>
);

export default function Shop() {
  const { shop, loading, setShop, setPreview } = useShop();
  const [form, setForm] = useState(null);
  const [coords, setCoords] = useState({ lat: '', lng: '' });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [logo, setLogo] = useState({ file: null, preview: null, removed: false });
  const [banner, setBanner] = useState({ file: null, preview: null, removed: false });
  const hours = useMemo(() => timeSlots('00:00', '23:30'), []);

  // Remplit le formulaire une seule fois, quand les infos sont chargées
  useEffect(() => {
    if (!shop || form) return;
    setForm(Object.fromEntries(FIELDS.map((k) => [k, shop[k] || ''])));
    setCoords({ lat: Number.isFinite(shop.latitude) ? String(shop.latitude) : '', lng: Number.isFinite(shop.longitude) ? String(shop.longitude) : '' });
    setLogo({ file: null, preview: assetUrl(shop.logo), removed: false });
    setBanner({ file: null, preview: assetUrl(shop.banner), removed: false });
  }, [shop, form]);

  // Aperçu en direct : toute l'interface prend les couleurs choisies avant même l'enregistrement
  useEffect(() => {
    if (form) setPreview({ primary: form.primaryColor, button: form.buttonColor });
  }, [form?.primaryColor, form?.buttonColor]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => setPreview(null), [setPreview]); // en quittant la page sans enregistrer, on revient aux couleurs enregistrées

  useEffect(() => () => [logo.preview, banner.preview].forEach((p) => p?.startsWith('blob:') && URL.revokeObjectURL(p)), []); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading || !form) {
    return <div className="page admin-page"><h1 className="page-title">{t('shop.title')}</h1><div className="stack"><Skeleton h={60} /><Skeleton h={120} /><Skeleton h={60} /></div></div>;
  }

  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    setErrors((er) => ({ ...er, [key]: undefined }));
  };
  const setColor = (key) => (v) => {
    setForm((f) => ({ ...f, [key]: v }));
    setErrors((er) => ({ ...er, [key]: undefined }));
  };
  const setCoord = (key) => (e) => {
    setCoords((c) => ({ ...c, [key]: e.target.value }));
    setErrors((er) => ({ ...er, latitude: undefined, longitude: undefined }));
  };

  const picker = (setter, key) => (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!/^image\/(jpeg|png|webp|gif)$/.test(f.type)) return setErrors((er) => ({ ...er, [key]: codeText('image_format') }));
    if (f.size > MAX_MB * 1024 * 1024) return setErrors((er) => ({ ...er, [key]: codeText('image_too_large') }));
    setter({ file: f, preview: URL.createObjectURL(f), removed: false });
    setErrors((er) => ({ ...er, [key]: undefined }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    if (!form.name.trim()) er.name = codeText('shop_name_required');
    const wa = form.whatsapp.replace(/\D/g, '');
    if (!wa) er.whatsapp = t('shop.whatsappRequired');
    else if (wa.length < 8 || wa.length > 15) er.whatsapp = codeText('whatsapp_invalid');
    if (form.email && !isEmail(form.email)) er.email = codeText('email_invalid');
    if (form.primaryColor && !isHex(form.primaryColor)) er.primaryColor = codeText('color_invalid');
    if (form.buttonColor && !isHex(form.buttonColor)) er.buttonColor = codeText('color_invalid');
    if (form.openTime >= form.closeTime) er.closeTime = codeText('hours_order');
    const lat = coords.lat.trim(), lng = coords.lng.trim();
    if (lat && !(Number.isFinite(Number(lat)) && Math.abs(Number(lat)) <= 90)) er.latitude = codeText('lat_invalid');
    if (lng && !(Number.isFinite(Number(lng)) && Math.abs(Number(lng)) <= 180)) er.longitude = codeText('lng_invalid');
    setErrors(er);
    if (Object.keys(er).length) {
      toast.error(t('shop.checkFields'));
      return;
    }

    const data = new FormData();
    FIELDS.forEach((k) => data.append(k, form[k].trim()));
    data.append('latitude', lat);
    data.append('longitude', lng);
    if (logo.file) data.append('logo', logo.file);
    if (banner.file) data.append('banner', banner.file);
    data.append('removeLogo', String(logo.removed));
    data.append('removeBanner', String(banner.removed));

    setSaving(true);
    try {
      const saved = await api.put('/api/shopinfo', data);
      setShop(saved); // la page d'accueil, « À propos » et le header sont mis à jour tout de suite
      setLogo({ file: null, preview: assetUrl(saved.logo), removed: false });
      setBanner({ file: null, preview: assetUrl(saved.banner), removed: false });
      toast.success(t('shop.saved'));
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  const specialties = form.specialties.split(/[,;\n]/).map((s) => s.trim()).filter(Boolean);
  const addressLine = [form.address, form.city].filter(Boolean).join(', ');

  return (
    <div className="page admin-page">
      <div className="page-head">
        <h1 className="page-title">{t('shop.title')}</h1>
        <p className="muted">{t('shop.subtitle')}</p>
      </div>

      <div className="shop-edit">
        <form onSubmit={submit} className="card pad stack form-sections" noValidate>
          <Section id="s-general" title={t('shop.sectionGeneral')}>
            <Field label={t('shop.name')} hint={t('shop.nameHint')} value={form.name} onChange={set('name')} error={errors.name} maxLength={120} />
            <Field as="textarea" label={t('shop.description')} hint={t('shop.descriptionHint')} value={form.description} onChange={set('description')} error={errors.description} maxLength={2000} style={{ minHeight: 84 }} />
            <Field as="textarea" label={t('shop.about')} hint={t('shop.aboutHint')} value={form.about} onChange={set('about')} error={errors.about} maxLength={4000} />
            <div className="grid-2">
              <Field label={t('shop.sector')} placeholder={t('shop.sectorPlaceholder')} value={form.sector} onChange={set('sector')} error={errors.sector} maxLength={120} />
              <Field label={t('shop.specialties')} hint={t('shop.specialtiesHint')} value={form.specialties} onChange={set('specialties')} error={errors.specialties} />
            </div>
          </Section>

          <Section id="s-contact" title={t('shop.sectionContact')}>
            <Field label={t('shop.whatsapp')} type="tel" inputMode="tel" placeholder="+225 07 00 00 00 00" hint={t('shop.whatsappHint')} value={form.whatsapp} onChange={set('whatsapp')} error={errors.whatsapp} />
            <div className="grid-2">
              <Field label={t('shop.phone')} type="tel" inputMode="tel" value={form.phone} onChange={set('phone')} error={errors.phone} />
              <Field label={t('shop.email')} type="email" value={form.email} onChange={set('email')} error={errors.email} />
            </div>
          </Section>

          <Section id="s-location" title={t('shop.sectionLocation')} text={t('shop.locationText')}>
            <div className="grid-2">
              <Field label={t('shop.address')} value={form.address} onChange={set('address')} error={errors.address} />
              <Field label={t('shop.city')} value={form.city} onChange={set('city')} error={errors.city} />
            </div>
            <Suspense fallback={<Skeleton h={300} r={16} />}>
              <MapPicker lat={coords.lat} lng={coords.lng} address={addressLine} onPick={(la, ln) => { setCoords({ lat: String(la), lng: String(ln) }); setErrors((er) => ({ ...er, latitude: undefined, longitude: undefined })); }} />
            </Suspense>
            <div className="grid-2">
              <Field label={t('shop.latitude')} inputMode="decimal" value={coords.lat} onChange={setCoord('lat')} error={errors.latitude} placeholder="5.3599517" />
              <Field label={t('shop.longitude')} inputMode="decimal" value={coords.lng} onChange={setCoord('lng')} error={errors.longitude} placeholder="-4.0082563" />
            </div>
          </Section>

          <Section id="s-hours" title={t('shop.sectionHours')}>
            <Field as="textarea" label={t('shop.hours')} placeholder={t('shop.hoursPlaceholder')} value={form.hours} onChange={set('hours')} error={errors.hours} style={{ minHeight: 76 }} />
            <p className="muted small" style={{ margin: 0 }}>{t('shop.pickupHoursText')}</p>
            <div className="grid-2">
              <Field as="select" label={t('shop.openTime')} value={form.openTime} onChange={set('openTime')} error={errors.openTime}>
                {hours.map((h) => <option key={h} value={h}>{h}</option>)}
              </Field>
              <Field as="select" label={t('shop.closeTime')} value={form.closeTime} onChange={set('closeTime')} error={errors.closeTime}>
                {hours.map((h) => <option key={h} value={h}>{h}</option>)}
              </Field>
            </div>
          </Section>

          <Section id="s-colors" title={t('shop.sectionColors')} text={t('shop.colorsText')}>
            <ColorField label={t('shop.siteColor')} hint={t('shop.siteColorHint')} value={form.primaryColor} onChange={setColor('primaryColor')} defaultHex="#2b2f8f" error={errors.primaryColor} />
            <ColorField label={t('shop.buttonColor')} hint={t('shop.buttonColorHint')} value={form.buttonColor} onChange={setColor('buttonColor')} defaultHex="#ff9f43" error={errors.buttonColor} />
          </Section>

          <Section id="s-images" title={t('shop.sectionImages')}>
            <div className="grid-2">
              <ImagePicker label={t('shop.logo')} id="shop-logo" preview={logo.preview} error={errors.logo} onPick={picker(setLogo, 'logo')} onRemove={() => setLogo({ file: null, preview: null, removed: true })} />
              <ImagePicker label={t('shop.banner')} id="shop-banner" tall preview={banner.preview} error={errors.banner} onPick={picker(setBanner, 'banner')} onRemove={() => setBanner({ file: null, preview: null, removed: true })} />
            </div>
          </Section>

          <div className="form-submit"><Button type="submit" size="lg" icon={Save} loading={saving}>{t('common.save')}</Button></div>
        </form>

        <aside className="shop-preview" aria-label={t('shop.preview')}>
          <p className="muted small">{t('shop.preview')}</p>
          <motion.div className="card preview-card" layout>
            <div className="preview-banner" style={banner.preview ? { backgroundImage: `url(${banner.preview})` } : undefined} />
            <div className="preview-body">
              <span className="preview-logo">{logo.preview ? <img src={logo.preview} alt="" /> : <MessageCircle size={22} aria-hidden />}</span>
              <h3>{form.name || t('shop.namePlaceholder')}</h3>
              {form.sector && <p className="muted small row"><Tag size={14} aria-hidden /> {form.sector}</p>}
              {addressLine && <p className="muted small row"><MapPin size={14} aria-hidden /> {addressLine}</p>}
              <p className="preview-desc">{form.description || t('shop.descriptionPlaceholder')}</p>
              {specialties.length > 0 && <div className="chips">{specialties.map((s) => <span className="chip" key={s}>{s}</span>)}</div>}
              {form.hours && <p className="small row" style={{ alignItems: 'flex-start', whiteSpace: 'pre-line' }}><Clock size={14} aria-hidden style={{ marginTop: 4 }} /> {form.hours}</p>}
              {form.whatsapp && <p className="small row"><MessageCircle size={14} aria-hidden /> +{form.whatsapp.replace(/\D/g, '')}</p>}
              <div className="preview-buttons" aria-hidden>
                <span className="btn btn-primary btn-sm">{t('article.add')}</span>
                <span className="btn btn-accent btn-sm">{t('cart.send')}</span>
              </div>
            </div>
          </motion.div>
        </aside>
      </div>
    </div>
  );
}
