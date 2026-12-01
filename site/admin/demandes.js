/* ──────────────────────────────────────────────────────────────────────
   Module « Demandes » — ce que les clients ont demandé sur le site, et ce
   que l'hotel en a fait.

   Chaque formulaire du site (chambre, séminaire, événement, forfait, table,
   spa, contact) laisse ici une ligne, avec la même référence que celle que
   le client a dans son WhatsApp ou son e-mail. La réception la fait
   avancer : nouvelle → répondue → devis envoyé → gagnée ou perdue, avec
   la personne qui s'en occupe, un montant quand elle est gagnée, et des
   notes datées et signées.

   Ce qui protège, c'est le serveur (api/_demandes.js, droit « demandes ») :
   seuls l'Administrateur et la Réception lisent ces lignes, qui portent les
   noms et téléphones des clients.
   ────────────────────────────────────────────────────────────────────── */

const DM = {
  liste: null,          // null : pas encore chargée
  conservees: true,
  erreur: '',
  enCours: false,
  onglet: 'traiter',    // traiter | nouvelle | cours | gagnee | perdue | toutes
  type: '',
  cherche: '',
  ouverte: null,        // l'id de la demande dépliée
  envoi: false,
  vue: 'liste',         // liste | bilan
  relances: null,       // { actives, manque: ['envoi', 'tache', 'base'] }
  apercu: null,         // { id, etape, objet, a, paragraphes } : l'e-mail de relance affiché
  mois: null,           // le mois du bilan : 'AAAA-MM' (null : le mois en cours)
};

const DM_STATUTS = {
  nouvelle: { nom: 'Nouvelle', cl: 'attend' },
  repondue: { nom: 'Répondue', cl: 'bleu' },
  devis: { nom: 'Devis envoyé', cl: 'bleu' },
  gagnee: { nom: 'Gagnée', cl: 'vif' },
  perdue: { nom: 'Perdue', cl: 'dort' },
};
const DM_TYPES = {
  reservation: 'Chambre', devis: 'Séminaire', evenement: 'Événement privé', forfait: 'Forfait',
  table: 'Table', spa: 'Spa', contact: 'Message',
};
const DM_CANAUX = {
  whatsapp: 'arrivée par WhatsApp',
  email: 'arrivée par e-mail',
  'email-echec': 'e-mail non parti : le client a été orienté vers WhatsApp',
};
const DM_CHAMPS = {
  societe: 'Société', nom: 'Nom', email: 'E-mail', tel: 'Téléphone',
  chambre: 'Chambre', arrivee: 'Arrivée', depart: 'Départ', nuits: 'Nuits',
  personnes: 'Personnes', total: 'Total estimé', acompte: 'Acompte (30 %)',
  paiement: 'Paiement souhaité', evenement: 'Type d’événement', formule: 'Formule',
  configuration: 'Configuration de salle', participants: 'Participants',
  chambres: 'Chambres souhaitées', date: 'Date', heure: 'Heure', couverts: 'Couverts',
  soin: 'Soin', forfait: 'Forfait', quantite: 'Quantité', invites: 'Invités',
  espace: 'Espace souhaité', budget: 'Budget indicatif', sujet: 'Sujet', message: 'Message',
};
const DM_ONGLETS = [
  ['traiter', 'À traiter'], ['nouvelle', 'Nouvelles'], ['cours', 'En cours'],
  ['gagnee', 'Gagnées'], ['perdue', 'Perdues'], ['toutes', 'Toutes'],
];
const DM_JOUR = 24 * 3600 * 1000;

/** Sans réponse depuis plus de 24 heures. */
const dmEnRetard = (x) => x.statut === 'nouvelle' && Date.now() - new Date(x.cree).getTime() > DM_JOUR;

function dmDans(x, onglet) {
  if (onglet === 'traiter') return ['nouvelle', 'repondue', 'devis'].includes(x.statut);
  if (onglet === 'cours') return ['repondue', 'devis'].includes(x.statut);
  if (onglet === 'toutes') return true;
  return x.statut === onglet;
}

/** « il y a 3 h », « hier à 14:05 », ou la date. */
function dmQuand(iso) {
  const t = new Date(iso), ecart = Date.now() - t.getTime();
  const h = t.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  if (ecart < 60e3) return 'à l’instant';
  if (ecart < 3600e3) return 'il y a ' + Math.floor(ecart / 60e3) + ' min';
  const auj = new Date(); auj.setHours(0, 0, 0, 0);
  if (t >= auj) return 'il y a ' + Math.floor(ecart / 3600e3) + ' h';
  if (t >= new Date(auj.getTime() - DM_JOUR)) return 'hier à ' + h;
  return t.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short',
    year: t.getFullYear() === auj.getFullYear() ? undefined : 'numeric' }) + ' à ' + h;
}

/** Une date de formulaire (2026-12-19) se lit « 19 déc. 2026 ». */
function dmValeur(v) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  return new Date(v + 'T12:00:00Z').toLocaleDateString('fr-FR',
    { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

/** Ce qu'on lit d'un coup d'œil sous le nom. */
function dmResume(x) {
  const d = x.donnees || {};
  const morceaux = {
    reservation: [d.chambre, d.arrivee && d.depart ? dmValeur(d.arrivee) + ' → ' + dmValeur(d.depart) : '',
      d.personnes && d.personnes + ' pers.'],
    devis: [d.societe, d.formule, d.participants && d.participants + ' participants', d.date && dmValeur(d.date)],
    evenement: [d.evenement, d.date && dmValeur(d.date), d.invites && d.invites + ' invités'],
    forfait: [d.forfait, d.date && dmValeur(d.date), d.quantite && '× ' + d.quantite],
    table: [d.date && dmValeur(d.date), d.heure, d.couverts && d.couverts + ' couverts'],
    spa: [d.soin, d.date && dmValeur(d.date), d.heure],
    contact: [d.sujet || String(d.message || '').slice(0, 80)],
  }[x.type] || [];
  return morceaux.filter(Boolean).join(' · ');
}

/** Le numéro, prêt pour wa.me : les numéros ivoiriens à dix chiffres prennent +225. */
function dmWhatsApp(tel) {
  let n = String(tel || '').trim();
  const plus = n.startsWith('+') || n.startsWith('00');
  n = n.replace(/\D/g, '').replace(/^00/, '');
  if (!plus && n.length === 10) n = '225' + n;
  return n.length >= 8 ? n : '';
}

function dmChiffres(L) {
  const mois = new Date(); mois.setDate(1); mois.setHours(0, 0, 0, 0);
  const ceMois = L.filter((x) => new Date(x.cree) >= mois);
  const gagnees = ceMois.filter((x) => x.statut === 'gagnee');
  const montant = gagnees.reduce((s, x) => s + (Number(x.montant) || 0), 0);
  const nouvelles = L.filter((x) => x.statut === 'nouvelle');
  const retard = nouvelles.filter(dmEnRetard).length;
  const chiffre = (n, l, sous, icone, cl, onglet) => `<button type="button" class="chiffre ${cl}" data-dm-onglet="${onglet}">
    <span class="h">${l}<i>${ic(icone)}</i></span><b>${n}</b><small>${sous}</small></button>`;
  return `<div class="chiffres">
    ${chiffre(nouvelles.length, 'Nouvelles', retard ? retard + ' sans réponse depuis plus de 24 h' : 'Toutes ont moins de 24 h',
      'cloche', retard ? 'urgent' : '', 'nouvelle')}
    ${chiffre(L.filter((x) => dmDans(x, 'cours')).length, 'En cours', 'Répondues ou devis envoyé', 'horloge', 'bleu', 'cours')}
    ${chiffre(ceMois.length, 'Ce mois-ci', 'Demandes reçues depuis le 1er', 'mail', '', 'toutes')}
    ${chiffre(gagnees.length, 'Gagnées ce mois-ci', montant ? montant.toLocaleString('fr-FR') + ' F' : 'Aucun montant saisi',
      'check', 'vert', 'gagnee')}
  </div>`;
}

/* Les relances automatiques du client (api/_relances.js) : où elles en sont. */
const DM_ETAPES = { j1: 'J1', j3: 'J3', j7: 'J7' };
const dmJour = (iso) => new Date(iso).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
function dmRelances(x) {
  const d = x.donnees || {};
  let txt;
  if (!d.email) txt = 'Pas d’adresse e-mail : pas de relance automatique.';
  else if (x.statut === 'nouvelle') txt = 'Les relances au client commencent quand vous passez la demande en « Répondue » ou « Devis envoyé ».';
  else if (x.statut === 'gagnee' || x.statut === 'perdue') txt = 'Demande tranchée : plus de relance.';
  else if (x.relancer === false) txt = 'Relances arrêtées pour ce client.';
  else if (x.prochaine) {
    const auj = new Date(x.prochaine.le) <= new Date();
    txt = 'Prochaine relance : <b>' + DM_ETAPES[x.prochaine.etape] + '</b> ' + (auj ? 'au prochain passage du matin' : 'le ' + dmJour(x.prochaine.le))
      + (DM.relances && !DM.relances.actives ? ' <em>(si l’envoi est branché d’ici là)</em>' : '') + '.';
  } else txt = 'Les trois relances sont parties.';
  const base = x.statutDepuis || x.repondue || x.cree;
  const parties = x.relances && x.relances.base === base
    ? Object.keys(DM_ETAPES).filter((e) => x.relances[e]).map((e) => DM_ETAPES[e] + ' le ' + dmJour(x.relances[e])) : [];
  const ap = DM.apercu && DM.apercu.id === x.id ? DM.apercu : null;
  const peutVoir = d.email && !['gagnee', 'perdue'].includes(x.statut);
  return `<div class="dm-relances"><div class="dm-rel-tete">${ic('horloge')}<div>
      <p>${txt}${parties.length ? '<br><small>Déjà envoyées : ' + ech(parties.join(', ')) + '</small>' : ''}</p>
      ${peutVoir ? `<p class="dm-rel-voir">Voir l’e-mail : ${Object.entries(DM_ETAPES).map(([e, l]) =>
        `<button type="button" data-dm-apercu="${e}" data-dm-id="${ech(x.id)}" class="${ap && ap.etape === e ? 'on' : ''}">${l}</button>`).join('')}</p>` : ''}
    </div></div>
    ${ap ? `<div class="dm-apercu"><p class="dm-ap-objet"><span>À</span> ${ech(ap.a)}<br><span>Objet</span> <b>${ech(ap.objet)}</b></p>
      ${ap.paragraphes.map((p) => '<p>' + ech(p) + '</p>').join('')}</div>` : ''}
  </div>`;
}

function dmFiche(x) {
  const d = x.donnees || {};
  const lignes = Object.keys(DM_CHAMPS).filter((k) => d[k])
    .map((k) => `<div><dt>${DM_CHAMPS[k]}</dt><dd>${ech(dmValeur(d[k])).replace(/\n/g, '<br>')}</dd></div>`).join('');
  const wa = dmWhatsApp(d.tel);
  const prenom = String(d.nom || '').split(/\s+/)[0];
  const message = 'Bonjour ' + prenom + ', ici l’Hôtel Evannath, au sujet de votre demande ' + x.id + '.';
  const moi = (ETAT.moi && !ETAT.moi.secours && ETAT.moi.nom) || '';
  const st = Object.entries(DM_STATUTS).map(([k, s]) =>
    `<option value="${k}"${k === x.statut ? ' selected' : ''}>${s.nom}</option>`).join('');
  const fil = (x.fil || []).slice().reverse().map((l) => `<li class="${l.note ? 'note' : ''}">
      <span class="pt"></span><div><b>${ech(l.n)}</b> ${l.note ? '' : '— '}${ech(l.x)}
      <small>${ech(new Date(l.t).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))}</small></div></li>`).join('');

  return `<div class="dm-fiche">
    <div class="dm-contact">
      ${wa ? `<a class="btn plein mince" href="https://wa.me/${wa}?text=${encodeURIComponent(message)}" target="_blank" rel="noopener">${ic('envoi')} Répondre sur WhatsApp</a>` : ''}
      ${d.tel ? `<a class="btn mince" href="tel:${ech(String(d.tel).replace(/[^\d+]/g, ''))}">${ic('tel')} Appeler</a>` : ''}
      ${d.email ? `<a class="btn mince" href="mailto:${ech(d.email)}?subject=${encodeURIComponent('Votre demande ' + x.id + ' — Hôtel Evannath')}">${ic('mail')} Écrire un e-mail</a>` : ''}
    </div>
    <dl class="dm-details">${lignes}</dl>
    <p class="dm-origine">Référence <b>${ech(x.id)}</b> · ${ech(DM_CANAUX[x.canal] || '')}
      · ${ech(new Date(x.cree).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' }))}
      ${x.langue === 'en' ? ' · <b>client anglophone</b>' : ''}</p>
    ${dmRelances(x)}
    <form class="dm-suivi" data-dm-form="${ech(x.id)}">
      <div class="dm-trio">
        <div class="champ"><label for="dm-st">Où en est-on ?</label>
          <select id="dm-st" name="statut">${st}</select></div>
        <div class="champ"><label for="dm-resp">Qui s’en occupe</label>
          <div class="dm-resp"><input id="dm-resp" name="responsable" value="${ech(x.responsable || '')}" placeholder="Personne pour l’instant" maxlength="80">
          ${moi && x.responsable !== moi ? `<button type="button" class="btn mince" data-dm-moi="${ech(moi)}">Moi</button>` : ''}</div></div>
        <div class="champ dm-montant" ${x.statut === 'gagnee' ? '' : 'hidden'}><label for="dm-mt">Montant (F CFA)</label>
          <input id="dm-mt" name="montant" inputmode="numeric" value="${x.montant == null ? '' : x.montant}" placeholder="ex. 220000"></div>
      </div>
      ${d.email ? `<label class="dm-case"><input type="checkbox" name="relancer" ${x.relancer === false ? '' : 'checked'}>
        Relancer ce client automatiquement par e-mail (J1, J3, J7)</label>` : ''}
      <div class="champ"><label for="dm-note">Ajouter une note</label>
        <textarea id="dm-note" name="note" maxlength="1000" placeholder="Rappelée à 15 h, attend le devis du traiteur…"></textarea></div>
      <div class="dm-actions"><button class="btn plein"${DM.envoi ? ' disabled' : ''}>${ic('check')} Enregistrer</button>
        <p class="msg mal" role="alert" id="dm-msg"></p></div>
    </form>
    ${fil ? `<h3 class="dm-fil-t">Historique</h3><ul class="tb-fil dm-fil">${fil}</ul>` : ''}
  </div>`;
}

/* ── Le bilan du mois ──────────────────────────────────────────────────
   Ce que le site a apporté : par type de demande, combien sont arrivées,
   combien ont eu une réponse, combien sont gagnées, pour quel montant, et
   en combien de temps on a répondu. Une demande compte dans le mois où
   elle est ARRIVÉE, même si elle est gagnée plus tard : le bilan d'un mois
   peut donc encore bouger tant que ses demandes sont en cours. */
const DM_MOIS = (iso) => String(iso || '').slice(0, 7);
function dmMoisCourant() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
}
function dmDecaler(mois, n) {
  const [a, m] = mois.split('-').map(Number);
  const d = new Date(a, m - 1 + n, 1);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
}
const dmNomMois = (mois) => new Date(mois + '-15T12:00:00').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
const dmF = (n) => Math.round(n).toLocaleString('fr-FR') + ' F';

/** Les chiffres d'un lot de demandes. */
function dmCompter(L) {
  const recues = L.length;
  const repondues = L.filter((x) => x.statut !== 'nouvelle').length;
  const gagnees = L.filter((x) => x.statut === 'gagnee');
  const perdues = L.filter((x) => x.statut === 'perdue').length;
  const ca = gagnees.reduce((s, x) => s + (Number(x.montant) || 0), 0);
  const delais = L.filter((x) => x.repondue).map((x) => new Date(x.repondue) - new Date(x.cree)).filter((t) => t >= 0);
  const delai = delais.length ? delais.reduce((s, t) => s + t, 0) / delais.length : null;
  const tranchees = gagnees.length + perdues;
  return { recues, repondues, gagnees: gagnees.length, perdues, ca, delai,
    sansMontant: gagnees.filter((x) => x.montant == null).length,
    taux: tranchees ? Math.round(100 * gagnees.length / tranchees) : null };
}
function dmDuree(ms) {
  if (ms === null) return '—';
  const h = ms / 3600e3;
  if (h < 1) return Math.max(1, Math.round(ms / 60e3)) + ' min';
  if (h < 48) return Math.round(h) + ' h';
  return Math.round(h / 24) + ' j';
}

function vueBilan(L) {
  const mois = DM.mois || dmMoisCourant();
  const duMois = L.filter((x) => DM_MOIS(x.cree) === mois);
  const t = dmCompter(duMois);
  const avant = dmCompter(L.filter((x) => DM_MOIS(x.cree) === dmDecaler(mois, -1)));
  const ecart = (n, p) => (p ? (n >= p ? '+' : '') + (n - p) + ' par rapport au mois précédent' : 'Pas de comparaison possible');
  const chiffre = (n, l, sous, icone, cl) => `<div class="chiffre ${cl || ''}">
    <span class="h">${l}<i>${ic(icone)}</i></span><b>${n}</b><small>${sous}</small></div>`;

  const lignes = Object.entries(DM_TYPES).map(([k, nom]) => {
    const c = dmCompter(duMois.filter((x) => x.type === k));
    if (!c.recues) return '';
    return `<tr><th scope="row">${nom}</th><td>${c.recues}</td><td>${c.repondues}</td><td>${c.gagnees}</td>
      <td>${c.perdues}</td><td>${c.ca ? dmF(c.ca) : '—'}</td><td>${dmDuree(c.delai)}</td></tr>`;
  }).join('');

  /* Les six derniers mois, pour voir la tendance d'un coup d'œil. */
  const six = [];
  for (let i = 5; i >= 0; i--) {
    const m = dmDecaler(mois, -i);
    six.push([m, dmCompter(L.filter((x) => DM_MOIS(x.cree) === m))]);
  }
  const max = Math.max(1, ...six.map(([, c]) => c.recues));
  const tendance = six.map(([m, c]) => `<div class="dm-barre${m === mois ? ' ici' : ''}">
      <span class="dm-n">${c.recues}</span>
      <span class="dm-col"><i style="height:${Math.round(100 * c.recues / max)}%"></i>
        <i class="g" style="height:${Math.round(100 * c.gagnees / max)}%"></i></span>
      <span class="dm-m">${new Date(m + '-15T12:00:00').toLocaleDateString('fr-FR', { month: 'short' })}</span></div>`).join('');

  return `<div class="dm-bilan-tete">
      <button type="button" class="btn-ic" data-dm-mois="-1" aria-label="Mois précédent" title="Mois précédent">${ic('chev', 'dm-gauche')}</button>
      <h2>${dmNomMois(mois)}</h2>
      <button type="button" class="btn-ic" data-dm-mois="1" aria-label="Mois suivant" title="Mois suivant"
        ${mois >= dmMoisCourant() ? 'disabled' : ''}>${ic('chev')}</button>
    </div>
    <div class="chiffres">
      ${chiffre(t.recues, 'Demandes reçues', ecart(t.recues, avant.recues), 'mail')}
      ${chiffre(t.gagnees, 'Gagnées', t.taux === null ? 'Aucune encore tranchée' : t.taux + ' % de celles qui sont tranchées', 'check', 'vert')}
      ${chiffre(t.ca ? dmF(t.ca) : '0 F', 'Chiffre d’affaires', t.sansMontant ? t.sansMontant + ' gagnée' + (t.sansMontant > 1 ? 's' : '') + ' sans montant saisi' : 'Montants saisis à la main', 'tag', '')}
      ${chiffre(dmDuree(t.delai), 'Délai de réponse', 'En moyenne, jusqu’au premier suivi', 'horloge', t.delai !== null && t.delai > 24 * 3600e3 ? 'urgent' : 'bleu')}
    </div>
    <div class="carte dm-carte">
      <div class="tb-tete"><h2>Par type de demande</h2></div>
      ${t.recues ? `<div class="dm-table-zone"><table class="dm-table">
        <thead><tr><th scope="col">Type</th><th scope="col">Reçues</th><th scope="col">Répondues</th><th scope="col">Gagnées</th>
          <th scope="col">Perdues</th><th scope="col">Montant gagné</th><th scope="col">Délai moyen</th></tr></thead>
        <tbody>${lignes}</tbody>
        <tfoot><tr><th scope="row">Total</th><td>${t.recues}</td><td>${t.repondues}</td><td>${t.gagnees}</td><td>${t.perdues}</td>
          <td>${t.ca ? dmF(t.ca) : '—'}</td><td>${dmDuree(t.delai)}</td></tr></tfoot>
      </table></div>` : '<p class="tb-vide">Aucune demande arrivée ce mois-là.</p>'}
    </div>
    <div class="carte dm-carte">
      <div class="tb-tete"><h2>Les six derniers mois</h2>
        <span class="dm-legende"><i></i>reçues <i class="g"></i>gagnées</span></div>
      <div class="dm-tendance">${tendance}</div>
    </div>
    <p class="aide">Une demande compte dans le mois où elle est arrivée, même si elle est gagnée plus tard.
      Le montant est celui saisi par la réception quand elle passe une demande en « Gagnée ».</p>`;
}

function vueDemandes() {
  const tete = `<div class="entete"><div>
      <h1 class="t">Demandes</h1>
      <p class="sous">Tout ce que les clients ont demandé sur le site, et où vous en êtes.</p></div>
      <div class="tb-actions">
        <div class="dm-bascule" role="tablist" aria-label="Affichage">
          <button type="button" role="tab" aria-selected="${DM.vue === 'liste'}" class="${DM.vue === 'liste' ? 'on' : ''}" data-dm-vue="liste">Liste</button>
          <button type="button" role="tab" aria-selected="${DM.vue === 'bilan'}" class="${DM.vue === 'bilan' ? 'on' : ''}" data-dm-vue="bilan">Bilan mensuel</button>
        </div>
        ${DM.vue === 'liste' && DM.liste && DM.liste.length ? `<button class="btn mince" data-dm-export
          title="La liste affichée, avec ses filtres, dans un fichier Excel">${ic('envoi')} Exporter (Excel)</button>` : ''}
        <button class="btn mince" data-dm-rafraichir>Actualiser</button></div></div>`;
  if (DM.liste === null) return tete + '<p class="aide">Chargement…</p>';
  const L = DM.liste;
  const avert = DM.erreur ? `<div class="alerte"><i>${ic('alerte')}</i><div><b>Demandes indisponibles</b>
      <span>${ech(DM.erreur)}</span></div></div>`
    : !DM.conservees ? `<div class="alerte or"><i>${ic('info')}</i><div><b>Les demandes ne sont pas conservées ici</b>
      <span>Sans base de données, elles ne vivent que le temps du serveur et disparaissent au prochain déploiement.
      Elles continuent d’arriver sur WhatsApp ou par e-mail.</span></div></div>` : '';

  const vues = dmFiltrees(L);
  const compte = (o) => L.filter((x) => dmDans(x, o)).length;
  const onglets = DM_ONGLETS.map(([k, l]) => `<button type="button" role="tab" aria-selected="${k === DM.onglet}"
      class="${k === DM.onglet ? 'on' : ''}" data-dm-onglet="${k}">${l}<span>${compte(k)}</span></button>`).join('');
  const types = Object.entries(DM_TYPES).filter(([k]) => L.some((x) => x.type === k))
    .map(([k, l]) => `<option value="${k}"${k === DM.type ? ' selected' : ''}>${l}</option>`).join('');

  const lignes = vues.slice(0, 300).map((x) => {
    const d = x.donnees || {}, s = DM_STATUTS[x.statut] || DM_STATUTS.nouvelle;
    const ouverte = DM.ouverte === x.id;
    const initiales = String(d.nom || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((m) => m[0].toUpperCase()).join('');
    return `<div class="dm-ligne${ouverte ? ' ouverte' : ''}${dmEnRetard(x) ? ' retard' : ''}">
      <button type="button" class="dm-tete" data-dm-ouvrir="${ech(x.id)}" aria-expanded="${ouverte}">
        <span class="tb-av">${ech(initiales)}</span>
        <span class="dm-txt"><b>${ech(d.nom || 'Sans nom')}${d.societe ? ' · ' + ech(d.societe) : ''}</b>
          <span><em>${DM_TYPES[x.type] || x.type}</em>${dmResume(x) ? ' · ' + ech(dmResume(x)) : ''}</span></span>
        <span class="dm-droite"><span class="etat ${s.cl}">${s.nom}</span>
          <small>${dmEnRetard(x) ? '<b>Sans réponse</b> · ' : ''}${ech(dmQuand(x.cree))}${x.responsable ? ' · ' + ech(x.responsable) : ''}</small></span>
        ${ic('chev', 'dm-chev')}
      </button>
      ${ouverte ? dmFiche(x) : ''}
    </div>`;
  }).join('');

  const vide = !L.length
    ? 'Aucune demande pour le moment. Chaque formulaire envoyé sur le site apparaîtra ici, avec sa référence.'
    : 'Rien dans cette liste.';

  if (DM.vue === 'bilan') return tete + avert + vueBilan(L);
  const manque = { envoi: 'l’envoi d’e-mails (Resend, qui attend le domaine de l’hôtel)',
    tache: 'la tâche du matin (CRON_SECRET dans Vercel)', base: 'la base de données' };
  const rel = DM.relances && !DM.relances.actives && DM.conservees
    ? `<div class="alerte or"><i>${ic('horloge')}</i><div><b>Relances automatiques prêtes, pas encore actives</b>
      <span>Il manque ${DM.relances.manque.map((k) => manque[k] || k).join(' et ')}. D’ici là, aucun e-mail ne part :
      ouvrez une demande pour voir les relances prévues et relire leur texte.</span></div></div>` : '';
  return tete + avert + rel + (L.length ? dmChiffres(L) : '')
    + `<div class="carte dm-carte">
      <div class="dm-filtres">
        <div class="dm-onglets" role="tablist" aria-label="Où en sont les demandes">${onglets}</div>
        <div class="dm-cherche">
          ${types ? `<select id="dm-type" aria-label="Type de demande"><option value="">Tous les types</option>${types}</select>` : ''}
          <input id="dm-q" type="search" value="${ech(DM.cherche)}" placeholder="Nom, téléphone, référence…" aria-label="Rechercher"></div>
      </div>
      ${vues.length ? lignes : `<p class="tb-vide">${vide}</p>`}
      ${vues.length > 300 ? '<p class="aide" style="padding:0 22px 18px">Les 300 premières sont affichées : affinez la recherche.</p>' : ''}
    </div>`;
}

/** La liste affichée : onglet, type et recherche. */
function dmFiltrees(L) {
  const q = DM.cherche.trim().toLowerCase();
  const vues = L.filter((x) => dmDans(x, DM.onglet) && (!DM.type || x.type === DM.type)
    && (!q || (x.id + ' ' + Object.values(x.donnees || {}).join(' ') + ' ' + (x.responsable || '')).toLowerCase().includes(q)));
  /* À traiter : les plus anciennes sans réponse d'abord — ce sont elles qui
     attendent. Ailleurs, les plus récentes d'abord. */
  if (DM.onglet === 'traiter' || DM.onglet === 'nouvelle') {
    vues.sort((a, b) => (b.statut === 'nouvelle') - (a.statut === 'nouvelle')
      || String(a.cree).localeCompare(String(b.cree)));
  }
  return vues;
}

/* ── L'export Excel ──────────────────────────────────────────────────
   Exactement la liste affichée (onglet, type, recherche), toutes les
   lignes — pas seulement les 300 premières. Le fichier est fabriqué ici
   (xlsx.js) : les données des clients ne passent par aucun service
   extérieur. Le serveur note l'export au journal d'activité. */
function dmExporter() {
  const vues = dmFiltrees(DM.liste || []);
  if (!vues.length) { alert('La liste affichée est vide : rien à exporter.'); return; }
  /* Les champs des formulaires, dans l'ordre de DM_CHAMPS, s'ils servent. */
  const deja = ['nom', 'societe', 'tel', 'email'];
  const champs = Object.keys(DM_CHAMPS).filter((k) => !deja.includes(k)
    && vues.some((x) => x.donnees && x.donnees[k] != null && x.donnees[k] !== ''));
  const colonnes = [
    { titre: 'Référence', largeur: 14 }, { titre: 'Reçue le', largeur: 17, type: 'date' },
    { titre: 'Type', largeur: 15 }, { titre: 'Statut', largeur: 14 },
    { titre: 'Nom', largeur: 22 }, { titre: 'Société', largeur: 20 },
    { titre: 'Téléphone', largeur: 16 }, { titre: 'E-mail', largeur: 26 },
    { titre: 'Résumé', largeur: 40 }, { titre: 'Montant (FCFA)', largeur: 15, type: 'nombre' },
    { titre: 'Suivie par', largeur: 16 }, { titre: 'Statut depuis le', largeur: 17, type: 'date' },
    { titre: 'Relances envoyées', largeur: 16 }, { titre: 'Arrivée par', largeur: 14 },
    { titre: 'Page du site', largeur: 18 }, { titre: 'Langue', largeur: 8 },
    { titre: 'Dernière note', largeur: 40 },
    ...champs.map((k) => ({ titre: DM_CHAMPS[k], largeur: k === 'message' ? 50 : 16,
      type: /^(total|acompte|nuits|personnes|participants|couverts|quantite|invites|chambres)$/.test(k) ? 'nombre' : undefined })),
  ];
  const canal = { whatsapp: 'WhatsApp', email: 'E-mail', 'email-echec': 'E-mail (non parti)' };
  const lignes = vues.map((x) => {
    const d = x.donnees || {};
    const notes = (x.fil || []).filter((f) => f.note);
    const rel = Object.keys(x.relances || {}).map((k) => DM_ETAPES[k] || k).join(', ');
    return [x.id, x.cree, DM_TYPES[x.type] || x.type, (DM_STATUTS[x.statut] || {}).nom || x.statut,
      d.nom, d.societe, d.tel, d.email, dmResume(x), x.montant, x.responsable, x.statutDepuis,
      rel, canal[x.canal] || x.canal, x.page, x.langue === 'en' ? 'EN' : 'FR',
      notes.length ? notes[notes.length - 1].x : '',
      ...champs.map((k) => (/^\d{4}-\d{2}-\d{2}$/.test(d[k]) ? dmValeur(d[k]) : d[k]))];
  });
  const onglet = (DM_ONGLETS.find(([k]) => k === DM.onglet) || [, 'Toutes'])[1];
  const blob = xlsxClasseur({ feuille: 'Demandes', colonnes, lignes });
  xlsxTelecharger(blob, 'demandes-evannath-' + new Date().toISOString().slice(0, 10)
    + '-' + onglet.toLowerCase().normalize('NFD').replace(/[^a-z]+/g, '-').replace(/-+$/, '') + '.xlsx');
  appel('demandes-export', { n: vues.length, filtre: onglet + (DM.type ? ' · ' + (DM_TYPES[DM.type] || DM.type) : '')
    + (DM.cherche.trim() ? ' · « ' + DM.cherche.trim().slice(0, 40) + ' »' : '') }).catch(() => {});
}

async function dmCharger() {
  if (DM.enCours) return;
  DM.enCours = true;
  const r = await appel('demandes').catch(() => ({}));
  DM.enCours = false;
  DM.liste = r.ok ? r.demandes : (DM.liste || []);
  DM.conservees = r.ok ? r.conservees !== false : DM.conservees;
  DM.relances = r.ok ? r.relances || null : DM.relances;
  DM.erreur = r.ok ? '' : (r.message || 'La liste des demandes n’a pas pu être lue.');
  if (VUE === 'demandes') rendre();
}

function dmApres() {
  if (VUE === 'demandes' && DM.liste === null) dmCharger();
}

/* Chaque passage par le menu relit la liste : les demandes arrivent pendant
   que la réception travaille. En phase de capture, pour passer avant le
   gestionnaire du menu qui redessine. Pas de relecture automatique en
   arrière-plan : elle effacerait une note en cours de frappe. */
document.addEventListener('click', (e) => {
  const b = e.target.closest('#menu button[data-v="demandes"], [data-aller="demandes"]');
  if (b && !b.hidden) { DM.liste = null; DM.ouverte = null; }
}, true);

document.addEventListener('click', (e) => {
  if (VUE !== 'demandes') return;
  const on = e.target.closest('[data-dm-onglet]');
  if (on) { DM.onglet = on.dataset.dmOnglet; DM.ouverte = null; rendre(); return; }
  if (e.target.closest('[data-dm-export]')) { dmExporter(); return; }
  if (e.target.closest('[data-dm-rafraichir]')) { DM.liste = null; rendre(); dmCharger(); return; }
  const ap = e.target.closest('[data-dm-apercu]');
  if (ap) {
    const id = ap.dataset.dmId, etape = ap.dataset.dmApercu;
    if (DM.apercu && DM.apercu.id === id && DM.apercu.etape === etape) { DM.apercu = null; rendre(); return; }
    appel('relance-apercu&id=' + encodeURIComponent(id) + '&etape=' + etape).then((r) => {
      DM.apercu = r.ok ? { id, etape, objet: r.objet, a: r.a, paragraphes: r.paragraphes } : null;
      if (VUE === 'demandes') rendre();
    }).catch(() => {});
    return;
  }
  const vu = e.target.closest('[data-dm-vue]');
  if (vu) { DM.vue = vu.dataset.dmVue; DM.ouverte = null; rendre(); return; }
  const mo = e.target.closest('[data-dm-mois]');
  if (mo && !mo.disabled) { DM.mois = dmDecaler(DM.mois || dmMoisCourant(), Number(mo.dataset.dmMois)); rendre(); return; }
  const ouv = e.target.closest('[data-dm-ouvrir]');
  if (ouv) { DM.ouverte = DM.ouverte === ouv.dataset.dmOuvrir ? null : ouv.dataset.dmOuvrir; rendre(); return; }
  const moi = e.target.closest('[data-dm-moi]');
  if (moi) { const i = document.getElementById('dm-resp'); if (i) { i.value = moi.dataset.dmMoi; moi.remove(); } }
});

document.addEventListener('change', (e) => {
  if (VUE !== 'demandes') return;
  if (e.target.id === 'dm-type') { DM.type = e.target.value; rendre(); return; }
  if (e.target.id === 'dm-st') {
    const m = document.querySelector('.dm-montant');
    if (m) m.hidden = e.target.value !== 'gagnee';
  }
});

document.addEventListener('input', (e) => {
  if (VUE !== 'demandes' || e.target.id !== 'dm-q') return;
  DM.cherche = e.target.value;
  const pos = e.target.selectionStart;
  rendre();
  const q = document.getElementById('dm-q');
  if (q) { q.focus(); try { q.setSelectionRange(pos, pos); } catch (err) { /* type search */ } }
});

document.addEventListener('submit', async (e) => {
  const f = e.target.closest('[data-dm-form]');
  if (!f) return;
  e.preventDefault();
  if (DM.envoi) return;
  const id = f.dataset.dmForm;
  const corps = { id, statut: f.statut.value, responsable: f.responsable.value, note: f.note.value };
  if (f.relancer) corps.relancer = f.relancer.checked;
  if (f.statut.value === 'gagnee') corps.montant = f.montant.value;
  DM.envoi = true;
  const r = await appel('demande-maj', corps).catch(() => ({}));
  DM.envoi = false;
  if (!r.ok) {
    const m = document.getElementById('dm-msg');
    if (m) m.textContent = r.message || 'Rien n’a été enregistré. Réessayez.';
    return;
  }
  if (r.demande) DM.liste = DM.liste.map((x) => (x.id === id ? r.demande : x));
  rendre();
  if (typeof notifier === 'function') notifier('Demande ' + id + ' enregistrée');
});
