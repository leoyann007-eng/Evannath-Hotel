/* Les relances automatiques : ce que la tache du matin envoie.
 *
 * DEUX ENVOIS, DEUX DESTINATAIRES.
 *
 *   1. Au CLIENT, quand l'hotel lui a repondu ou envoye un devis et qu'il ne
 *      s'est pas encore decide : J1, J3, J7 (voir _demandes.js, etapeDue).
 *      J1 s'assure qu'il a tout ce qu'il lui faut, J3 demande si le projet
 *      tient toujours, J7 propose d'adapter la proposition — puis plus rien.
 *
 *   2. A la RECEPTION (MAIL_DEST), un seul message : les demandes qui
 *      attendent une reponse de l'hotel depuis plus de 24 h. Relancer le
 *      client a sa place n'aurait pas de sens : c'est l'hotel qui doit.
 *
 * CE QUE LES E-MAILS NE DISENT PAS. Ni prix, ni remise, ni disponibilite,
 * ni condition : rien que l'hotel n'a ecrit lui-meme dans sa reponse. Une
 * relance ne doit pas devenir un engagement ecrit que personne n'a valide.
 * Les textes sont a faire valider par la direction (README, « Les
 * relances »).
 *
 * SANS RESEND, RIEN NE PART et rien n'est marque : la relance sera tentee
 * au passage suivant, le jour ou l'envoi sera branche. Une relance n'est
 * notee qu'APRES un envoi reussi.
 */

const demandes = require('./_demandes.js');

const SITE = (process.env.SITE_URL || 'https://evannathhotel.vercel.app').replace(/\/+$/, '');
const WA_TEXTE = '+225 01 51 52 75 75';

const echappe = (s) => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/* Ce que la demande etait, dans la phrase « au sujet de … ». */
const OBJET = {
  fr: { reservation: 'votre demande de séjour', devis: 'votre projet de séminaire',
    evenement: 'votre projet d’événement', forfait: 'votre demande de forfait', table: 'votre demande de table',
    spa: 'votre demande au spa', contact: 'votre message' },
  en: { reservation: 'your stay request', devis: 'your seminar project', evenement: 'your event project',
    forfait: 'your package request', table: 'your table request', spa: 'your spa request', contact: 'your message' },
};

/** Les textes, par etape. `devis` : l'hotel a envoye un devis, sinon une reponse. */
const TEXTES = {
  fr: {
    j1: {
      objet: (ref) => 'Votre demande ' + ref + ' — avez-vous tout ce qu’il vous faut ?',
      corps: (o, devis) => [
        devis ? 'Nous vous avons envoyé un devis pour ' + o + '.' : 'Nous vous avons répondu au sujet de ' + o + '.',
        'Avez-vous toutes les informations nécessaires ? Si une question reste en suspens, nous y répondons volontiers.'],
    },
    j3: {
      objet: (ref) => 'Votre projet à l’Hôtel Evannath (' + ref + ')',
      corps: (o) => [
        'Nous revenons vers vous au sujet de ' + o + '. Votre projet tient-il toujours ?',
        'Si les dates, la formule ou le nombre de personnes ne vous conviennent plus, dites-le-nous : nous cherchons volontiers une autre solution.'],
    },
    j7: {
      objet: (ref) => 'Dernier message au sujet de votre demande ' + ref,
      corps: (o) => [
        'Sans nouvelles de votre part au sujet de ' + o + ', ce sera notre dernier message.',
        'Si votre projet a évolué — d’autres dates, une autre formule, un autre nombre de personnes —, nous pouvons vous faire une nouvelle proposition : il suffit de répondre à cet e-mail.'],
    },
    bonjour: (n) => 'Bonjour ' + n + ',',
    fin: 'Répondez simplement à cet e-mail, ou écrivez-nous sur WhatsApp au ' + WA_TEXTE + '.',
    stop: 'Vous ne souhaitez plus recevoir de message au sujet de cette demande ? Répondez « stop ».',
    ref: 'Référence',
  },
  en: {
    j1: {
      objet: (ref) => 'Your request ' + ref + ' — do you have everything you need?',
      corps: (o, devis) => [
        devis ? 'We sent you a quote for ' + o + '.' : 'We replied to you about ' + o + '.',
        'Do you have all the information you need? If any question remains, we will gladly answer it.'],
    },
    j3: {
      objet: (ref) => 'Your plans at Hôtel Evannath (' + ref + ')',
      corps: (o) => [
        'We are getting back to you about ' + o + '. Are your plans still on?',
        'If the dates, the package or the number of guests no longer suit you, let us know: we will gladly look for another option.'],
    },
    j7: {
      objet: (ref) => 'A last message about your request ' + ref,
      corps: (o) => [
        'As we have not heard from you about ' + o + ', this will be our last message.',
        'If your plans have changed — other dates, another package, a different number of guests — we can send you a new proposal: simply reply to this e-mail.'],
    },
    bonjour: (n) => 'Dear ' + n + ',',
    fin: 'Simply reply to this e-mail, or write to us on WhatsApp at ' + WA_TEXTE + '.',
    stop: 'Prefer not to hear from us about this request? Reply “stop”.',
    ref: 'Reference',
  },
};

/** Le message d'une relance : { a, objet, paragraphes, html }. */
function message(x, etape) {
  const lg = x.langue === 'en' ? 'en' : 'fr';
  const T = TEXTES[lg];
  const prenom = String((x.donnees && x.donnees.nom) || '').trim().split(/\s+/)[0] || (lg === 'en' ? 'guest' : 'Madame, Monsieur');
  const o = OBJET[lg][x.type] || OBJET[lg].contact;
  const paragraphes = [T.bonjour(prenom)].concat(T[etape].corps(o, x.statut === 'devis'), [T.fin]);
  const html = `<div style="font:400 15px/1.6 Georgia,serif;color:#1b1b1b;max-width:520px">
${paragraphes.map((p) => '<p>' + echappe(p) + '</p>').join('\n')}
<p style="color:#8a7d6c;font-size:13.5px">${T.ref} ${echappe(x.id)}<br>
Hôtel Evannath — Assinie PK 19, Côte d'Ivoire</p>
<p style="color:#8a7d6c;font-size:12px">${echappe(T.stop)}</p>
</div>`;
  return { a: x.donnees.email, objet: T[etape].objet(x.id), paragraphes, html };
}

/** Le message du matin a la reception. */
function resumeReception(liste, maintenant) {
  const n = liste.length;
  const TYPES = { reservation: 'Chambre', devis: 'Séminaire', evenement: 'Événement privé', forfait: 'Forfait',
    table: 'Table', spa: 'Spa', contact: 'Message' };
  const depuis = (iso) => {
    const h = Math.floor((maintenant - new Date(iso)) / 3600e3);
    return h < 48 ? h + ' h' : Math.floor(h / 24) + ' jours';
  };
  const lignes = liste.slice(0, 30).map((x) => `<tr>
<td style="padding:6px 14px 6px 0">${echappe((x.donnees && x.donnees.nom) || '')}</td>
<td style="padding:6px 14px 6px 0;color:#8a7d6c">${TYPES[x.type] || x.type}</td>
<td style="padding:6px 14px 6px 0;color:#8a7d6c">${echappe(x.id)}</td>
<td style="padding:6px 0"><strong>${depuis(x.cree)}</strong></td></tr>`).join('');
  return {
    objet: n + ' demande' + (n > 1 ? 's' : '') + ' de client' + (n > 1 ? 's' : '') + ' sans réponse depuis plus de 24 h',
    html: `<div style="font:15px/1.6 -apple-system,Segoe UI,Roboto,sans-serif;color:#1b1b1b">
<p>Bonjour,</p>
<p>${n > 1 ? 'Ces demandes attendent' : 'Cette demande attend'} une réponse de l’hôtel depuis plus de 24 heures :</p>
<table style="border-collapse:collapse;margin:12px 0">${lignes}</table>
${n > 30 ? '<p>… et ' + (n - 30) + ' autres.</p>' : ''}
<p><a href="${SITE}/admin/" style="color:#846631">Ouvrir l’onglet Demandes</a> pour y répondre, puis changer leur statut.</p>
<p style="color:#8a7d6c;font-size:12.5px">Message envoyé chaque matin par le site tant que des demandes restent sans réponse.</p>
</div>`,
  };
}

/** L'envoi par Resend. Rend { ok, raison? }. */
async function resend({ a, objet, html, replyTo }) {
  const cle = process.env.RESEND_API_KEY, exp = process.env.MAIL_EXP;
  if (!cle || !exp) return { ok: false, raison: 'non-configure' };
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + cle, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: 'Hôtel Evannath <' + exp + '>', to: Array.isArray(a) ? a : [a],
        reply_to: replyTo || undefined, subject: objet, html }),
      signal: AbortSignal.timeout(10000),
    });
    return r.ok ? { ok: true } : { ok: false, raison: 'refuse' };
  } catch (e) { return { ok: false, raison: 'echec' }; }
}

/** L'adresse de la reception : la premiere de MAIL_DEST. */
const reception = () => String(process.env.MAIL_DEST || '').split(',').map((s) => s.trim()).filter(Boolean);

/**
 * Le passage du matin.
 * `envoyer` : pour les tests, une fonction a la place de Resend.
 * Rend un bilan : { relances: [{id, etape, ok}], reception: {n, ok} }.
 */
async function executer({ maintenant = new Date(), envoyer = resend } = {}) {
  const bilan = { relances: [], reception: null };
  const dues = await demandes.aRelancer(maintenant);
  if (!dues.ok) return { ok: false, message: dues.message };

  const repondreA = reception()[0];
  for (const { demande, etape } of dues.liste.slice(0, 50)) {
    const m = message(demande, etape);
    const r = await envoyer({ a: m.a, objet: m.objet, html: m.html, replyTo: repondreA });
    const ok = !!(r && r.ok);
    if (ok) await demandes.marquerRelance(demande.id, etape, maintenant);
    bilan.relances.push({ id: demande.id, etape, ok, raison: ok ? undefined : r && r.raison });
  }

  const attente = await demandes.sansReponse(maintenant);
  if (attente.length && reception().length) {
    const m = resumeReception(attente, maintenant);
    const r = await envoyer({ a: reception(), objet: m.objet, html: m.html });
    bilan.reception = { n: attente.length, ok: !!(r && r.ok) };
  } else {
    bilan.reception = { n: attente.length, ok: null };
  }
  return { ok: true, ...bilan };
}

/** Ce que l'administration affiche : les relances sont-elles branchees ? */
function etat() {
  const manque = [];
  if (!process.env.RESEND_API_KEY || !process.env.MAIL_EXP) manque.push('envoi');
  if (!process.env.CRON_SECRET) manque.push('tache');
  if (!demandes.conservees()) manque.push('base');
  return { actives: !manque.length, manque };
}

module.exports = { executer, message, resumeReception, etat, TEXTES };
