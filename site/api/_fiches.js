/* Les fiches des chambres, modifiées depuis l'administration.
 *
 * CE QUI SE MODIFIE : les photos (lesquelles, dans quel ordre, leur texte
 * alternatif) et le récit (titre et trois paragraphes, en français et en
 * anglais). Le prix a déjà son écran ; le nom, les équipements et les
 * renvois restent dans le code — ils touchent d'autres pages.
 *
 * LE CHEMIN, le même que le Référencement :
 *   1. l'onglet enregistre un BROUILLON par fiche (d.fiches.brouillons) ;
 *   2. « Publier » en fait un instantané daté (d.fiches.publications) et
 *      demande un déploiement (crochet SEO_DEPLOY_HOOK) ;
 *   3. au déploiement, _seo_appliquer.js réécrit dans les pages les blocs
 *      repérés par <!--F:nom-->…<!--/F:nom--> (posés par build-chambres.py).
 *
 * LE BALISAGE EST CELUI DU GÉNÉRATEUR PYTHON, à l'octet près : une fiche
 * publiée sans changement redonne la page d'origine. tests/fiches.test.mjs
 * le vérifie pour les sept fiches. Toute retouche de build-chambres.py sur
 * ces blocs doit se refaire ici.
 *
 * LES PHOTOS : soit une photo du site (img/opt, décrite dans
 * donnees/photos.json avec ses variantes), soit une photo déposée depuis
 * l'administration, réduite dans le navigateur en trois tailles JPEG et
 * rangée dans Vercel Blob ({ blob: { w, h, jpg: [[largeur, url]…] } }).
 */

const fs = require('fs');
const path = require('path');

const LIMITES = { titre: 90, p: 900, alt: 160, photos: 20, minPhotos: 3 };
const MAX_PUBLICATIONS = 20;
const BLOB = /^https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\/[\w./-]+\.(?:jpe?g|webp|png)$/i;

const SIZES_HERO = '100vw';
const SIZES_DEFAUT = '(max-width:720px) 100vw, (max-width:1100px) 60vw, 700px';
const S_QUART = '(max-width:720px) 50vw, (max-width:1287px) calc((100vw - 48px) / 4), 395px';
const S_GRAND = '(max-width:1287px) calc((100vw - 48px) / 2), 790px';
const S_DUO_G = '(max-width:1080px) calc(100vw - 76px), 700px';
const S_DUO_P = '(max-width:1080px) 46vw, 340px';

const echappe = (s) => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/* Les donnees ecrites par build-chambres.py. Par defaut, par require() :
   Vercel n'emporte dans une fonction que les fichiers qu'il voit requis.
   `dossier` (etape de deploiement, tests) : une autre racine du site. */
let CACHE = null;
function donnees(dossier) {
  if (!dossier) {
    if (!CACHE) {
      let base = {}, photos = {}, cartes = {};
      try { base = require('../donnees/fiches-base.json'); } catch (e) { /* pas encore genere */ }
      try { photos = require('../donnees/photos.json'); } catch (e) { /* idem */ }
      let liste = {};
      try { cartes = require('../donnees/cartes-base.json'); } catch (e) { /* idem */ }
      try { liste = require('../donnees/cartes-liste.json'); } catch (e) { /* idem */ }
      CACHE = { base, photos, cartes, liste };
    }
    return CACHE;
  }
  const lire = (f) => { try { return JSON.parse(fs.readFileSync(path.join(dossier, 'donnees', f), 'utf8')); } catch (e) { return {}; } };
  return { base: lire('fiches-base.json'), photos: lire('photos.json'), cartes: lire('cartes-base.json'), liste: lire('cartes-liste.json') };
}

// ── Le nettoyage de ce que l'onglet envoie ─────────────────────────────────
const texte = (v, max) => String(v == null ? '' : v).replace(/\r\n?/g, '\n').replace(/[ \t]+/g, ' ')
  .replace(/\s*\n\s*/g, ' ').trim().slice(0, max);

function nettoyerPhoto(p, catalogue) {
  if (!p || typeof p !== 'object') return null;
  const alt = texte(p.alt, LIMITES.alt);
  if (typeof p.nom === 'string' && p.nom) {
    if (!/^[a-z0-9][\w-]{0,79}$/i.test(p.nom) || !catalogue[p.nom]) return null;
    return { nom: p.nom, alt };
  }
  const b = p.blob;
  if (!b || typeof b !== 'object') return null;
  const w = Math.round(Number(b.w)), h = Math.round(Number(b.h));
  if (!(w > 0 && w <= 6000 && h > 0 && h <= 6000)) return null;
  const jpg = (Array.isArray(b.jpg) ? b.jpg : []).slice(0, 4)
    .map((x) => [Math.round(Number(x && x[0])), String(x && x[1] || '')])
    .filter(([lw, u]) => lw > 0 && lw <= w && BLOB.test(u));
  if (!jpg.length || jpg[jpg.length - 1][0] !== w) return null;
  return { blob: { w, h, jpg }, alt };
}

/**
 * La fiche telle que l'onglet l'envoie → { objet, manque, message }.
 * Un champ laisse vide reprend le texte d'origine : on ne publie jamais un
 * paragraphe vide par megarde.
 */
function nettoyerFiche(slug, e, { base, photos: catalogue } = donnees()) {
  const b = base[slug];
  if (!b) return { objet: null, manque: ['fiche'], message: 'Fiche inconnue.' };
  e = e || {};
  const o = { titre: texte(e.titre, LIMITES.titre), p1: texte(e.p1, LIMITES.p), p2: texte(e.p2, LIMITES.p),
    p3: texte(e.p3, LIMITES.p), en: {} };
  const en = e.en || {};
  for (const k of ['titre', 'p1', 'p2', 'p3']) o.en[k] = texte(en[k], k === 'titre' ? LIMITES.titre : LIMITES.p);
  const liste = Array.isArray(e.photos) ? e.photos.slice(0, LIMITES.photos + 1) : [];
  if (liste.length > LIMITES.photos) {
    return { objet: null, manque: ['photos'], message: LIMITES.photos + ' photos au plus par fiche.' };
  }
  o.photos = liste.map((p) => nettoyerPhoto(p, catalogue));
  if (o.photos.some((p) => !p)) {
    return { objet: null, manque: ['photos'], message: 'Une des photos n’est pas reconnue. Rechargez la page et recommencez.' };
  }
  if (o.photos.length < LIMITES.minPhotos) {
    return { objet: null, manque: ['photos'],
      message: 'Il faut au moins ' + LIMITES.minPhotos + ' photos : l’ouverture et les deux photos du récit.' };
  }
  /* La photo de la carte de l'accueil : une des photos de la fiche, ou
     rien (la photo d'origine). */
  if (e.carte) {
    o.carte = nettoyerPhoto(e.carte, catalogue);
    if (!o.carte) return { objet: null, manque: ['carte'], message: 'La photo de la carte de l’accueil n’est pas reconnue.' };
    if (!o.carte.alt) return { objet: null, manque: ['carte'], message: 'La photo de la carte de l’accueil n’a pas de description.' };
  }
  const sansAlt = o.photos.findIndex((p) => !p.alt);
  if (sansAlt >= 0) {
    return { objet: null, manque: ['photos'],
      message: 'La photo n° ' + (sansAlt + 1) + ' n’a pas de description. Elle sert aux personnes malvoyantes et à Google.' };
  }
  return { objet: o, manque: [] };
}

/** La fiche complete : ce qui n'est pas modifie reprend l'origine. */
function complete(slug, f, base) {
  const b = base[slug];
  f = f || {};
  const en = f.en || {};
  const v = (x, y) => (x ? x : y);
  return {
    titre: v(f.titre, b.titre), p1: v(f.p1, b.p1), p2: v(f.p2, b.p2), p3: v(f.p3, b.p3),
    en: { titre: v(en.titre, b.en.titre), p1: v(en.p1, b.en.p1), p2: v(en.p2, b.en.p2), p3: v(en.p3, b.en.p3) },
    photos: f.photos && f.photos.length >= LIMITES.minPhotos ? f.photos : b.photos,
  };
}

// ── Le balisage, comme build-chambres.py l'ecrit ───────────────────────────
/* Une photo : ses jeux de variantes, comme _chrome.py (_variantes). */
function infos(p, catalogue) {
  if (p.nom) {
    const c = catalogue[p.nom];
    return c ? { local: true, nom: p.nom, w: c.w, h: c.h, jpg: c.jpg, webp: c.webp,
      src: 'img/opt/' + p.nom + '.jpg' } : null;
  }
  const b = p.blob;
  return { local: false, w: b.w, h: b.h, jpg: b.jpg, webp: [], src: b.jpg[b.jpg.length - 1][1] };
}
const jeu = (v) => v.map(([w, u]) => u + ' ' + w + 'w').join(', ');

/** <picture> d'une photo. `attrs` : les attributs de l'<img> apres src (Python : avant/apres). */
function picture(i, sizes, avant, apres) {
  const src = i.webp.length >= 2
    ? '<source srcset="' + jeu(i.webp) + '" sizes="' + sizes + '" type="image/webp">'
    : i.local ? '<source srcset="img/opt/' + i.nom + '.webp" type="image/webp">' : '';
  const img = '<img width="' + i.w + '" height="' + i.h + '"' + avant + 'src="' + i.src + '"'
    + (i.jpg.length >= 2 ? ' srcset="' + jeu(i.jpg) + '" sizes="' + sizes + '"' : '') + apres;
  return { source: src, img };
}

/** Les blocs <!--F:…--> d'une fiche. `f` : la fiche complete. */
function blocs(slug, f, { base, photos: catalogue } = donnees()) {
  const b = base[slug];
  const ph = f.photos.map((p) => ({ p, i: infos(p, catalogue) })).filter((x) => x.i);
  const n = ph.length;
  const reste = n - 3;
  const [forme, nGal] = reste >= 5 ? ['mosa', 5] : reste >= 2 ? ['rang', reste] : ['vide', 0];

  /* La largeur declaree, photo par photo, comme le dictionnaire `mosa` de
     build-chambres.py : les dernieres cles l'emportent, et la photo
     d'ouverture, hors du dictionnaire, vaut 100vw. */
  const tailles = new Map();
  ph.slice(3).forEach((x) => tailles.set(cle(x.p), S_QUART));
  if (forme === 'mosa') tailles.set(cle(ph[3].p), S_GRAND);
  tailles.set(cle(ph[1].p), S_DUO_G);
  tailles.set(cle(ph[2].p), S_DUO_P);
  const tete = cle(ph[0].p);
  const sizesDe = (p) => tailles.get(cle(p)) || (cle(p) === tete ? SIZES_HERO : SIZES_DEFAUT);

  const alt = (x) => echappe(x.p.alt);
  const vphFr = 'Voir les ' + n + ' photos';
  const vphEnBase = 'See all ' + b.photos.length + ' photos';
  const vphEn = 'See all ' + n + ' photos';
  const dataEn = (v, ref) => (v !== ref ? ' data-en="' + echappe(v) + '"' : '');

  const h = picture(ph[0].i, sizesDe(ph[0].p), ' loading="eager" fetchpriority="high" ', ' alt="' + alt(ph[0]) + '">');
  const hero = '<picture>' + h.source + '\n    ' + h.img + '</picture>';
  const vph = '<span data-t="vph"' + dataEn(vphEn, vphEnBase) + '>' + vphFr + '</span>';

  const g1 = picture(ph[1].i, sizesDe(ph[1].p), ' class="g" loading="lazy" ', ' alt="' + alt(ph[1]) + '" data-lb="1">');
  const g2 = picture(ph[2].i, sizesDe(ph[2].p), ' class="p" loading="lazy" ', ' alt="' + alt(ph[2]) + '" data-lb="2">');
  const duo = '\n    <picture>' + g1.source + '\n      ' + g1.img + '</picture>\n    <picture>' + g2.source
    + '\n      ' + g2.img + '</picture>\n  ';

  const enB = b.en, en = f.en;
  const t = (k, fr) => echappeTexte(fr, b[k]);
  const recit = '<h2 data-t="ttl"' + dataEn(en.titre, enB.titre) + '>' + t('titre', f.titre) + '</h2>\n'
    + '    <p data-t="pa1"' + dataEn(en.p1, enB.p1) + '>' + t('p1', f.p1) + '</p>\n'
    + '    <p data-t="pa2"' + dataEn(en.p2, enB.p2) + '>' + t('p2', f.p2) + '</p>\n'
    + '    <p data-t="pa3"' + dataEn(en.p3, enB.p3) + '>' + t('p3', f.p3) + '</p>';

  const g = [];
  if (forme !== 'vide') {
    g.push('\n<section class="wrap fgal-tete reveal">\n  <span class="eyebrow" data-t="eim">En images</span>\n  <h2 data-t="him">'
      + (b.suite ? 'Un tour de la suite' : 'Un tour de la chambre') + '</h2>\n</section>');
  }
  g.push('\n<div class="wrap">\n  <div class="fgal ' + forme + '" id="gl" style="--n:' + nGal + '">');
  ph.forEach((x, i) => {
    const hors = i < 3 || i >= 3 + nGal;
    const cl = hors ? ' class="hors"' : (forme === 'mosa' && i === 3 ? ' class="grand"' : '');
    const plein = x.i.local ? 'img/opt/' + x.i.nom + '.jpg' : x.i.src;
    const q = picture(x.i, sizesDe(x.p), ' loading="lazy" ', ' data-full="' + plein + '" alt="' + alt(x) + '">');
    g.push('    <figure' + cl + '><picture>' + q.source + '\n      ' + q.img + '</picture></figure>');
  });
  g.push('  </div>\n</div>\n');
  if (forme !== 'vide') {
    g.push('<div class="wrap fgal-bas"><button type="button" class="btn voir-photos" data-t="vph"'
      + dataEn(vphEn, vphEnBase) + '>' + vphFr + '</button></div>\n');
  }
  const galerie = '\n' + g.join('\n') + '\n';

  const p0 = ph[0].i;
  const preload = p0.local
    ? '<link rel="preload" as="image" href="img/opt/' + p0.nom + '.webp" type="image/webp">'
    : '<link rel="preload" as="image" href="' + p0.src + '">';

  return { hero, vph, recit, duo, galerie, preload };
}

/* Une photo, reconnue a son nom ou a son adresse. */
const cle = (p) => (p.nom ? 'n:' + p.nom : 'b:' + p.blob.jpg[p.blob.jpg.length - 1][1]);

/* Le texte d'origine est du HTML du generateur (deja sur) ; un texte saisi
   dans l'onglet est du texte brut, a echapper. */
const echappeTexte = (v, origine) => (v === origine ? v : echappe(v));

/** Reecrit les blocs de `html`. Rend { html, poses }. */
function appliquerPage(html, slug, fiche, d = donnees()) {
  if (!d.base[slug]) return { html, poses: [] };
  const b = blocs(slug, complete(slug, fiche, d.base), d);
  const poses = [];
  let out = html;
  for (const [nom, val] of Object.entries(b)) {
    const re = new RegExp('(<!--F:' + nom + '-->)[\\s\\S]*?(<!--/F:' + nom + '-->)', 'g');
    let vu = false;
    out = out.replace(re, (m, a, z) => { vu = true; return a + val + z; });
    if (vu) poses.push(nom);
  }
  return { html: out, poses };
}

// ── Les cartes de chambres de l'accueil ──────────────────────────────────
/* Le <picture> d'une carte, comme build-index.py l'ecrit (gabarit, puis
   dimensionner et responsive avec SIZES_CARTES). `photo` : la photo
   choisie, ou null pour celle d'origine. */
function blocCarte(slug, photo, d = donnees()) {
  const c = (d.cartes && d.cartes.cartes || {})[slug];
  if (!c) return null;
  const p = photo || { nom: c.nom, alt: c.alt };
  const i = infos(p, d.photos);
  if (!i) return null;
  const q = picture(i, d.cartes.sizes, ' loading="lazy" ', ' alt="' + echappe(p.alt) + '">');
  return '<picture>' + (q.source ? '\n        ' + q.source : '') + '\n        ' + q.img + '</picture>';
}

/** Reecrit les cartes de l'accueil d'apres les fiches publiees. Rend { html, poses }. */
function appliquerAccueil(html, fiches, d = donnees()) {
  const poses = [];
  const out = html.replace(/(<!--C:([a-z-]+)-->)[\s\S]*?(<!--\/C:\2-->)/g, (m, a, slug, z) => {
    const f = (fiches || {})[slug];
    const v = blocCarte(slug, f && f.carte ? f.carte : null, d);
    if (v === null) return m;
    if (f && f.carte) poses.push(slug);
    return a + v + z;
  });
  return { html: out, poses };
}

/* Les cartes de la page Chambres & Suites (build-chambres-index.py) : la
   meme photo que la carte de l'accueil quand la fiche en choisit une. */
function blocCarteListe(slug, photo, d = donnees()) {
  const L = d.liste || {};
  const c = (L.cartes || {})[slug];
  if (!c) return null;
  const p = photo || { nom: c.nom, alt: c.alt };
  const i = infos(p, d.photos);
  if (!i) return null;
  const q = picture(i, p.nom && p.nom === L.hero ? L.sizes_hero : L.sizes, ' loading="lazy" ', ' alt="' + echappe(p.alt) + '">');
  return '<picture>' + q.source + '\n          ' + q.img + '</picture>';
}

function appliquerListe(html, fiches, d = donnees()) {
  const poses = [];
  const out = html.replace(/(<!--K:([a-z-]+)-->)[\s\S]*?(<!--\/K:\2-->)/g, (m, a, slug, z) => {
    const f = (fiches || {})[slug];
    const v = blocCarteListe(slug, f && f.carte ? f.carte : null, d);
    if (v === null) return m;
    if (f && f.carte) poses.push(slug);
    return a + v + z;
  });
  return { html: out, poses };
}

// ── Brouillons et publications (d.fiches) ──────────────────────────────────
const empreinte = (x) => JSON.stringify(x || null);
function derniere(fiches) {
  const l = (fiches && fiches.publications) || [];
  return l.length ? l[l.length - 1] : null;
}
/** Les fiches dont le brouillon differe de la derniere publication. */
function enAttente(fiches) {
  const br = (fiches && fiches.brouillons) || {};
  const pub = (derniere(fiches) || {}).fiches || {};
  const ids = new Set(Object.keys(br).concat(Object.keys(pub)));
  return [...ids].filter((s) => empreinte(br[s]) !== empreinte(pub[s])).sort();
}
function instantane(fiches) { return { fiches: structuredClone((fiches && fiches.brouillons) || {}) }; }
function ajouterPublication(fiches, pub) {
  fiches.publications = (fiches.publications || []).concat(pub).slice(-MAX_PUBLICATIONS);
  return pub;
}

module.exports = { LIMITES, nettoyerFiche, complete, blocs, appliquerPage, blocCarte, appliquerAccueil, blocCarteListe, appliquerListe, donnees, enAttente,
  instantane, ajouterPublication, derniere, BLOB };
