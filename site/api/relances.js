/* La tache du matin : les relances automatiques (voir _relances.js).
 *
 * Vercel l'appelle chaque jour a 8 h (heure d'Abidjan, UTC), selon la
 * section « crons » de vercel.json. Personne d'autre ne doit pouvoir la
 * declencher : elle envoie des e-mails a des clients. Vercel joint a son
 * appel l'en-tete « Authorization: Bearer <CRON_SECRET> » quand la
 * variable CRON_SECRET est posee dans le projet ; sans elle, la tache
 * refuse de tourner (503) plutot que de tourner pour n'importe qui.
 *
 * En CommonJS, et non en module ES : Vercel compile les .js en CommonJS
 * (voir verifier.py, « import.meta »).
 */

const crypto = require('crypto');
const relances = require('./_relances.js');

function egal(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const secret = process.env.CRON_SECRET || '';
  if (!secret) {
    return res.status(503).json({ ok: false, configure: false,
      message: 'CRON_SECRET n’est pas posé : la tâche des relances ne tourne pas.' });
  }
  if (!egal(req.headers.authorization || '', 'Bearer ' + secret)) {
    return res.status(401).json({ ok: false });
  }
  const bilan = await relances.executer();
  return res.status(bilan.ok ? 200 : 503).json(bilan);
};
