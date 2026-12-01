// Les fiches des chambres modifiees depuis l'administration (site/api/_fiches.js).
// Lance depuis la racine du depot :  node tests/fiches.test.mjs
//
// CE QUI SE JOUE ICI.
//   1. SANS MODIFICATION, LA PAGE NE BOUGE PAS D'UN OCTET : le balisage reecrit
//      au deploiement est exactement celui de build-chambres.py, fiche par fiche.
//   2. UNE MODIFICATION ARRIVE AU BON ENDROIT : ouverture, photos du recit,
//      galerie (forme selon le nombre), textes, traduction anglaise, compte.
//   3. RIEN DE DANGEREUX NE PASSE : texte echappe, photo inconnue ou adresse
//      etrangere refusees, au moins trois photos, une description chacune.
//   4. L'ETAPE DE DEPLOIEMENT pose la publication dans une copie du site.

import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const require = createRequire(import.meta.url);
const SITE = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'site');
const F = require('../site/api/_fiches.js');
const d = F.donnees(SITE);

let ok = 0, ko = 0;
function verifie(nom, condition, detail) {
  if (condition) { ok++; console.log('  ok     ', nom); }
  else { ko++; console.log('  ECHEC  ', nom, detail === undefined ? '' : JSON.stringify(detail).slice(0, 400)); }
}
const page = (slug) => fs.readFileSync(path.join(SITE, slug + '.html'), 'utf8');

// ── 1. L'identite ────────────────────────────────────────────────────────
const slugs = Object.keys(d.base);
verifie('les sept fiches sont decrites', slugs.length === 7, slugs);
for (const s of slugs) {
  const h = page(s);
  const r = F.appliquerPage(h, s, null, d);
  verifie(s + ' : sans modification, la page est identique', r.html === h);
  verifie(s + ' : les six reperes sont la', r.poses.length === 6, r.poses);
  const r2 = F.appliquerPage(h, s, F.nettoyerFiche(s, { ...d.base[s] }, d).objet, d);
  verifie(s + ' : la fiche d origine renvoyee telle quelle aussi', r2.html === h);
}

// ── 2. Une modification ──────────────────────────────────────────────────
const S = 'deluxe-superieure';
const b = d.base[S];
const blob = { w: 1600, h: 1067, jpg: [[640, 'https://abc123.public.blob.vercel-storage.com/evannath/chambres/1-x.jpg'],
  [1024, 'https://abc123.public.blob.vercel-storage.com/evannath/chambres/2-x.jpg'],
  [1600, 'https://abc123.public.blob.vercel-storage.com/evannath/chambres/3-x.jpg']] };
const entree = {
  titre: 'Un nouveau titre & <b>gras</b>', p1: 'Premier.', p2: '', p3: b.p3,
  en: { titre: 'A new title', p1: '', p2: '', p3: '' },
  photos: [{ blob, alt: 'La nouvelle "vue"' }, ...b.photos.slice(0, 2), b.photos[3]],
};
const n = F.nettoyerFiche(S, entree, d);
verifie('une fiche correcte passe', n.manque.length === 0, n);
const h = F.appliquerPage(page(S), S, n.objet, d).html;
verifie('l ouverture est la photo deposee, en srcset', /<!--F:hero--><picture>\n    <img width="1600" height="1067" loading="eager" fetchpriority="high" src="https:\/\/abc123[^"]+3-x\.jpg" srcset="[^"]+1-x\.jpg 640w, [^"]+2-x\.jpg 1024w, [^"]+3-x\.jpg 1600w" sizes="100vw" alt="La nouvelle &quot;vue&quot;">/.test(h));
verifie('… et le prechargement la suit', /<!--F:preload--><link rel="preload" as="image" href="https:\/\/abc123[^"]+3-x\.jpg"><!--\/F:preload-->/.test(h));
verifie('le titre est echappe', h.includes('Un nouveau titre &amp; &lt;b&gt;gras&lt;/b&gt;'));
verifie('… avec sa traduction en data-en', /<h2 data-t="ttl" data-en="A new title">/.test(h));
verifie('un paragraphe vide reprend l origine', h.includes('<p data-t="pa2">' + b.p2 + '</p>'));
verifie('le compte des photos suit (4)', h.includes('Voir les 4 photos') && h.includes('data-en="See all 4 photos"'));
verifie('quatre photos : une seule en galerie… donc pas de galerie (forme vide)', /class="fgal vide" id="gl" style="--n:0"/.test(h)
  && !h.includes('class="wrap fgal-tete'));
const huit = F.nettoyerFiche(S, { photos: d.base['suite-anglaise'].photos.slice(0, 9) }, d).objet;
const h8 = F.appliquerPage(page(S), S, huit, d).html;
verifie('neuf photos : la mosaique de cinq', /class="fgal mosa" id="gl" style="--n:5"/.test(h8)
  && (h8.match(/<figure class="grand">/g) || []).length === 1);
verifie('… et toutes au diaporama', (h8.match(/<figure/g) || []).length === 9);
verifie('… les photos du site gardent leurs variantes WebP', /<source srcset="img\/opt\/r-anglaise7-640\.webp 640w/.test(h8));

// ── 2 bis. La carte de l'accueil ──────────────────────────────────────────
const accueil = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');
verifie('accueil : sans carte choisie, la page est identique', F.appliquerAccueil(accueil, {}, d).html === accueil);
verifie('… les sept cartes sont reperees', (accueil.match(/<!--C:[a-z-]+-->/g) || []).length === 7);
const avecCarte = F.nettoyerFiche(S, { photos: b.photos, carte: { nom: 'r-dsup2', alt: 'La salle à manger' } }, d);
verifie('une carte choisie passe', avecCarte.manque.length === 0 && avecCarte.objet.carte.nom === 'r-dsup2', avecCarte);
const ha = F.appliquerAccueil(accueil, { [S]: avecCarte.objet }, d);
const bloc = ha.html.match(/<!--C:deluxe-superieure-->([\s\S]*?)<!--\/C:deluxe-superieure-->/)[1];
verifie('… la carte de l accueil prend la photo, avec ses variantes et sa largeur', /src="img\/opt\/r-dsup2\.jpg" srcset="img\/opt\/r-dsup2-640\.jpg 640w/.test(bloc)
  && bloc.includes('alt="La salle à manger"') && bloc.includes('(max-width:720px) calc(100vw - 48px)') && JSON.stringify(ha.poses) === JSON.stringify([S]));
verifie('… les autres cartes ne bougent pas', ha.html.replace(bloc, '') === accueil.replace(accueil.match(/<!--C:deluxe-superieure-->([\s\S]*?)<!--\/C:deluxe-superieure-->/)[1], ''));
verifie('… une photo deposee aussi', /src="https:\/\/abc123[^"]+3-x\.jpg"/.test(F.appliquerAccueil(accueil, { [S]: { carte: { blob, alt: 'x' } } }, d).html));
const liste = fs.readFileSync(path.join(SITE, 'chambres.html'), 'utf8');
verifie('page Chambres & Suites : sans carte choisie, identique', F.appliquerListe(liste, {}, d).html === liste);
verifie('… les sept cartes sont reperees', (liste.match(/<!--K:[a-z-]+-->/g) || []).length === 7);
const hl = F.appliquerListe(liste, { [S]: avecCarte.objet }, d);
const blocL = hl.html.match(/<!--K:deluxe-superieure-->([\s\S]*?)<!--\/K:deluxe-superieure-->/)[1];
verifie('… la carte choisie s y pose aussi', /src="img\/opt\/r-dsup2\.jpg"/.test(blocL) && blocL.includes('alt="La salle à manger"')
  && JSON.stringify(hl.poses) === JSON.stringify([S]));
verifie('une carte sans description est refusee', F.nettoyerFiche(S, { photos: b.photos, carte: { nom: 'r-dsup2', alt: '' } }, d).manque.includes('carte'));
verifie('une carte inconnue est refusee', F.nettoyerFiche(S, { photos: b.photos, carte: { nom: 'inconnue', alt: 'x' } }, d).manque.includes('carte'));

// ── 3. Ce qui est refuse ─────────────────────────────────────────────────
const refus = (nom, e, champ) => {
  const r = F.nettoyerFiche(S, e, d);
  verifie(nom, r.objet === null && r.manque.includes(champ), r);
};
refus('deux photos seulement', { photos: b.photos.slice(0, 2) }, 'photos');
refus('une photo sans description', { photos: [{ nom: 'r-dsup6', alt: '' }, ...b.photos.slice(1, 3)] }, 'photos');
refus('une photo inconnue', { photos: [{ nom: 'nexiste-pas', alt: 'x' }, ...b.photos.slice(1, 3)] }, 'photos');
refus('une adresse hors de Vercel Blob', { photos: [{ blob: { ...blob, jpg: [[1600, 'https://exemple.com/x.jpg']] }, alt: 'x' }, ...b.photos.slice(1, 3)] }, 'photos');
refus('une adresse javascript:', { photos: [{ blob: { ...blob, jpg: [[1600, 'javascript:alert(1)']] }, alt: 'x' }, ...b.photos.slice(1, 3)] }, 'photos');
refus('vingt et une photos', { photos: Array(21).fill(b.photos[0]) }, 'photos');
verifie('une fiche inconnue (slug)', F.nettoyerFiche('chambre-inventee', {}, d).manque.includes('fiche'));
verifie('un texte trop long est coupe', F.nettoyerFiche(S, { p1: 'x'.repeat(5000), photos: b.photos }, d).objet.p1.length === F.LIMITES.p);

// ── 4. Brouillons, publications ──────────────────────────────────────────
const doc = { brouillons: { [S]: n.objet } };
verifie('un brouillon attend', JSON.stringify(F.enAttente(doc)) === JSON.stringify([S]));
F.ajouterPublication(doc, { id: '1', t: 't', par: 'p', ...F.instantane(doc) });
verifie('publie : plus rien n attend', F.enAttente(doc).length === 0);
delete doc.brouillons[S];
verifie('brouillon efface apres publication : le retour a l origine attend', JSON.stringify(F.enAttente(doc)) === JSON.stringify([S]));

// ── 5. L'etape de deploiement ────────────────────────────────────────────
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fiches-'));
fs.mkdirSync(path.join(tmp, 'donnees'));
for (const f of ['fiches-base.json', 'photos.json', 'cartes-base.json', 'cartes-liste.json']) fs.copyFileSync(path.join(SITE, 'donnees', f), path.join(tmp, 'donnees', f));
for (const s of slugs.concat('index', 'chambres')) fs.copyFileSync(path.join(SITE, s + '.html'), path.join(tmp, s + '.html'));
const pub = path.join(tmp, 'pub.json');
fs.writeFileSync(pub, JSON.stringify({ id: 'x', t: '2026-12-01T00:00:00Z', par: 'Test', fiches: { [S]: { ...n.objet, carte: avecCarte.objet.carte } } }));
const sortie = execFileSync('node', [path.join(SITE, 'api', '_seo_appliquer.js'), '--dossier', tmp, '--fiches', pub], { encoding: 'utf8' });
verifie('le deploiement pose la fiche', fs.readFileSync(path.join(tmp, S + '.html'), 'utf8') === h, sortie);
verifie('… et celle de la page Chambres & Suites', fs.readFileSync(path.join(tmp, 'chambres.html'), 'utf8') === hl.html);
verifie('… et la carte de l accueil', fs.readFileSync(path.join(tmp, 'index.html'), 'utf8') === ha.html, sortie);
verifie('… et ne touche pas les autres', fs.readFileSync(path.join(tmp, 'suite-arabe.html'), 'utf8') === page('suite-arabe'));
verifie('… il le note', JSON.parse(fs.readFileSync(path.join(tmp, 'fiches-publication.json'), 'utf8')).id === 'x');
fs.rmSync(tmp, { recursive: true, force: true });

console.log(`\n${ok} verifications passees, ${ko} en echec`);
process.exit(ko ? 1 : 0);
