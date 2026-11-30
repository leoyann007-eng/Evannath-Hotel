/* Les demandes venues du site : ce que les formulaires ont recu, et ce que
 * l'hotel en a fait.
 *
 * LE DEFAUT D'AVANT. Une demande (chambre, devis, table, spa, evenement...)
 * partait sur WhatsApp ou par e-mail, et c'etait tout : rien n'etait garde.
 * Personne ne pouvait savoir qu'une personne avait demande un devis il y a
 * deux jours et n'avait pas eu de reponse, ni combien de demandes le site
 * avait apportees ce mois-ci.
 *
 * CE QUE CE MODULE GARDE. Chaque demande, des son arrivee, avec un statut
 * que la reception fait avancer :
 *
 *   nouvelle  ->  repondue  ->  devis  ->  gagnee | perdue
 *
 * plus la personne qui s'en occupe, un montant quand elle est gagnee, et un
 * fil de notes date et signe (qui a fait quoi, et quand).
 *
 * OU. Un document a part (« demandes »), jamais dans « donnees » : celui-ci
 * est relu par chaque visiteur du site (a=public), et n'a pas a porter les
 * noms et telephones des clients.
 *
 * SEULEMENT DANS LA BASE. Les demandes portent des donnees personnelles. Le
 * magasin Vercel Blob est PUBLIC (adresses indevinables, mais publiques) :
 * on ne les y ecrit jamais. Sans base Postgres, elles vivent en memoire —
 * assez pour les tests et le poste local, et l'administration dit en clair
 * qu'elles ne sont pas conservees.
 *
 * COMBIEN DE TEMPS. Vingt-quatre mois, puis elles s'effacent d'elles-memes
 * (loi ivoirienne 2013-450 : pas de conservation au-dela de ce que le
 * traitement exige). Et 5 000 au plus, les plus anciennes partant d'abord.
 *
 * Le prefixe « _ » : Vercel n'en fait pas une fonction publique.
 */

const magasin = require('./_magasin.js');

const STATUTS = ['nouvelle', 'repondue', 'devis', 'gagnee', 'perdue'];
const LIBELLES = {
  nouvelle: 'Nouvelle', repondue: 'Répondue', devis: 'Devis envoyé',
  gagnee: 'Gagnée', perdue: 'Perdue',
};
const TYPES = ['reservation', 'devis', 'contact', 'table', 'forfait', 'evenement', 'spa'];
const CANAUX = ['whatsapp', 'email', 'email-echec'];

const DUREE_MOIS = 24;
const MAXIMUM = 5000;
const FIL_MAX = 60;
const REF = /^EVN-[0-9A-Z]{6}(-[0-9A-Z]{2})?$/;

const propre = (v, max) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max);

/* Le document. Pas de jeton Blob, volontairement : voir plus haut. */
let DOC = null;
function doc() {
  if (!DOC) {
    DOC = magasin.document({ cle: 'demandes', prefixeBlob: 'evannath/demandes', garde: 3,
      vide: () => ({ demandes: [] }), jeton: '', nom: 'du fichier des demandes' });
  }
  return DOC;
}
/** Pour les tests : repartir d'un document neuf. */
function _reinitialiser() { DOC = null; }

/** Les demandes sont-elles conservees d'un deploiement a l'autre ? */
const conservees = () => doc().mode === 'postgres';

/* Ce qui sort de la conservation : trop vieux, puis trop nombreux. */
function elaguer(d, maintenant) {
  const limite = new Date(maintenant);
  limite.setMonth(limite.getMonth() - DUREE_MOIS);
  const borne = limite.toISOString();
  d.demandes = (d.demandes || []).filter((x) => String(x.cree) >= borne);
  if (d.demandes.length > MAXIMUM) {
    d.demandes.sort((a, b) => String(a.cree).localeCompare(String(b.cree)));
    d.demandes = d.demandes.slice(d.demandes.length - MAXIMUM);
  }
}

/**
 * Garder une demande qui arrive du site.
 *
 * `ref` est la reference que le client a sous les yeux (et dans son
 * WhatsApp). Une meme demande peut arriver deux fois — un double clic, un
 * reseau qui renvoie : la seconde est ignoree. Deux clients differents qui
 * tirent la meme reference a la meme milliseconde gardent chacun la sienne,
 * la seconde suffixee.
 *
 * Rend { ok, id, doublon? } ou { ok:false, message }.
 */
async function enregistrer({ type, donnees, ref, canal, page, langue }, maintenant = new Date()) {
  if (!TYPES.includes(type)) return { ok: false, message: 'Type inconnu.' };
  if (!REF.test(String(ref || ''))) return { ok: false, message: 'Référence illisible.' };
  const quand = maintenant.toISOString();
  const r = await doc().modifier((d) => {
    d.demandes = d.demandes || [];
    elaguer(d, maintenant);
    let id = ref;
    const deja = d.demandes.find((x) => x.id === id);
    if (deja) {
      const meme = deja.type === type && (deja.donnees || {}).nom === donnees.nom
        && (deja.donnees || {}).tel === donnees.tel;
      if (meme) return { annuler: { id, doublon: true } };
      id = ref + '-' + Math.random().toString(36).slice(2, 4).toUpperCase().padEnd(2, '0');
    }
    d.demandes.push({
      id, type, cree: quand, maj: quand,
      canal: CANAUX.includes(canal) ? canal : 'email',
      statut: 'nouvelle', responsable: '', montant: null, repondue: null,
      page: propre(page, 120), langue: langue === 'en' ? 'en' : 'fr',
      donnees, fil: [],
    });
    return { id };
  });
  if (!r.ok) return { ok: false, message: r.panne || r.message };
  return { ok: true, ...(r.valeur || {}) };
}

/** Toutes les demandes, la plus recente d'abord. */
async function lister() {
  const l = await doc().lire();
  if (!l.ok) return { ok: false, message: l.panne || 'Les demandes sont illisibles pour l’instant.' };
  const demandes = (l.d.demandes || []).slice()
    .sort((a, b) => String(b.cree).localeCompare(String(a.cree)));
  return { ok: true, demandes };
}

/** Ce que le tableau de bord en dit : combien attendent, et depuis plus de 24 h. */
async function resume(maintenant = new Date()) {
  const l = await lister();
  if (!l.ok) return null;
  const hier = new Date(maintenant.getTime() - 24 * 3600_000).toISOString();
  const nouvelles = l.demandes.filter((x) => x.statut === 'nouvelle');
  return { nouvelles: nouvelles.length, enRetard: nouvelles.filter((x) => x.cree < hier).length };
}

/**
 * Faire avancer une demande : statut, responsable, montant, note.
 * `qui` : { nom } de la personne connectee. Chaque changement laisse une
 * ligne dans le fil de la demande.
 */
async function modifier(id, changements, qui, maintenant = new Date()) {
  const c = changements || {};
  const auteur = propre(qui && qui.nom, 80) || 'Administration';
  if (c.statut !== undefined && !STATUTS.includes(c.statut)) {
    return { ok: false, code: 422, message: 'Statut inconnu.' };
  }
  let montant;
  if (c.montant !== undefined && c.montant !== null && c.montant !== '') {
    montant = Math.round(Number(String(c.montant).replace(/[\s  ]/g, '')));
    if (!Number.isFinite(montant) || montant < 0 || montant > 1e9) {
      return { ok: false, code: 422, message: 'Le montant doit être un nombre de francs.' };
    }
  }
  const note = propre(c.note, 1000);
  const quand = maintenant.toISOString();

  const r = await doc().modifier((d) => {
    const x = (d.demandes || []).find((y) => y.id === id);
    if (!x) return { annuler: { introuvable: true } };
    const fil = [];
    if (c.statut !== undefined && c.statut !== x.statut) {
      fil.push('Statut : ' + LIBELLES[x.statut] + ' → ' + LIBELLES[c.statut]);
      x.statut = c.statut;
      // Le premier pas hors de « nouvelle » : c'est le delai de reponse.
      if (!x.repondue && c.statut !== 'nouvelle') x.repondue = quand;
    }
    if (c.responsable !== undefined) {
      const resp = propre(c.responsable, 80);
      if (resp !== x.responsable) {
        fil.push(resp ? 'Suivie par ' + resp : 'Plus personne n’en est chargé');
        x.responsable = resp;
      }
    }
    if (montant !== undefined || c.montant === '' || c.montant === null) {
      const m = montant === undefined ? null : montant;
      if (m !== x.montant) {
        fil.push(m === null ? 'Montant retiré'
          : 'Montant : ' + m.toLocaleString('fr-FR').replace(/[  ]/g, ' ') + ' F');
        x.montant = m;
      }
    }
    if (note) fil.push(note);
    if (!fil.length) return { annuler: { inchange: true, demande: x } };
    x.fil = (x.fil || []).concat(fil.map((t, i) => ({ t: quand, n: auteur, x: t,
      note: !!note && i === fil.length - 1 }))).slice(-FIL_MAX);
    x.maj = quand;
    return { demande: x };
  });
  if (!r.ok) return { ok: false, code: 503, message: r.panne || r.message };
  const v = r.valeur || {};
  if (v.introuvable) return { ok: false, code: 404, message: 'Cette demande n’existe plus.' };
  return { ok: true, demande: v.demande };
}

module.exports = { enregistrer, lister, resume, modifier, conservees, STATUTS, LIBELLES, TYPES,
  _reinitialiser };
