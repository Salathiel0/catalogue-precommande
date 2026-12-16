// Son des nouvelles notifications : un court carillon (généré, aucun fichier audio à télécharger).
//
// Les navigateurs n'autorisent le son qu'après une première action de l'utilisateur sur la page (clic, touche) :
// le son est « déverrouillé » à ce moment-là. Avant, la notification reste visible, sans son.
const PREF_KEY = 'catalogue_notif_sound'; // 'off' = son coupé par l'utilisateur

let ctx = null;

export const soundEnabled = () => localStorage.getItem(PREF_KEY) !== 'off';
export const setSoundEnabled = (on) => localStorage.setItem(PREF_KEY, on ? 'on' : 'off');

function audio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!ctx) ctx = new AC();
  return ctx;
}

// À appeler une fois au démarrage : déverrouille le son au premier geste de l'utilisateur
export function unlockSoundOnFirstGesture() {
  const unlock = () => {
    const c = audio();
    if (c?.state === 'suspended') c.resume().catch(() => {});
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
  };
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', unlock);
}

// Carillon à deux notes (environ 0,6 s)
function chime() {
  const c = audio();
  if (!c || c.state !== 'running') return false;
  const now = c.currentTime;
  [
    [880, 0],
    [1318.5, 0.16],
  ].forEach(([freq, at]) => {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, now + at);
    gain.gain.exponentialRampToValueAtTime(0.25, now + at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + at + 0.45);
    osc.connect(gain).connect(c.destination);
    osc.start(now + at);
    osc.stop(now + at + 0.5);
  });
  return true;
}

// Plusieurs onglets ouverts : un seul joue l'alerte pour une même notification
function claim(id) {
  if (id === undefined || id === null) return true;
  const key = `catalogue_notif_played_${id}`;
  try {
    if (localStorage.getItem(key)) return false;
    localStorage.setItem(key, String(Date.now()));
    setTimeout(() => localStorage.removeItem(key), 60000);
  } catch {
    /* stockage indisponible : on joue quand même */
  }
  return true;
}

let lastPlayed = 0;

// Joue le son (s'il n'est pas coupé). id : identifiant de la notification, évite le double son entre onglets.
export function playNotificationAlert(id) {
  if (!soundEnabled() || !claim(id)) return;
  if (Date.now() - lastPlayed < 1500) return; // une rafale de notifications = une seule alerte
  lastPlayed = Date.now();
  chime();
}
