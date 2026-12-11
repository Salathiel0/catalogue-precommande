// Statuts de commande qui comptent dans le chiffre d'affaires
const REVENUE_STATUSES = ['CONFIRMEE', 'PRETE', 'RECUPEREE'];

const round2 = (n) => Math.round(n * 100) / 100;

module.exports = { REVENUE_STATUSES, round2 };
