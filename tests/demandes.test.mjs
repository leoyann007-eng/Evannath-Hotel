// Le module « Demandes », de bout en bout : du formulaire du site a l'onglet
// de l'administration.
// Lance depuis la racine du depot :  node tests/demandes.test.mjs
//
// CE QUI SE JOUE ICI.
//
//   1. UNE DEMANDE QUI NE LAISSE PAS DE TRACE. Avant ce module, une demande
//      partait sur WhatsApp ou par e-mail et n'etait gardee nulle part. Elle
//      doit maintenant etre enregistree, avec la MEME reference que celle
//      que le client a sous les yeux.
//   2. UN DOUBLON. Un double clic ou un reseau qui renvoie ne doit pas
//      creer deux demandes.
//   3. UN ROBOT OU UN FORMULAIRE INCOMPLET. Rien n'est garde.
//   4. DES NOMS ET TELEPHONES QUI FUIENT. Seuls l'Administrateur et la
//      Reception lisent les demandes ; la Communication et la Lecture seule
//      recoivent 403, sans meme apprendre combien il y en a.
//   5. UN SUIVI QUI NE LAISSE PAS DE TRACE. Chaque changement de statut, de
//      responsable ou de montant laisse une ligne signee dans le fil.

import { createRequire } from 'node:module';

process.env.ADMIN_MDP = 'essai';
delete process.env.BLOB_READ_WRITE_TOKEN;
delete process.env.RESEND_API_KEY;

const require = createRequire(import.meta.url);
const envoyer = (await import('../site/api/envoyer.js')).default;
const admin = (await import('../site/api/admin.js')).default;
const demandes = require('../site/api/_demandes.js');
const { interne } = require('../site/api/_comptes.js');

let ok = 0, ko = 0;
function verifie(nom, condition, detail) {
  if (condition) { ok++; console.log('  ok     ', nom); }
  else { ko++; console.log('  ECHEC  ', nom, detail === undefined ? '' : JSON.stringify(detail).slice(0, 400)); }
}

// ── Les deux fonctions, hors Vercel ─────────────────────────────────────
function formulaire(body, ip) {
  const req = { method: 'POST', body, headers: { 'x-forwarded-for': ip } };
  const out = {};
  const res = { setHeader() {}, status(c) { out.code = c; return res; }, json(j) { out.json = j; return res; } };
  return Promise.resolve(envoyer(req, res)).then(() => out);
}
const UA = 'Mozilla/5.0 (Windows NT 10.0) Chrome/130.0 Safari/537.36';
function appel(query, { methode = 'GET', body = null, cookie = '' } = {}) {
  const headers = { host: 'evannath.test', 'user-agent': UA, 'x-forwarded-for': '41.202.9.9' };
  if (cookie) headers.cookie = cookie;
  const req = { method: methode, query, body, headers };
  const out = { entetes: {} };
  const res = {
    statusCode: 0,
    setHeader(k, v) { out.entetes[k] = v; },
    getHeader(k) { return out.entetes[k]; },
    status(c) { out.code = c; return res; },
    json(j) { out.json = j; return res; },
    send(t) { out.texte = String(t); return res; },
  };
  return Promise.resolve(admin(req, res)).then(() => {
    out.cookie = String(out.entetes['Set-Cookie'] || '').split(';')[0];
    return out;
  });
}
const post = (a, body, o) => appel({ a }, { methode: 'POST', body, ...o });

const humain = { duree: 9000, website: '', page: '/reserver', langue: 'fr' };
const resa = { ...humain, type: 'reservation', nom: 'Awa Koné', email: 'awa@exemple.ci', tel: '07 08 09 10 11',
  chambre: 'Suite Anglaise', arrivee: '2026-12-19', depart: '2026-12-21', personnes: '2' };

// ── 1. Le formulaire en mode WhatsApp : la demande est gardee ──────────────
let r = await formulaire({ ...resa, mode: 'consigner', reference: 'EVN-ABC123' }, '10.0.0.1');
verifie('mode WhatsApp : la demande est gardee, avec SA reference', r.code === 200 && r.json.reference === 'EVN-ABC123'
  && r.json.consignee === true, r);
r = await formulaire({ ...resa, mode: 'consigner', reference: 'EVN-ABC123' }, '10.0.0.1');
verifie('le meme envoi deux fois : pas de doublon', r.code === 200 && r.json.reference === 'EVN-ABC123', r);
r = await formulaire({ ...resa, nom: 'Jean Yao', tel: '01 02 03 04 05', mode: 'consigner', reference: 'EVN-ABC123' }, '10.0.0.1');
verifie('un autre client, meme reference : il garde la sienne, suffixee', r.code === 200
  && /^EVN-ABC123-[0-9A-Z]{2}$/.test(r.json.reference), r);
r = await formulaire({ ...resa, mode: 'consigner', reference: '<script>' }, '10.0.0.2');
verifie('une reference fabriquee est refusee (400)', r.code === 400, r);
r = await formulaire({ ...resa, mode: 'consigner', reference: 'EVN-ROBOT1', website: 'http://spam' }, '10.0.0.3');
verifie('un robot (champ piege) : 200 sans rien garder', r.code === 200 && r.json.reference === 'EVN-000000', r);
r = await formulaire({ ...resa, tel: '', mode: 'consigner', reference: 'EVN-INCOMP' }, '10.0.0.4');
verifie('une demande incomplete : 422, rien de garde', r.code === 422, r);

// ── 2. Le formulaire en mode e-mail, sans Resend : gardee quand meme ──────
r = await formulaire({ ...humain, type: 'table', nom: 'Moussa D.', tel: '05 44 33 22 11',
  date: '2026-12-24', heure: '20:00', couverts: '4' }, '10.0.0.5');
const refTable = r.json.reference;
verifie('e-mail non configure : 503 comme avant (le client finit sur WhatsApp)', r.code === 503 && !!refTable, r);

let l = await demandes.lister();
const ids = l.demandes.map((x) => x.id);
verifie('trois demandes gardees, aucune du robot ni de l incomplete', l.ok && l.demandes.length === 3
  && ids.includes('EVN-ABC123') && ids.includes(refTable)
  && !ids.includes('EVN-ROBOT1') && !ids.includes('EVN-INCOMP'), ids);
const table = l.demandes.find((x) => x.id === refTable);
verifie('… la table, marquee « e-mail non parti »', table && table.canal === 'email-echec'
  && table.statut === 'nouvelle' && table.donnees.couverts === '4', table);
const awa = l.demandes.find((x) => x.id === 'EVN-ABC123');
verifie('… la chambre, marquee WhatsApp, avec ses champs', awa && awa.canal === 'whatsapp'
  && awa.donnees.chambre === 'Suite Anglaise' && awa.donnees.email === 'awa@exemple.ci', awa);
verifie('… et rien d autre que les champs du formulaire', awa && !('website' in awa.donnees)
  && !('duree' in awa.donnees) && !('mode' in awa.donnees), awa && awa.donnees);

// ── 3. Qui lit les demandes ─────────────────────────────────────────────
const secours = (await post('entrer', { mdp: 'essai' })).cookie;
r = await appel({ a: 'demandes' }, { cookie: secours });
verifie('l administrateur lit les demandes', r.code === 200 && r.json.demandes.length === 3, r.json);
verifie('… la plus recente d abord', r.json.demandes && r.json.demandes[0].id === refTable, r.json.demandes && r.json.demandes.map((x) => x.id));
r = await appel({ a: 'etat' }, { cookie: secours });
verifie('le tableau de bord sait combien attendent', r.json.demandes && r.json.demandes.nouvelles === 3
  && r.json.demandes.enRetard === 0, r.json.demandes);

/* Un compte nominatif complet : mot de passe, puis double authentification. */
async function compte(nom, courriel, role) {
  const c = await post('compte', { nom, courriel, role }, { cookie: secours });
  let k = (await post('entrer', { courriel, mdp: c.json.provisoire })).cookie;
  k = (await post('mot-de-passe', { ancien: c.json.provisoire, nouveau: 'Une phrase assez longue' }, { cookie: k })).cookie;
  const secret = (await post('2fa-preparer', {}, { cookie: k })).json.secret;
  const code = interne.codeTotp(secret, Math.floor(Date.now() / 30000));
  return (await post('2fa-activer', { code }, { cookie: k })).cookie;
}
const comm = await compte('Agence', 'agence@exemple.ci', 'communication');
const lect = await compte('Comptable', 'compta@exemple.ci', 'lecture');
const recep = await compte('Réception', 'reception@exemple.ci', 'reception');

r = await appel({ a: 'demandes' }, { cookie: comm });
verifie('la Communication ne lit pas les demandes (403)', r.code === 403 && !r.json.demandes, r.json);
r = await appel({ a: 'demandes' }, { cookie: lect });
verifie('la Lecture seule non plus (403)', r.code === 403 && !r.json.demandes, r.json);
r = await post('demande-maj', { id: 'EVN-ABC123', statut: 'perdue' }, { cookie: comm });
verifie('… ni ne les modifie (403)', r.code === 403, r.json);
r = await appel({ a: 'etat' }, { cookie: comm });
verifie('… et son tableau de bord n en dit rien', r.code === 200 && r.json.demandes === null, r.json.demandes);
r = await appel({ a: 'etat' }, { cookie: recep });
verifie('la Reception voit l onglet Demandes', r.json.moi && r.json.moi.vues.includes('demandes')
  && r.json.demandes && r.json.demandes.nouvelles === 3, r.json.moi);

// ── 4. Faire avancer une demande ────────────────────────────────────────
r = await post('demande-maj', { id: 'EVN-ABC123', statut: 'repondue', responsable: 'Réception',
  note: 'Rappelée à 15 h, elle confirme les dates.' }, { cookie: recep });
verifie('la Reception la passe en « repondue », avec une note', r.code === 200 && r.json.demande.statut === 'repondue'
  && r.json.demande.responsable === 'Réception' && !!r.json.demande.repondue, r.json);
const fil = (r.json.demande && r.json.demande.fil) || [];
verifie('… trois lignes au fil, signees', fil.length === 3 && fil.every((x) => x.n === 'Réception')
  && fil[0].x === 'Statut : Nouvelle → Répondue' && fil[2].note === true, fil);
const premiere = r.json.demande && r.json.demande.repondue;

r = await post('demande-maj', { id: 'EVN-ABC123', statut: 'gagnee', montant: '214 000' }, { cookie: secours });
verifie('gagnee, avec le montant (espaces acceptes)', r.code === 200 && r.json.demande.statut === 'gagnee'
  && r.json.demande.montant === 214000, r.json);
verifie('… la date de premiere reponse ne bouge plus', r.json.demande && r.json.demande.repondue === premiere, r.json.demande);
verifie('… le fil dit « Montant : 214 000 F »', r.json.demande
  && r.json.demande.fil.some((x) => x.x === 'Montant : 214 000 F'), r.json.demande && r.json.demande.fil);

r = await post('demande-maj', { id: 'EVN-ABC123', statut: 'gagnee', montant: '214000' }, { cookie: secours });
verifie('rien de change : rien n est ajoute au fil', r.code === 200 && r.json.demande.fil.length === 5, r.json.demande && r.json.demande.fil);
r = await post('demande-maj', { id: 'EVN-ABC123', statut: 'oubliee' }, { cookie: secours });
verifie('un statut inconnu est refuse (422)', r.code === 422, r.json);
r = await post('demande-maj', { id: 'EVN-ABC123', montant: 'beaucoup' }, { cookie: secours });
verifie('un montant illisible est refuse (422)', r.code === 422, r.json);
r = await post('demande-maj', { id: 'EVN-ZZZZZZ', statut: 'perdue' }, { cookie: secours });
verifie('une demande inconnue : 404', r.code === 404, r.json);
r = await appel({ a: 'etat' }, { cookie: secours });
verifie('le tableau de bord se met a jour', r.json.demandes && r.json.demandes.nouvelles === 2, r.json.demandes);

// ── 5. Ce qui s'efface de soi-meme ──────────────────────────────────────
const ilYa = (mois) => { const d = new Date(); d.setMonth(d.getMonth() - mois); return d; };
await demandes.enregistrer({ type: 'contact', donnees: { nom: 'Ancien', tel: '0102030405', message: 'x' },
  ref: 'EVN-VIEUX1', canal: 'email', page: '/contact', langue: 'fr' }, ilYa(25));
l = await demandes.lister();
verifie('une demande de plus de 24 mois peut etre lue avant le menage', l.demandes.some((x) => x.id === 'EVN-VIEUX1'));
const vieille = await demandes.resume(ilYa(-0.04));   // un jour plus tard
verifie('… et compte comme en retard (plus de 24 h)', vieille && vieille.enRetard >= 1, vieille);
await demandes.enregistrer({ type: 'contact', donnees: { nom: 'Nouveau', tel: '0102030406', message: 'y' },
  ref: 'EVN-NEUF01', canal: 'email', page: '/contact', langue: 'fr' });
l = await demandes.lister();
verifie('… elle s efface a l arrivee de la suivante', !l.demandes.some((x) => x.id === 'EVN-VIEUX1')
  && l.demandes.some((x) => x.id === 'EVN-NEUF01'), l.demandes.map((x) => x.id));

console.log(`\n${ok} verifications passees, ${ko} en echec`);
process.exit(ko ? 1 : 0);
