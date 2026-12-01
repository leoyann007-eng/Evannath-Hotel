/* Le guide de prise en main, et les nouveautés.
 *
 * DEUX MOMENTS.
 *
 *   1. LA PREMIÈRE CONNEXION. Une visite courte des rubriques que le profil
 *      ouvre — et seulement celles-là : la Réception ne voit pas les
 *      campagnes, la Communication ne voit pas les demandes des clients.
 *      Chaque étape ouvre la rubrique, la montre dans le menu et dit à quoi
 *      elle sert, en deux phrases.
 *
 *   2. APRÈS UNE MISE À JOUR. Ce qui a changé, une fois, et seulement si cela
 *      touche une rubrique du profil. À chaque nouveauté livrée, ajouter une
 *      entrée EN TÊTE de GD_NOUVEAUTES (son `id` : la date, puis un numéro ;
 *      les id se comparent comme des textes, le plus grand est le plus récent).
 *
 * CE QUI EST VU EST GARDÉ SUR LE COMPTE (action « guide-vu ») : le guide ne
 * revient pas sur un autre téléphone. L'accès de secours, qui n'a pas de
 * compte, s'en souvient dans le navigateur.
 *
 * Les deux se revoient à volonté depuis « Mon compte » (gdCarte).
 */

/* ── Ce que dit la visite, rubrique par rubrique ───────────────────────── */
const GD_RUBRIQUES = {
  bord: ['Tableau de bord',
    'Votre page du matin : les chambres retenues depuis le site à confirmer, les demandes sans réponse, les arrivées et les départs du jour.',
    'Commencez votre journée ici : ce qui presse est en haut.'],
  demandes: ['Demandes',
    'Tout ce que les clients ont demandé sur le site : chambre, séminaire, événement, table, spa. Ouvrez une demande pour appeler ou écrire au client.',
    'Après chaque échange, changez son statut (Répondue, Devis envoyé, Gagnée, Perdue) : les relances automatiques et le bilan mensuel en dépendent.'],
  disponibilites: ['Disponibilités',
    'Le calendrier des chambres : une ligne par chambre, un jour par colonne. Ce que vous saisissez ici est ce que le site annonce aux clients.',
    'Confirmez ou libérez une chambre retenue en ligne, ajoutez une réservation prise par téléphone, fermez une chambre pour travaux.'],
  chambres: ['Chambres',
    'Les chambres réelles de l’hôtel (leurs numéros), et les catégories que le site vend : leur prix, leurs photos et leur texte.',
    'Mettez une chambre hors service quand elle ne peut pas être louée ; le calendrier en tient compte.'],
  evenements: ['Événements',
    'Ce qui a une date : soirées, fêtes, rendez-vous du samedi. Ils s’affichent sur le site avec leur photo.',
    'Bouton « Ajouter » en haut à droite ; un aperçu montre ce que verra le client.'],
  promotions: ['Promotions',
    'Les remises et offres limitées dans le temps, sur les chambres.',
    'Indiquez la période et les chambres concernées : le prix réduit se calcule tout seul.'],
  campagnes: ['Campagnes saisonnières',
    'Vacances, Saint-Valentin, Noël : une période et les forfaits qu’elle met en avant, chacun avec sa photo.',
    null],
  emplois: ['Offres d’emploi',
    'Les postes ouverts, publiés sur la page Recrutement du site.',
    'Une offre datée disparaît d’elle-même le jour venu.'],
  carnet: ['Le Carnet',
    'Les articles du blog de l’hôtel : plages, lagune, tables, fêtes, idées de sorties.',
    null],
  seo: ['Référencement',
    'Ce que Google affiche pour chaque page du site : le titre, la description et l’image de partage.',
    'Vos changements partent en ligne avec le bouton « Publier ».'],
  galerie: ['Galerie',
    'Les photos disponibles pour illustrer vos événements, promotions et articles.',
    null],
  parametres: ['Paramètres',
    'Les réglages du site : le concierge (l’assistant qui répond aux clients) et le paiement en ligne.',
    null],
  utilisateurs: ['Utilisateurs',
    'Créez un compte pour chaque personne de l’équipe et choisissez son profil : Réception, Communication, Lecture seule ou Administrateur.',
    'Un compte par personne, jamais de compte partagé : le journal dit alors qui a fait quoi.'],
  journal: ['Journal d’activité',
    'Qui a modifié quoi, et quand, sur les 90 derniers jours. Les connexions y figurent aussi.',
    null],
  compte: ['Mon compte',
    'Votre mot de passe, la double authentification et vos dernières connexions.',
    'C’est ici que vous pourrez revoir ce guide et les nouveautés.'],
};

/* ── Les nouveautés, la plus récente EN TÊTE ───────────────────────────
   `vues` : les rubriques concernées. Une nouveauté n'est montrée qu'aux
   profils qui ouvrent au moins l'une d'elles. */
const GD_NOUVEAUTES = [
  { id: '2026-12-01-5', date: '1er décembre 2026', titre: 'Exporter les demandes dans Excel',
    vues: ['demandes'],
    texte: 'Dans Demandes, le bouton « Exporter (Excel) » enregistre la liste affichée — avec l’onglet, le type et la recherche choisis — dans un fichier Excel. Chaque export est noté au journal d’activité : ce fichier contient les coordonnées des clients, rangez-le en lieu sûr.' },
  { id: '2026-12-01-4', date: '1er décembre 2026', titre: 'Les fiches des chambres pour la Communication',
    vues: ['chambres'],
    texte: 'Le profil Communication ouvre désormais l’onglet Chambres : choisissez une catégorie pour changer les photos de sa fiche, son texte et la photo de sa carte. Les prix restent réservés aux administrateurs.' },
  { id: '2026-12-01-3', date: '1er décembre 2026', titre: 'La carte de la chambre, sur deux pages',
    vues: ['chambres'],
    texte: 'La photo choisie pour la carte d’une chambre s’affiche désormais aussi sur la page Chambres & Suites, en plus de l’accueil. Rien d’autre à faire : « Publier » met les deux à jour.' },
  { id: '2026-12-01-2', date: '1er décembre 2026', titre: 'La photo des cartes de l’accueil',
    vues: ['chambres'],
    texte: 'Dans la fiche d’une catégorie, le bouton en forme de grille d’une photo la met sur la carte de la chambre, en page d’accueil. « Remettre celle d’origine » revient en arrière. Comme le reste de la fiche : « Enregistrer », puis « Publier ».' },
  { id: '2026-12-01-1', date: '1er décembre 2026', titre: 'Les photos et le texte des fiches chambres',
    vues: ['chambres'],
    texte: 'Chambres → « Catégories, prix et fiches » → une catégorie : changez l’ordre des photos, la photo d’ouverture, déposez-en de nouvelles depuis l’ordinateur ou le téléphone, et modifiez le texte. « Enregistrer » garde un brouillon ; « Publier » met la fiche en ligne en une à deux minutes.' },
  { id: '2026-11-30-4', date: '30 novembre 2026', titre: 'Un guide de prise en main',
    vues: ['compte'],
    texte: 'Ce guide accueille chaque nouvel utilisateur et présente les nouveautés après une mise à jour. Vous le revoyez quand vous voulez depuis « Mon compte ».' },
  { id: '2026-11-30-3', date: '30 novembre 2026', titre: 'Les relances automatiques',
    vues: ['demandes'],
    texte: 'Quand vous avez répondu à un client ou envoyé un devis, le site le relance par e-mail un, trois et sept jours après, s’il ne s’est pas décidé. Décochez « Relancer ce client automatiquement » dans sa demande pour l’éviter.' },
  { id: '2026-11-30-2', date: '30 novembre 2026', titre: 'Le bilan mensuel des demandes',
    vues: ['demandes'],
    texte: 'Dans Demandes, le bouton « Bilan mensuel » montre le mois : demandes reçues, gagnées, perdues et montants, par type.' },
  { id: '2026-11-30-1', date: '30 novembre 2026', titre: 'L’onglet Demandes',
    vues: ['demandes'],
    texte: 'Chaque demande envoyée par un client depuis le site y arrive, avec ses coordonnées. Suivez-la jusqu’au bout en changeant son statut.' },
];

const GD = { etapes: [], i: 0, mode: null, retour: null };
const gdDerniere = () => GD_NOUVEAUTES.reduce((m, n) => (n.id > m ? n.id : m), '');
const gdVues = () => (ETAT.moi && ETAT.moi.vues) || [];

/* Ce qui a été vu : sur le compte, sinon (accès de secours) dans le navigateur. */
function gdLu() {
  const m = ETAT.moi || {};
  if (m.secours) {
    try { return JSON.parse(localStorage.getItem('evn-guide') || 'null') || {}; } catch (e) { return {}; }
  }
  return m.guide || {};
}
function gdNoter(quoi) {
  const m = ETAT.moi || {};
  const g = gdLu();
  const neuf = { visite: !!(g.visite || quoi.visite),
    nouveaute: quoi.nouveaute && quoi.nouveaute > (g.nouveaute || '') ? quoi.nouveaute : (g.nouveaute || '') };
  if (m.secours) { try { localStorage.setItem('evn-guide', JSON.stringify(neuf)); } catch (e) { /* tant pis */ } }
  else m.guide = neuf;
  appel('guide-vu', quoi).catch(() => {});
}

/* Les nouveautés que ce profil n'a pas encore lues. */
function gdAlire() {
  const vu = gdLu().nouveaute || '';
  const v = gdVues();
  return GD_NOUVEAUTES.filter((n) => n.id > vu && n.vues.some((x) => v.includes(x)));
}

/** Appelé une fois l'administration chargée (index.html, charger). */
function gdAuChargement() {
  if (!ETAT.moi || GD.mode) return;
  const lu = gdLu();
  if (!lu.visite) { gdVisite(true); return; }
  if (gdAlire().length) gdNouveautes(true);
  /* Plus rien d'intéressant pour ce profil : on le note pour ne pas
     recompter ces nouveautés à chaque connexion. */
  else if ((lu.nouveaute || '') < gdDerniere()) gdNoter({ nouveaute: gdDerniere() });
}

/* ── La visite ─────────────────────────────────────────────────────────── */
function gdVisite(premiere) {
  const m = ETAT.moi || {};
  const prenom = m.secours ? '' : String(m.nom || '').trim().split(/\s+/)[0];
  const v = gdVues();
  const lecture = !(m.droits || []).length;
  GD.etapes = [{ titre: premiere && prenom ? 'Bienvenue, ' + prenom : 'Le guide de l’administration',
    p: ['Votre profil : <b>' + ech(m.profil || '') + '</b>. ' + ech((ROLE_RESUME[m.role] || '')),
      'En une minute, voici les rubriques qui vous sont ouvertes. Passez d’une étape à l’autre avec « Suivant » ou les flèches du clavier.'
      + (lecture ? ' Votre profil consulte tout, sans rien modifier.' : '')] }];
  /* L'ordre du menu, pas celui de l'objet. */
  [...document.querySelectorAll('#menu button[data-v]')].forEach((b) => {
    const k = b.dataset.v, r = GD_RUBRIQUES[k];
    if (!r || b.hidden || !v.includes(k)) return;
    GD.etapes.push({ vue: k, titre: r[0], p: [r[1], r[2]].filter(Boolean) });
  });
  GD.etapes.push({ titre: 'C’est à vous', p: [
    'Une question, un doute ? Le guide se revoit depuis <b>Mon compte</b>, avec la liste des nouveautés.',
    'Et après chaque mise à jour, ce qui a changé pour vous s’affichera ici une fois.'] });
  GD.mode = 'visite'; GD.i = 0; GD.premiere = !!premiere; GD.retour = VUE;
  gdOuvrir();
}

const ROLE_RESUME = {
  admin: 'Vous avez accès à tout : les comptes de l’équipe, les prix et les réglages.',
  reception: 'Vous suivez les demandes des clients, les disponibilités et les chambres.',
  communication: 'Vous animez le site : événements, promotions, campagnes, fiches des chambres, recrutement, articles et référencement.',
  lecture: 'Vous consultez tout, sans rien modifier.',
};

/* ── Les nouveautés ────────────────────────────────────────────────────── */
function gdNouveautes(auto) {
  const v = gdVues();
  const liste = auto ? gdAlire() : GD_NOUVEAUTES.filter((n) => n.vues.some((x) => v.includes(x)));
  GD.etapes = [{ titre: auto ? 'Du nouveau dans l’administration' : 'Les nouveautés',
    nouveautes: liste.slice(0, auto ? 6 : 12) }];
  GD.mode = 'nouveautes'; GD.i = 0; GD.retour = VUE;
  gdOuvrir();
}

/* ── L'affichage ───────────────────────────────────────────────────────── */
function gdOuvrir() {
  gdFermerDom();
  document.body.insertAdjacentHTML('beforeend', `<div id="gd" class="gd">
    <div class="gd-voile"></div><div class="gd-halo" hidden></div>
    <div class="gd-bulle" role="dialog" aria-modal="true" aria-labelledby="gd-t" tabindex="-1"></div></div>`);
  GD.avant = document.activeElement;
  gdEtape();
}

function gdEtape() {
  const e = GD.etapes[GD.i];
  const n = GD.etapes.length, der = GD.i === n - 1;
  /* La rubrique s'ouvre derriere la bulle : on voit ce dont on parle. */
  if (e.vue && VUE !== e.vue) {
    const b = $('#menu button[data-v="' + e.vue + '"]');
    if (b) b.click();
  }
  const corps = e.nouveautes
    ? (e.nouveautes.length ? '<ul class="gd-nv">' + e.nouveautes.map((x) => `<li><small>${ech(x.date)}</small>
        <b>${ech(x.titre)}</b><p>${ech(x.texte)}</p></li>`).join('') + '</ul>'
      : '<p>Aucune nouveauté pour votre profil pour l’instant.</p>')
    : e.p.map((x) => '<p>' + x + '</p>').join('');
  const b = $('#gd .gd-bulle');
  b.classList.toggle('gd-centre', !e.vue);
  b.innerHTML = `${n > 1 ? `<div class="gd-pas">${GD.i + 1} / ${n}</div>` : ''}
    <h2 id="gd-t">${ech(e.titre)}</h2>${corps}
    <div class="gd-pied">
      ${GD.mode === 'visite' && !der ? '<button type="button" class="gd-passer" data-gd="fin">Passer le guide</button>' : '<span></span>'}
      <span class="gd-boutons">
        ${GD.i > 0 ? '<button type="button" class="btn mince" data-gd="prec">Précédent</button>' : ''}
        <button type="button" class="btn plein mince" data-gd="${der ? 'fin' : 'suiv'}">${der
          ? (GD.mode === 'visite' ? 'Commencer' : 'J’ai compris') : 'Suivant'}</button>
      </span></div>`;
  gdPlacer();
  b.focus({ preventScroll: true });
}

/* La bulle a cote de la rubrique, dans le menu. Sur un petit ecran, le menu
   est au-dessus de la page : la bulle se pose en bas, la rubrique defile. */
function gdPlacer() {
  const z = $('#gd');
  if (!z) return;
  const e = GD.etapes[GD.i], halo = $('.gd-halo', z), b = $('.gd-bulle', z);
  const cible = e.vue && $('#menu button[data-v="' + e.vue + '"]');
  if (!cible) { halo.hidden = true; b.style.cssText = ''; return; }
  const etroit = innerWidth <= 860;
  /* Le menu peut etre plus haut que l'ecran (petit ecran, zoom du
     navigateur) : il defile jusqu'a la rubrique, sinon le halo tombe hors
     de la vue et la bulle montre le vide. Seulement si elle n'est pas
     deja entierement visible, pour ne pas faire sauter le menu a chaque
     etape. */
  const r0 = cible.getBoundingClientRect();
  const bas = etroit ? innerHeight - ($('.gd-bulle', z).offsetHeight || 0) - 24 : innerHeight;
  if (r0.top < 8 || r0.bottom > bas - 8) cible.scrollIntoView({ block: etroit ? 'start' : 'center' });
  const r = cible.getBoundingClientRect();
  halo.hidden = false;
  halo.style.cssText = `top:${r.top - 4}px;left:${r.left - 4}px;width:${r.width + 8}px;height:${r.height + 8}px`;
  if (etroit) { b.style.cssText = ''; b.classList.add('gd-bas'); return; }
  b.classList.remove('gd-bas');
  const h = b.offsetHeight;
  const haut = Math.max(12, Math.min(r.top - 18, innerHeight - h - 12));
  b.style.cssText = `top:${haut}px;left:${r.right + 18}px`;
}

function gdFermerDom() { const z = $('#gd'); if (z) z.remove(); }

function gdFin() {
  if (GD.mode === 'visite') gdNoter({ visite: true, nouveaute: GD.premiere ? gdDerniere() : undefined });
  else if (GD.mode === 'nouveautes') gdNoter({ nouveaute: gdDerniere() });
  const mode = GD.mode;
  GD.mode = null;
  gdFermerDom();
  /* Fin de la premiere visite : retour au tableau de bord, la ou l'on
     commence sa journee. Revue depuis Mon compte : on y revient. */
  const ou = mode === 'visite' && GD.premiere ? 'bord' : GD.retour;
  const m = ou && $('#menu button[data-v="' + ou + '"]');
  if (m && VUE !== ou) m.click();
  if (GD.avant && GD.avant.focus && document.contains(GD.avant)) GD.avant.focus();
}

document.addEventListener('click', (ev) => {
  const g = ev.target.closest('[data-gd]');
  if (g) {
    ev.preventDefault(); ev.stopPropagation();
    const a = g.dataset.gd;
    if (a === 'suiv') { GD.i++; gdEtape(); }
    else if (a === 'prec') { GD.i--; gdEtape(); }
    else if (a === 'fin') gdFin();
    else if (a === 'revoir') gdVisite(false);
    else if (a === 'nouveautes') gdNouveautes(false);
  }
}, true);
document.addEventListener('keydown', (ev) => {
  if (!GD.mode) return;
  if (ev.key === 'Escape') { ev.preventDefault(); gdFin(); }
  else if (ev.key === 'ArrowRight' && GD.i < GD.etapes.length - 1) { GD.i++; gdEtape(); }
  else if (ev.key === 'ArrowLeft' && GD.i > 0) { GD.i--; gdEtape(); }
  else if (ev.key === 'Tab') {
    /* Le focus reste dans la bulle. */
    const f = [...document.querySelectorAll('#gd .gd-bulle button')];
    if (!f.length) return;
    const i = f.indexOf(document.activeElement);
    if (ev.shiftKey && i <= 0) { ev.preventDefault(); f[f.length - 1].focus(); }
    else if (!ev.shiftKey && i === f.length - 1) { ev.preventDefault(); f[0].focus(); }
  }
});
addEventListener('resize', () => { if (GD.mode) gdPlacer(); });
/* Le menu ou la page defile pendant la visite : le halo suit la rubrique. */
addEventListener('scroll', () => { if (GD.mode) gdSuivre(); }, true);
function gdSuivre() {
  const z = $('#gd'), e = GD.etapes[GD.i];
  const cible = z && e && e.vue && $('#menu button[data-v="' + e.vue + '"]');
  if (!cible) return;
  const r = cible.getBoundingClientRect(), halo = $('.gd-halo', z);
  halo.style.cssText = `top:${r.top - 4}px;left:${r.left - 4}px;width:${r.width + 8}px;height:${r.height + 8}px`;
}

/** La carte « Aide » de Mon compte (comptes.js, vueCompte). */
function gdCarte() {
  const n = gdAlire().length;
  return `<div class="carte gd-carte"><div>
      <h2 class="bloc-t">Aide</h2>
      <p class="aide">Le tour des rubriques de votre profil, et ce qui a changé récemment.</p></div>
    <div class="gd-carte-b">
      <button type="button" class="btn mince" data-gd="revoir">Revoir le guide</button>
      <button type="button" class="btn mince" data-gd="nouveautes">Les nouveautés${n ? ' <span class="gd-n">' + n + '</span>' : ''}</button>
    </div></div>`;
}
