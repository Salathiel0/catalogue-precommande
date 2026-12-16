// Temps réel par Server-Sent Events (SSE) : le serveur pousse chaque notification au navigateur concerné.
// Choisi plutôt que les WebSockets : flux à sens unique, aucune dépendance, reconnexion simple, compatible avec Express.
const clients = new Map(); // userId -> ensemble de réponses HTTP ouvertes (un utilisateur peut avoir plusieurs onglets)

// Plafonds : chaque flux garde une connexion ouverte en permanence. Sans limite, un seul compte
// pourrait en ouvrir des milliers et épuiser la mémoire du serveur.
const MAX_STREAMS_PER_USER = 10; // largement assez pour plusieurs onglets et appareils
const MAX_STREAMS_TOTAL = 2000;

function stream(req, res) {
  const userId = req.user.id;
  const total = [...clients.values()].reduce((s, set) => s + set.size, 0);
  if ((clients.get(userId)?.size || 0) >= MAX_STREAMS_PER_USER || total >= MAX_STREAMS_TOTAL) {
    // Le navigateur réessaiera plus tard ; les notifications restent disponibles par l'interrogation toutes les 30 s
    return res.status(429).json({ code: 'too_many_streams', message: 'Trop de connexions ouvertes. Fermez quelques onglets.' });
  }
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no', // Nginx : ne pas mettre le flux en mémoire tampon
  });
  res.write('retry: 5000\n\n: connected\n\n');

  res.sessionId = req.sessionId; // session du compte qui a ouvert ce flux
  if (!clients.has(userId)) clients.set(userId, new Set());
  clients.get(userId).add(res);

  const heartbeat = setInterval(() => res.write(': ping\n\n'), 25000); // garde la connexion ouverte
  req.on('close', () => {
    clearInterval(heartbeat);
    clients.get(userId)?.delete(res);
    if (clients.get(userId)?.size === 0) clients.delete(userId);
  });
}

function push(userId, notification) {
  for (const res of clients.get(userId) || []) {
    res.write(`event: notification\ndata: ${JSON.stringify(notification)}\n\n`);
  }
}

// Une seule session par compte : les flux ouverts par une autre session (ancien appareil) reçoivent
// l'ordre de se déconnecter, puis sont fermés. keepSessionId = la session qui reste active (null = aucune).
function endOtherSessions(userId, keepSessionId, reason = 'session_replaced') {
  for (const res of [...(clients.get(userId) || [])]) {
    if (keepSessionId && res.sessionId === keepSessionId) continue;
    res.write(`event: logout\ndata: ${JSON.stringify({ reason })}\n\n`);
    res.end();
  }
}

module.exports = { stream, push, endOtherSessions, connectedCount: () => [...clients.values()].reduce((s, set) => s + set.size, 0) };
