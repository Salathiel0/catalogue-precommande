// Envoi du bon de commande par WhatsApp depuis le téléphone du client (quand l'API WhatsApp Business n'est pas configurée).
// Un lien wa.me ne peut contenir que du texte ; le partage du navigateur, lui, envoie une vraie image avec le texte :
// WhatsApp reçoit UN message (l'image du bon de commande + le détail en légende). Le client choisit la conversation de la boutique.

export const canShareFile = (file) =>
  typeof navigator !== 'undefined' && typeof navigator.share === 'function' && typeof navigator.canShare === 'function' && !!file && navigator.canShare({ files: [file] });

// Retourne 'shared', 'cancelled' ou 'unsupported'
export async function shareOrderImage({ file, text, title }) {
  if (!canShareFile(file)) return 'unsupported';
  try {
    await navigator.share({ files: [file], text, title });
    return 'shared';
  } catch (err) {
    return err?.name === 'AbortError' ? 'cancelled' : 'unsupported';
  }
}

// Téléphone ou tablette capable de partager des images (décide, au moment de commander, d'ouvrir ou non WhatsApp en texte)
export const deviceCanShareImages = () => {
  if (typeof File !== 'function') return false;
  try {
    return canShareFile(new File([new Blob(['x'], { type: 'image/jpeg' })], 'test.jpg', { type: 'image/jpeg' }));
  } catch {
    return false;
  }
};
