// Partage des PHOTOS par WhatsApp (téléphones compatibles) : un lien wa.me ne peut pas contenir d'image,
// mais l'API de partage du navigateur peut envoyer de vrais fichiers image avec le texte.
// Le client choisit ensuite la conversation de la boutique dans la fenêtre de partage.
import { assetUrl } from './api';

export const canShareFiles = () =>
  typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof navigator.canShare === 'function' && typeof File === 'function';

const slug = (s) => s.normalize('NFD').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase().slice(0, 40) || 'article';

// Retourne 'shared', 'cancelled' ou 'unsupported'
export async function sharePhotos({ items, text, title }) {
  const files = [];
  for (const it of items.slice(0, 8)) {
    const image = it.article?.image;
    if (!image || image.startsWith('data:')) continue;
    try {
      const res = await fetch(assetUrl(image));
      const blob = await res.blob();
      const ext = (blob.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg');
      files.push(new File([blob], `${slug(it.article.name)}.${ext}`, { type: blob.type || 'image/jpeg' }));
    } catch {
      /* photo inaccessible : on partage les autres */
    }
  }
  if (!files.length || !navigator.canShare({ files })) return 'unsupported';
  try {
    await navigator.share({ files, text, title });
    return 'shared';
  } catch (err) {
    return err?.name === 'AbortError' ? 'cancelled' : 'unsupported';
  }
}
