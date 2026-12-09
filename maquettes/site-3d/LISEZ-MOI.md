# Evannath en relief — maquette 3D (non publiée)

Une proposition, **hors du site** : le dossier `maquettes/` n'est pas dans
`site/`, que Vercel publie. Rien ici ne part en ligne.

**Ouvrir** : double-cliquer sur `evannath-3d.html` (Chrome, Edge, Safari ou
Firefox récents). Le fichier contient tout — la 3D et les photos — et
s'ouvre sans connexion. Avec une connexion, il charge en plus les polices du
site (Marcellus, Karla).

**Le parcours**, au défilement, du coucher du soleil à la nuit :

1. **Arrivée** — le domaine vu de la lagune, le soleil couchant sur l'eau.
2. **Le domaine** — vu du ciel : l'hôtel, la piscine, les palmiers, la
   paillote sur pilotis.
3. **Les chambres** — les sept catégories en photos flottantes ; au survol,
   le nom et le prix ; au clic, la fiche sur le site.
4. **La table** — la paillote, la photo du restaurant.
5. **Le spa** — la photo du bassin.
6. **La nuit** — les fenêtres s'allument une à une, les lanternes de la
   paillote, les lucioles, les étoiles.

Le menu du haut saute d'une étape à l'autre. Si le navigateur n'affiche pas
la 3D, la page montre simplement les photos des chambres. Les personnes qui
ont demandé « moins d'animations » à leur système ont une caméra immobile.

**Fichiers** : `source.html` (la page, lisible), `assembler.mjs` (inclut
Three.js 0.160 et les photos de `site/img/opt` dans `evannath-3d.html`) :

    node maquettes/site-3d/assembler.mjs <chemin>/three/build/three.module.min.js

Le domaine est une **évocation**, pas un relevé : formes simplifiées,
proportions et emplacements inventés. À ne pas présenter comme le plan réel
de l'hôtel.
