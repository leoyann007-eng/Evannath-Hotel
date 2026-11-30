// Les relances automatiques J1, J3, J7 et le resume du matin a la reception.
// Lance depuis la racine du depot :  node tests/relances.test.mjs
//
// CE QUI SE JOUE ICI.
//
//   1. LE BON JOUR, UNE SEULE FOIS. J1, J3, J7 comptes depuis le dernier
//      changement de statut ; jamais deux fois la meme ; et si la tache n'a
//      pas tourne pendant des jours, seulement la plus avancee — pas J1 et
//      J3 d'un coup.
//   2. LE BON CLIENT. Seulement une demande « repondue » ou « devis », avec
//      une adresse, pour qui la reception n'a pas coche « ne pas relancer ».
//      Jamais une demande nouvelle (c'est l'hotel qui doit), gagnee ou perdue.
//   3. UN ENVOI RATE N'EST PAS UN ENVOI. Sans Resend, ou refuse, la relance
//      n'est pas marquee : elle repartira au passage suivant.
//   4. LA RECEPTION EST PREVENUE des demandes sans reponse depuis 24 h.
//   5. PERSONNE D'AUTRE QUE VERCEL ne declenche la tache.

import { createRequire } from 'node:module';

delete process.env.BLOB_READ_WRITE_TOKEN;
delete process.env.RESEND_API_KEY;
delete process.env.MAIL_EXP;
process.env.MAIL_DEST = 'reception@evannath.test';

const require = createRequire(import.meta.url);
const demandes = require('../site/api/_demandes.js');
const relances = require('../site/api/_relances.js');

let ok = 0, ko = 0;
function verifie(nom, condition, detail) {
  if (condition) { ok++; console.log('  ok     ', nom); }
  else { ko++; console.log('  ECHEC  ', nom, detail === undefined ? '' : JSON.stringify(detail).slice(0, 400)); }
}

const JOUR = 24 * 3600e3;
const D0 = new Date('2027-03-01T09:00:00Z');
const le = (jours) => new Date(D0.getTime() + jours * JOUR);
const qui = { nom: 'Réception' };

/* Un faux Resend : il note ce qu'on lui confie. */
let envoyes = [], refuser = false;
const envoyer = async (m) => { if (refuser) return { ok: false, raison: 'refuse' }; envoyes.push(m); return { ok: true }; };
const passage = async (jours) => { envoyes = []; return relances.executer({ maintenant: le(jours), envoyer }); };
const aClient = (id) => envoyes.filter((m) => m.objet.includes(id));

const nouvelle = (ref, extra = {}) => demandes.enregistrer({ type: extra.type || 'devis', ref, canal: 'whatsapp',
  page: '/seminaires', langue: extra.langue || 'fr',
  donnees: { nom: extra.nom || 'Awa Koné', tel: '0708091011', email: extra.email === undefined ? 'awa@exemple.ci' : extra.email,
    societe: 'Orange CI', participants: '30' } }, D0);

await nouvelle('EVN-AAAAAA');                         // le cas nominal
await nouvelle('EVN-BBBBBB', { nom: 'Yao K.' });      // la tache ne tourne qu'a J4
await nouvelle('EVN-CCCCCC', { nom: 'Sans adresse', email: '' });
await nouvelle('EVN-DDDDDD', { nom: 'Ne pas relancer' });
await nouvelle('EVN-EEEEEE', { nom: 'Fatou B.', langue: 'en' });
await nouvelle('EVN-FFFFFF', { nom: 'Reste nouvelle' });
for (const id of ['EVN-AAAAAA', 'EVN-BBBBBB', 'EVN-CCCCCC', 'EVN-DDDDDD', 'EVN-EEEEEE']) {
  await demandes.modifier(id, { statut: 'repondue' }, qui, D0);
}
await demandes.modifier('EVN-DDDDDD', { relancer: false }, qui, D0);

// ── 1. Le calendrier ────────────────────────────────────────────────────
let r = await passage(0.5);
verifie('a J+12 h : rien ne part au client', r.ok && r.relances.length === 0, r);
r = await passage(1.1);
verifie('a J1 : la relance J1 part', aClient('EVN-AAAAAA').length === 1
  && /avez-vous tout ce qu’il vous faut/.test(aClient('EVN-AAAAAA')[0].objet), envoyes.map((m) => m.objet));
verifie('… repondre-a : la reception', aClient('EVN-AAAAAA')[0] && aClient('EVN-AAAAAA')[0].replyTo === 'reception@evannath.test');
let l = (await demandes.lister()).demandes;
let a = l.find((x) => x.id === 'EVN-AAAAAA');
verifie('… notee dans la demande, avec une ligne au fil', a.relances.j1 && a.fil.some((f) => f.x === 'Relance J1 envoyée au client par e-mail'), a.relances);
verifie('… la prochaine est J3, le 4 mars', demandes.prochaine(a, le(1.2)).etape === 'j3'
  && demandes.prochaine(a, le(1.2)).le.startsWith('2027-03-04'), demandes.prochaine(a, le(1.2)));
r = await passage(1.6);
verifie('le meme jour, un second passage : rien de plus', aClient('EVN-AAAAAA').length === 0, envoyes.map((m) => m.objet));
r = await passage(3.1);
verifie('a J3 : la relance J3', aClient('EVN-AAAAAA').length === 1 && /tient-il toujours/.test(aClient('EVN-AAAAAA')[0].html));
r = await passage(7.1);
verifie('a J7 : la derniere', aClient('EVN-AAAAAA').length === 1 && /Dernier message/.test(aClient('EVN-AAAAAA')[0].objet));
r = await passage(30);
verifie('apres J7 : plus jamais rien', aClient('EVN-AAAAAA').length === 0);
a = (await demandes.lister()).demandes.find((x) => x.id === 'EVN-AAAAAA');
verifie('… et plus de « prochaine »', demandes.prochaine(a, le(30)) === null, demandes.prochaine(a, le(30)));

// ── 2. Qui on relance ───────────────────────────────────────────────────
const tous = [];
for (const j of [1.1, 3.1, 7.1]) { await passage(j); tous.push(...envoyes); }
verifie('jamais un client sans adresse', !tous.some((m) => m.objet.includes('EVN-CCCCCC')));
verifie('jamais un client « ne pas relancer »', !tous.some((m) => m.objet.includes('EVN-DDDDDD')));
verifie('jamais une demande encore nouvelle', !tous.some((m) => m.objet.includes('EVN-FFFFFF')));
const en = (await demandes.lister()).demandes.find((x) => x.id === 'EVN-EEEEEE');
const msgEn = relances.message(en, 'j1');
verifie('un client anglophone recoit l anglais', /Dear Fatou/.test(msgEn.html) && /quote|replied/.test(msgEn.html), msgEn.paragraphes);
const msgFr = relances.message(a, 'j3');
verifie('aucun prix ni remise dans les relances', !/FCFA|\bF\b|%|remise|gratuit/i.test(msgFr.paragraphes.join(' ')
  + relances.message(a, 'j7').paragraphes.join(' ')), msgFr.paragraphes);

/* La tache n'a pas tourne pendant quatre jours : J3 seulement, pas J1 avec. */
await nouvelle('EVN-GGGGGG', { nom: 'Rattrapage' });
await demandes.modifier('EVN-GGGGGG', { statut: 'repondue' }, qui, le(10));
r = await relances.executer({ maintenant: le(14.2), envoyer: async (m) => { envoyes.push(m); return { ok: true }; } });
const g = r.relances.filter((x) => x.id === 'EVN-GGGGGG');
verifie('quatre jours sans passage : J3 seule, pas J1 et J3 d un coup', g.length === 1 && g[0].etape === 'j3', g);
const gg = (await demandes.lister()).demandes.find((x) => x.id === 'EVN-GGGGGG');
verifie('… et la suivante est J7', demandes.prochaine(gg, le(14.3)).etape === 'j7', demandes.prochaine(gg, le(14.3)));

/* Le devis part : les relances repartent de J1. */
await nouvelle('EVN-HHHHHH', { nom: 'Devis' });
await demandes.modifier('EVN-HHHHHH', { statut: 'repondue' }, qui, le(20));
await relances.executer({ maintenant: le(21.1), envoyer });
await demandes.modifier('EVN-HHHHHH', { statut: 'devis' }, qui, le(21.5));
r = await relances.executer({ maintenant: le(22.0), envoyer });
verifie('devis envoye a J1,5 : rien le lendemain matin (moins d un jour)', !r.relances.some((x) => x.id === 'EVN-HHHHHH'), r.relances);
envoyes = [];
r = await relances.executer({ maintenant: le(22.6), envoyer });
const h = aClient('EVN-HHHHHH');
verifie('… puis J1 du devis, qui parle du devis', h.length === 1 && /envoyé un devis/.test(h[0].html), h.map((m) => m.objet));

/* Gagnee : plus rien. */
await demandes.modifier('EVN-HHHHHH', { statut: 'gagnee', montant: 500000 }, qui, le(23));
r = await relances.executer({ maintenant: le(30), envoyer });
verifie('une demande gagnee n est plus relancee', !r.relances.some((x) => x.id === 'EVN-HHHHHH'));

// ── 3. Un envoi rate ────────────────────────────────────────────────────
await nouvelle('EVN-IIIIII', { nom: 'Envoi rate' });
await demandes.modifier('EVN-IIIIII', { statut: 'repondue' }, qui, le(40));
refuser = true;
r = await relances.executer({ maintenant: le(41.1), envoyer });
refuser = false;
const rate = r.relances.find((x) => x.id === 'EVN-IIIIII');
verifie('Resend refuse : la relance est notee en echec', rate && rate.ok === false, rate);
const ii = (await demandes.lister()).demandes.find((x) => x.id === 'EVN-IIIIII');
verifie('… et pas marquee comme partie', !(ii.relances && ii.relances.j1), ii.relances);
envoyes = [];
await relances.executer({ maintenant: le(41.5), envoyer });
verifie('… elle repart au passage suivant', aClient('EVN-IIIIII').length === 1);
r = await relances.executer({ maintenant: le(60) });
verifie('sans Resend (vraie fonction) : « non-configure », rien de marque',
  r.relances.every((x) => x.ok === false && x.raison === 'non-configure'), r.relances);

// ── 4. Le resume du matin a la reception ────────────────────────────────
envoyes = [];
r = await relances.executer({ maintenant: le(2), envoyer });
const resume = envoyes.find((m) => Array.isArray(m.a) && m.a.includes('reception@evannath.test'));
verifie('la reception recoit les demandes sans reponse depuis 24 h', resume && r.reception.n >= 1
  && /EVN-FFFFFF/.test(resume.html) && /sans réponse depuis plus de 24 h/.test(resume.objet), r.reception);
delete process.env.MAIL_DEST;
envoyes = [];
r = await relances.executer({ maintenant: le(2), envoyer });
verifie('sans MAIL_DEST : pas de resume', !envoyes.some((m) => Array.isArray(m.a)) && r.reception.ok === null, r.reception);

// ── 5. La tache elle-meme ───────────────────────────────────────────────
const tache = require('../site/api/relances.js');
function appel(auth) {
  const out = {};
  const res = { setHeader() {}, status(c) { out.code = c; return res; }, json(j) { out.json = j; return res; } };
  return Promise.resolve(tache({ method: 'GET', headers: auth ? { authorization: auth } : {} }, res)).then(() => out);
}
delete process.env.CRON_SECRET;
r = await appel('Bearer x');
verifie('sans CRON_SECRET : la tache refuse de tourner (503)', r.code === 503 && r.json.configure === false, r);
process.env.CRON_SECRET = 'un-secret-de-test-assez-long';
r = await appel('Bearer faux');
verifie('un mauvais jeton : 401', r.code === 401, r);
r = await appel();
verifie('pas de jeton : 401', r.code === 401, r);
r = await appel('Bearer un-secret-de-test-assez-long');
verifie('le bon jeton : la tache tourne (200)', r.code === 200 && r.json.ok === true, r.json);
verifie('l administration voit ce qui manque', JSON.stringify(relances.etat().manque.filter((m) => m !== 'base')) === '["envoi"]', relances.etat());

console.log(`\n${ok} verifications passees, ${ko} en echec`);
process.exit(ko ? 1 : 0);
