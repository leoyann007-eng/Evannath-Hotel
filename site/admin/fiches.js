/* La fiche d'une chambre sur le site : ses photos et son récit.
 * Onglet Chambres → une catégorie. Le serveur : api/_fiches.js.
 *
 * LE PARCOURS. On modifie (photos, textes), on « Enregistre » : c'est un
 * brouillon, rien ne change sur le site. « Publier » met en ligne tous les
 * brouillons d'un coup — le site se reconstruit en une à deux minutes,
 * comme pour le Référencement.
 *
 * LES PHOTOS DÉPOSÉES sont réduites ICI, dans le navigateur, en trois
 * tailles (640, 1024, 1600 px) avant l'envoi : une photo de téléphone de
 * 5 Mo part en ~400 Ko, et la page reste légère pour les clients.
 */

const FC = { base: null, cat: null, charge: false, travail: {}, msg: {}, envoi: 0, choix: null, filtre: '' };
const FC_TAILLES = [640, 1024, 1600];

/* Les donnees du site (generees par build-chambres.py), chargees une fois. */
async function fcCharger() {
  if (FC.charge) return;
  FC.charge = true;
  const lire = (f) => fetch('/donnees/' + f, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
  const [b, p, c] = await Promise.all([lire('fiches-base.json'), lire('photos.json'), lire('cartes-base.json')]);
  FC.base = b; FC.cat = p; FC.cartes = (c && c.cartes) || {};
  if (VUE === 'chambres') rendre();
}

const fcDoc = () => ETAT.fiches || {};
const fcPubliee = (slug) => {
  const l = fcDoc().publications || [];
  return l.length ? (l[l.length - 1].fiches || {})[slug] || null : null;
};
const fcAttente = () => {
  const br = fcDoc().brouillons || {};
  const l = fcDoc().publications || [];
  const pub = l.length ? l[l.length - 1].fiches || {} : {};
  const ids = new Set(Object.keys(br).concat(Object.keys(pub)));
  const sans = (f) => { if (!f) return null; const { maj, par, ...r } = f; return JSON.stringify(r); };
  return [...ids].filter((s) => sans(br[s]) !== sans(pub[s]));
};

/* La copie de travail d'une fiche : le brouillon (il porte l'etat voulu,
   publie ou non — la publication le recopie sans l'effacer), sinon
   l'origine. Toujours complete. */
function fcCopie(slug) {
  if (FC.travail[slug]) return FC.travail[slug];
  const b = FC.base[slug];
  const f = (fcDoc().brouillons || {})[slug] || {};
  const en = f.en || {};
  const v = (x, y) => (x ? x : y);
  FC.travail[slug] = {
    titre: v(f.titre, b.titre), p1: v(f.p1, b.p1), p2: v(f.p2, b.p2), p3: v(f.p3, b.p3),
    en: { titre: v(en.titre, b.en.titre), p1: v(en.p1, b.en.p1), p2: v(en.p2, b.en.p2), p3: v(en.p3, b.en.p3) },
    photos: structuredClone(f.photos && f.photos.length ? f.photos : b.photos),
    /* La photo de la carte de l'accueil : null = celle d'origine. */
    carte: f.carte ? structuredClone(f.carte) : null,
    modifie: false,
  };
  return FC.travail[slug];
}

/* L'adresse d'une vignette, et celle de la photo en grand. */
function fcVignette(p) {
  if (p.blob) return p.blob.jpg[0][1];
  const c = FC.cat[p.nom];
  const v = c && c.jpg.find((x) => x[0] <= 700);
  return '/' + (v ? v[1] : 'img/opt/' + p.nom + '.jpg');
}

/* Une photo, reconnue a son nom ou a son adresse. */
const fcCle = (p) => (p ? (p.nom ? 'n:' + p.nom : 'b:' + p.blob.jpg[p.blob.jpg.length - 1][1]) : '');
/* La photo de la carte : celle choisie, sinon celle d'origine. */
const fcCarte = (slug, f) => f.carte || (FC.cartes && FC.cartes[slug]) || null;

const FC_ROLE = (i) => (i === 0 ? 'Ouverture' : i < 3 ? 'Récit' : 'Galerie');

/** Le bloc de la fiche, sous le prix (index.html, ficheCategorie). */
function fcBloc(slug) {
  if (!FC.charge) { fcCharger(); return '<div class="carte"><p class="aide">Chargement de la fiche…</p></div>'; }
  if (!FC.base || !FC.base[slug] || !FC.cat) {
    return '<div class="carte"><p class="aide">La fiche de cette catégorie ne se modifie pas encore ici.</p></div>';
  }
  return '<div id="fc-zone" data-slug="' + ech(slug) + '">' + fcContenu(slug) + '</div>';
}

function fcContenu(slug) {
  const f = fcCopie(slug), b = FC.base[slug];
  const edit = peut('contenu');
  const br = (fcDoc().brouillons || {})[slug];
  const attente = fcAttente();
  const etat = f.modifie ? '<span class="etat fini">Modifications non enregistrées</span>'
    : attente.includes(slug) ? '<span class="etat attend">Brouillon à publier</span>'
    : fcPubliee(slug) ? '<span class="etat vif">Modifiée, en ligne</span>'
    : '<span class="etat dort">Version d’origine</span>';
  const dis = edit ? '' : ' disabled';

  const carte = fcCarte(slug, f), cleCarte = fcCle(carte);
  const tuiles = f.photos.map((p, i) => `<li class="fc-tuile${!p.alt ? ' sans-alt' : ''}">
      <div class="fc-img"><img src="${ech(fcVignette(p))}" alt="" loading="lazy">
        <span class="fc-role${i === 0 ? ' ouv' : ''}">${i + 1} · ${FC_ROLE(i)}</span>
        ${fcCle(p) === cleCarte ? '<span class="fc-accueil">Carte</span>' : ''}</div>
      <label class="fc-alt"><span>Description</span>
        <textarea rows="2" data-fc-alt="${i}" maxlength="160" placeholder="Ce que montre la photo"${dis}>${ech(p.alt)}</textarea></label>
      ${edit ? `<div class="fc-gestes">
        <button type="button" class="btn-ic" data-fc-bouge="${i}" data-sens="-1" title="Avancer"${i === 0 ? ' disabled' : ''}>${ic('chev')}</button>
        <button type="button" class="btn-ic" data-fc-bouge="${i}" data-sens="1" title="Reculer"${i === f.photos.length - 1 ? ' disabled' : ''}>${ic('chev')}</button>
        ${i ? `<button type="button" class="btn-ic" data-fc-ouv="${i}" title="Mettre en ouverture">${ic('etincelle')}</button>` : ''}
        ${fcCle(p) !== cleCarte ? `<button type="button" class="btn-ic" data-fc-carte="${i}" title="Mettre sur la carte (accueil et Chambres &amp; Suites)">${ic('bord')}</button>` : ''}
        <button type="button" class="btn-ic danger" data-fc-retire="${i}" title="Retirer de la fiche"${f.photos.length <= 3 ? ' disabled' : ''}>${ic('poubelle')}</button>
      </div>` : ''}
    </li>`).join('');

  const champ = (k, lab, lg, lignes) => {
    const val = lg === 'en' ? f.en[k] : f[k];
    const orig = lg === 'en' ? b.en[k] : b[k];
    return `<div class="champ"><label for="fc-${lg}-${k}">${lab}${val !== orig
      ? ' <em class="fc-modif">modifié</em>' : ''}</label>
      ${lignes ? `<textarea id="fc-${lg}-${k}" rows="${lignes}" data-fc-txt="${k}" data-lg="${lg}" maxlength="900"${dis}>${ech(val)}</textarea>`
        : `<input id="fc-${lg}-${k}" data-fc-txt="${k}" data-lg="${lg}" maxlength="90" value="${ech(val)}"${dis}>`}</div>`;
  };
  const frChange = ['titre', 'p1', 'p2', 'p3'].filter((k) => f[k] !== b[k] && f.en[k] === b.en[k]);

  return `<div class="carte fc-carte">
    <div class="fc-tete"><div><h2 class="bloc-t">Les photos de la fiche</h2>
      <p class="aide">La première ouvre la page, les deux suivantes accompagnent le texte, les autres
        forment la galerie. ${f.photos.length} photo${f.photos.length > 1 ? 's' : ''} (3 au moins, 20 au plus).</p></div>
      ${etat}</div>
    <div class="fc-carte-accueil">
      ${carte ? `<img src="${ech(fcVignette(carte))}" alt="">` : ''}
      <div><b>La carte de la chambre</b> — page d’accueil et page Chambres &amp; Suites
        <span>${f.carte ? 'Photo choisie : ' + ech(carte.alt || '') : 'Photo d’origine' + (carte ? ' : ' + ech(carte.alt || '') : '')}.
          Choisissez-en une autre avec le bouton ${ic('bord')} d’une photo ci-dessous.</span></div>
      ${f.carte && edit ? '<button type="button" class="btn mince" data-fc-carte-origine>Remettre celle d’origine</button>' : ''}
    </div>
    <ol class="fc-grille">${tuiles}</ol>
    ${edit ? `<div class="fc-ajout">
      <label class="btn mince fc-depot${FC.envoi ? ' occupe' : ''}">${ic('plus')} ${FC.envoi
        ? 'Envoi en cours… (' + FC.envoi + ')' : 'Déposer des photos'}
        <input type="file" accept="image/jpeg,image/png,image/webp,image/heic" multiple data-fc-fichier hidden></label>
      <button type="button" class="btn mince" data-fc-choisir>${ic('image')} Choisir une photo du site</button>
      <span class="aide" style="margin:0">Photos horizontales de préférence, 1600 px de large ou plus.</span>
    </div>` : ''}
    ${FC.choix === slug ? fcChoix(slug) : ''}
  </div>

  <div class="carte fc-carte">
    <h2 class="bloc-t">Le récit</h2>
    <p class="aide">Le titre et les trois paragraphes à côté des deux photos du récit. Un champ vidé reprend le texte d’origine.</p>
    ${champ('titre', 'Titre', 'fr')}
    ${champ('p1', 'Premier paragraphe', 'fr', 4)}
    ${champ('p2', 'Deuxième paragraphe', 'fr', 4)}
    ${champ('p3', 'Troisième paragraphe', 'fr', 3)}
    <details class="plus fc-en"${frChange.length ? ' open' : ''}><summary>Version anglaise${frChange.length
      ? ' — à revoir : le français a changé' : ''}</summary>
      ${frChange.length ? '<p class="msg mal" style="margin:0 0 12px">Le texte français a changé mais pas l’anglais : un visiteur anglophone lirait l’ancien texte.</p>' : ''}
      ${champ('titre', 'Title', 'en')}
      ${champ('p1', 'First paragraph', 'en', 4)}
      ${champ('p2', 'Second paragraph', 'en', 4)}
      ${champ('p3', 'Third paragraph', 'en', 3)}
    </details>
  </div>

  ${edit ? `<div class="carte fc-barre">
    <div class="fc-actions">
      <button type="button" class="btn plein" data-fc-enregistrer>Enregistrer le brouillon</button>
      ${br ? '<button type="button" class="btn" data-fc-origine>Revenir à l’origine</button>' : ''}
      <a class="btn" href="/${ech(slug)}" target="_blank" rel="noopener">${ic('externe')} La fiche en ligne</a>
      <p class="msg" id="fc-msg" role="status">${FC.msg[slug] || ''}</p>
    </div>
    <div class="fc-publier">
      <p>${attente.length ? '<b>' + attente.length + ' fiche' + (attente.length > 1 ? 's' : '') + ' en attente</b> : '
        + attente.map((s) => ech((FC.base[s] || {}).nom || s)).join(', ') + '. Rien n’est en ligne avant « Publier ».'
        : 'Tout est en ligne.'}</p>
      <button type="button" class="btn marine" data-fc-publier${attente.length ? '' : ' disabled'}>${ic('publier')} Publier</button>
    </div>
  </div>` : '<div class="carte"><p class="aide">Votre profil consulte la fiche sans la modifier.</p></div>'}`;
}

/* Le choix d'une photo du site : toutes celles de img/opt, filtrables. */
function fcChoix(slug) {
  const f = fcCopie(slug);
  const deja = new Set(f.photos.filter((p) => p.nom).map((p) => p.nom));
  const q = FC.filtre.trim().toLowerCase();
  const noms = Object.keys(FC.cat).filter((n) => !deja.has(n) && (!q || n.includes(q)));
  /* Les photos des chambres d'abord. */
  noms.sort((a, b) => (/^(r-|gal-ch|sa-|ig-)/.test(b) - /^(r-|gal-ch|sa-|ig-)/.test(a)) || a.localeCompare(b));
  return `<div class="fc-choix">
    <div class="fc-choix-tete"><b>Les photos du site</b>
      <input type="search" data-fc-filtre placeholder="Filtrer : r-, salon, piscine…" value="${ech(FC.filtre)}">
      <button type="button" class="btn mince" data-fc-choisir>Fermer</button></div>
    <div class="fc-choix-grille">${noms.slice(0, 120).map((n) => `<button type="button" data-fc-prendre="${ech(n)}" title="${ech(n)}">
      <img src="${ech(fcVignette({ nom: n }))}" alt="" loading="lazy"><span>${ech(n)}</span></button>`).join('')
      || '<p class="aide">Aucune photo.</p>'}</div></div>`;
}

function fcRedessiner() {
  const z = $('#fc-zone');
  if (!z) return;
  const y = scrollY;
  z.innerHTML = fcContenu(z.dataset.slug);
  scrollTo(0, y);
}
const fcSlug = () => { const z = $('#fc-zone'); return z && z.dataset.slug; };
function fcMsg(slug, texte, classe) {
  FC.msg[slug] = texte ? '<span class="' + (classe || '') + '">' + ech(texte) + '</span>' : '';
  const m = $('#fc-msg');
  if (m) m.innerHTML = FC.msg[slug];
}

// ── Les gestes ────────────────────────────────────────────────────────────
document.addEventListener('click', async (e) => {
  const z = e.target.closest('#fc-zone');
  if (!z) return;
  const slug = z.dataset.slug, f = fcCopie(slug);
  const t = (sel) => e.target.closest(sel);
  let x;
  if ((x = t('[data-fc-bouge]'))) {
    const i = +x.dataset.fcBouge, j = i + +x.dataset.sens;
    if (j < 0 || j >= f.photos.length) return;
    [f.photos[i], f.photos[j]] = [f.photos[j], f.photos[i]];
    f.modifie = true; fcRedessiner();
  } else if ((x = t('[data-fc-ouv]'))) {
    const [p] = f.photos.splice(+x.dataset.fcOuv, 1);
    f.photos.unshift(p); f.modifie = true; fcRedessiner();
  } else if ((x = t('[data-fc-retire]'))) {
    if (f.photos.length <= 3) return;
    f.photos.splice(+x.dataset.fcRetire, 1); f.modifie = true; fcRedessiner();
  } else if ((x = t('[data-fc-carte]'))) {
    const p = f.photos[+x.dataset.fcCarte];
    if (!String(p.alt || '').trim()) { fcMsg(slug, 'Donnez d’abord une description à cette photo.', 'mal'); return; }
    f.carte = structuredClone(p); f.modifie = true; fcRedessiner();
  } else if (t('[data-fc-carte-origine]')) {
    f.carte = null; f.modifie = true; fcRedessiner();
  } else if (t('[data-fc-choisir]')) {
    FC.choix = FC.choix === slug ? null : slug; fcRedessiner();
  } else if ((x = t('[data-fc-prendre]'))) {
    if (f.photos.length >= 20) { fcMsg(slug, '20 photos au plus par fiche.', 'mal'); return; }
    f.photos.push({ nom: x.dataset.fcPrendre, alt: '' }); f.modifie = true;
    fcRedessiner();
    const champs = document.querySelectorAll('[data-fc-alt]');
    if (champs.length) champs[champs.length - 1].focus({ preventScroll: true });
  } else if (t('[data-fc-enregistrer]')) {
    await fcEnregistrer(slug, false);
  } else if (t('[data-fc-origine]')) {
    if (!confirm('Revenir à la fiche d’origine ? Le brouillon sera effacé (ce qui est en ligne ne change pas avant « Publier »).')) return;
    await fcEnregistrer(slug, true);
  } else if ((x = t('[data-fc-publier]'))) {
    if (Object.values(FC.travail).some((w) => w.modifie)) {
      fcMsg(slug, 'Enregistrez d’abord vos modifications.', 'mal'); return;
    }
    x.disabled = true;
    const r = await appel('publier-fiches', {});
    if (!r.ok) { fcMsg(slug, r.message || 'La publication a échoué.', 'mal'); x.disabled = false; return; }
    ETAT.fiches = ETAT.fiches || {};
    const pub = { ...r.publication, fiches: structuredClone((ETAT.fiches.brouillons) || {}) };
    ETAT.fiches.publications = (ETAT.fiches.publications || []).concat(pub);
    FC.msg[slug] = '<span class="bon">' + ech(r.message) + '</span>';
    fcRedessiner();
  }
});

document.addEventListener('input', (e) => {
  const z = e.target.closest('#fc-zone');
  if (!z) return;
  const f = fcCopie(z.dataset.slug);
  if (e.target.matches('[data-fc-alt]')) {
    const ph = f.photos[+e.target.dataset.fcAlt];
    ph.alt = e.target.value;
    if (f.carte && fcCle(f.carte) === fcCle(ph)) f.carte.alt = e.target.value;
    e.target.closest('.fc-tuile').classList.toggle('sans-alt', !e.target.value.trim());
    f.modifie = true;
  } else if (e.target.matches('[data-fc-txt]')) {
    const k = e.target.dataset.fcTxt;
    if (e.target.dataset.lg === 'en') f.en[k] = e.target.value; else f[k] = e.target.value;
    f.modifie = true;
  } else if (e.target.matches('[data-fc-filtre]')) {
    FC.filtre = e.target.value;
    const pos = e.target.selectionStart;
    fcRedessiner();
    const n = $('[data-fc-filtre]');
    if (n) { n.focus(); n.setSelectionRange(pos, pos); }
  }
});

document.addEventListener('change', async (e) => {
  if (!e.target.matches('[data-fc-fichier]')) return;
  const slug = fcSlug(), f = fcCopie(slug);
  const fichiers = [...e.target.files].slice(0, 20 - f.photos.length);
  e.target.value = '';
  for (const fichier of fichiers) {
    FC.envoi++; fcRedessiner();
    try {
      const blob = await fcDeposer(fichier);
      f.photos.push({ blob, alt: '' }); f.modifie = true;
      fcMsg(slug, 'Photo ajoutée. Donnez-lui une description, puis enregistrez.', 'bon');
    } catch (err) {
      fcMsg(slug, (fichier.name || 'La photo') + ' : ' + (err.message || 'échec de l’envoi'), 'mal');
    }
    FC.envoi--; fcRedessiner();
  }
});

/* Reduire une photo en trois tailles et les deposer. Rend { w, h, jpg }. */
async function fcDeposer(fichier) {
  if (fichier.size > 40 * 1024 * 1024) throw new Error('fichier trop lourd (40 Mo au plus).');
  const img = await new Promise((ok, ko) => {
    const u = URL.createObjectURL(fichier), i = new Image();
    i.onload = () => { URL.revokeObjectURL(u); ok(i); };
    i.onerror = () => { URL.revokeObjectURL(u); ko(new Error('format non lu (JPEG, PNG ou WebP).')); };
    i.src = u;
  });
  const W = img.naturalWidth, H = img.naturalHeight;
  if (W < 800) throw new Error('photo trop petite (' + W + ' px de large, 800 au moins).');
  const largeurs = FC_TAILLES.filter((l) => l < W).concat(Math.min(W, 1600))
    .filter((l, i, a) => a.indexOf(l) === i).sort((a, b) => a - b);
  const jpg = [];
  for (const l of largeurs) {
    const h = Math.round(H * l / W);
    const c = document.createElement('canvas');
    c.width = l; c.height = h;
    const cx = c.getContext('2d');
    cx.imageSmoothingQuality = 'high';
    cx.drawImage(img, 0, 0, l, h);
    const donnee = c.toDataURL('image/jpeg', 0.84);
    const r = await appel('televerser-photo', { fichier: donnee });
    if (!r.ok) throw new Error(r.message || 'envoi refusé.');
    jpg.push([l, r.url]);
  }
  const w = jpg[jpg.length - 1][0];
  return { w, h: Math.round(H * w / W), jpg };
}

async function fcEnregistrer(slug, origine) {
  const f = fcCopie(slug);
  if (!origine) {
    const sans = f.photos.findIndex((p) => !String(p.alt || '').trim());
    if (sans >= 0) {
      fcMsg(slug, 'La photo n° ' + (sans + 1) + ' n’a pas de description.', 'mal');
      const c = document.querySelector('[data-fc-alt="' + sans + '"]');
      if (c) c.focus();
      return;
    }
  }
  fcMsg(slug, 'Enregistrement…');
  const { modifie, ...envoi } = f;
  const r = await appel('fiche', { slug, fiche: origine ? null : envoi });
  if (!r.ok) { fcMsg(slug, r.message || 'Rien n’a été enregistré.', 'mal'); return; }
  ETAT.fiches = ETAT.fiches || {};
  ETAT.fiches.brouillons = ETAT.fiches.brouillons || {};
  if (origine) delete ETAT.fiches.brouillons[slug]; else ETAT.fiches.brouillons[slug] = r.fiche;
  delete FC.travail[slug];
  FC.msg[slug] = '<span class="bon">' + (origine ? 'Brouillon effacé.' : 'Brouillon enregistré.')
    + ' Rien ne change sur le site avant « Publier ».</span>';
  fcRedessiner();
}
