// Assemble la maquette 3D en un seul fichier, qui s'ouvre sans connexion :
// Three.js et les photos du site y sont inclus.
//
//   node maquettes/site-3d/assembler.mjs <chemin de three.module.min.js>
//
// Produit maquettes/site-3d/evannath-3d.html. Rien ici ne part en ligne :
// le dossier maquettes/ est hors de site/, que Vercel publie.
import fs from 'node:fs';
import path from 'node:path';

const ici = path.dirname(new URL(import.meta.url).pathname);
const opt = path.join(ici, '..', '..', 'site', 'img', 'opt');
const three = fs.readFileSync(process.argv[2], 'utf8');
if (three.includes('</script')) throw new Error('three contient </script : inclusion impossible telle quelle');

// La plus petite variante JPEG au moins aussi large que voulu.
function photo(nom, largeur) {
  const essais = [`${nom}-${largeur}.jpg`, `${nom}-1024.jpg`, `${nom}-640.jpg`, `${nom}.jpg`];
  const f = essais.map((e) => path.join(opt, e)).find((p) => fs.existsSync(p));
  return 'data:image/jpeg;base64,' + fs.readFileSync(f).toString('base64');
}
const photos = {};
for (const n of ['r-standard', 'r-dbal1', 'r-dsup6', 'r-anglaise7', 'r-mezz2', 'r-mezzanine', 'sa-main']) photos[n] = photo(n, 640);
for (const n of ['gal-lag-nuit', 'gal-spa-couchant']) photos[n] = photo(n, 1024);

const html = fs.readFileSync(path.join(ici, 'source.html'), 'utf8')
  .replace('/*THREE*/', () => three)
  .replace('/*PHOTOS*/{}', () => JSON.stringify(photos));
const sortie = path.join(ici, 'evannath-3d.html');
fs.writeFileSync(sortie, html);
console.log(sortie, Math.round(html.length / 1024) + ' Ko');
