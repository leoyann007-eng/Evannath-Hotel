// Le classeur Excel fabrique dans le navigateur (site/admin/xlsx.js).
// Lance depuis la racine du depot :  node tests/xlsx.test.mjs
//
// On charge le script tel que l'administration le charge (un script classique),
// on fabrique un classeur, puis on relit l'archive a la main : signatures,
// sommes de controle (comparees a zlib), fichiers attendus, cellules.

import fs from 'node:fs';
import vm from 'node:vm';
import zlib from 'node:zlib';
import path from 'node:path';

let ok = 0, ko = 0;
function verifie(nom, condition, detail) {
  if (condition) { ok++; console.log('  ok     ', nom); }
  else { ko++; console.log('  ECHEC  ', nom, detail === undefined ? '' : JSON.stringify(detail).slice(0, 300)); }
}

const ici = path.dirname(new URL(import.meta.url).pathname);
const ctx = { TextEncoder, Blob, Uint8Array, Uint32Array, Date, Number, String, Math, Array, Object, isNaN, URL };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(ici, '..', 'site', 'admin', 'xlsx.js'), 'utf8')
  + '\nthis.xlsxClasseur = xlsxClasseur; this.xlsxCrc32 = xlsxCrc32;', ctx);

const o = new TextEncoder().encode('Hôtel Evannath, Assinie');
verifie('CRC32 identique a zlib', ctx.xlsxCrc32(o) === zlib.crc32(o));

const blob = ctx.xlsxClasseur({
  feuille: 'Demandes',
  colonnes: [{ titre: 'Nom' }, { titre: 'Reçue le', type: 'date' }, { titre: 'Montant', type: 'nombre' }, { titre: 'Tél.' }],
  lignes: [['Awa & <Koné> "test"\u0001', '2026-12-01T10:00:00Z', 500000, '0708091011'],
    ['Yao', 'pas une date', 'pas un nombre', '']],
});
const z = Buffer.from(await blob.arrayBuffer());

/* Relire l'archive : chaque en-tete local, son nom, son contenu. */
const fichiers = {};
let p = 0, crcJustes = true;
while (z.readUInt32LE(p) === 0x04034b50) {
  const crc = z.readUInt32LE(p + 14), taille = z.readUInt32LE(p + 18), ln = z.readUInt16LE(p + 26), le = z.readUInt16LE(p + 28);
  const nom = z.subarray(p + 30, p + 30 + ln).toString('utf8');
  const contenu = z.subarray(p + 30 + ln + le, p + 30 + ln + le + taille);
  if (zlib.crc32(contenu) !== crc) crcJustes = false;
  fichiers[nom] = contenu.toString('utf8');
  p += 30 + ln + le + taille;
}
verifie('six fichiers dans l archive', Object.keys(fichiers).length === 6, Object.keys(fichiers));
verifie('les sommes de controle sont justes', crcJustes);
verifie('le repertoire central suit', z.readUInt32LE(p) === 0x02014b50);
verifie('et la fin d archive', z.readUInt32LE(z.length - 22) === 0x06054b50 && z.readUInt16LE(z.length - 12) === 6);
const f = fichiers['xl/worksheets/sheet1.xml'] || '';
verifie('le texte est echappe, les caracteres interdits retires', f.includes('Awa &amp; &lt;Koné&gt; &quot;test&quot;</t>'));
verifie('une date devient un numero de serie au format date', /<c r="B2" s="2"><v>46357\.\d+<\/v><\/c>/.test(f), f.match(/<c r="B2"[^/]*/));
verifie('un montant devient un nombre', f.includes('<c r="C2" s="3"><v>500000</v></c>'));
verifie('un telephone reste du texte (le 0 reste)', f.includes('<t xml:space="preserve">0708091011</t>'));
verifie('ce qui n est ni date ni nombre reste du texte', f.includes('pas une date') && f.includes('pas un nombre'));
verifie('en-tete fige et filtre', f.includes('state="frozen"') && f.includes('<autoFilter ref="A1:D3"/>'));
verifie('le classeur nomme sa feuille', (fichiers['xl/workbook.xml'] || '').includes('<sheet name="Demandes"'));

console.log(`\n${ok} verifications passees, ${ko} en echec`);
process.exit(ko ? 1 : 0);
