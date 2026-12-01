# -*- coding: utf-8 -*-
"""Genere chambres.html : la page mere des sept categories.

Elle manquait. « Chambres & Suites » pointait vers une ancre de l'accueil, donc
rien ne pouvait se positionner sur « hotel Assinie chambres » — la requete la
plus evidente du metier. Les sept fiches existaient sans page parente.

Contient un comparateur : filtres par famille, tri par tarif ou par capacite,
et un tableau recapitulatif des sept categories cote a cote.
"""
import io
import _schema
from _chambres import CHAMBRES, FAMILLE
from _chambres_en import EN as CH_EN
from _chrome import REMISE_JS, REMISE_CSS, page, header, drawer, FOOTER, NAV_JS, LANG_JS, EN_NAV, SITE, medaillon, PAGNE_CSS, PAGNE_JS


def fmt(n):
    return '{:,}'.format(n).replace(',', ' ')


FAM_NOM = {'chambre': 'Chambre', 'suite': 'Suite', 'famille': 'Famille'}
FAM_EN = {'chambre': 'Room', 'suite': 'Suite', 'famille': 'Family'}
# Le resume d'une carte : la premiere phrase du texte de la fiche.
resume_de = lambda p1: p1.split('. ')[0].rstrip('.') + '.'
# Les textes anglais propres a cette page (cartes, comparateur) : la fiche
# de chaque chambre les tient deja dans _chambres_en.py.
EN_CARTES = ''

CSS = REMISE_CSS + """
/* Une promotion en cours se signale sur la carte de la chambre visee.
   Le badge est pose apres coup, en JavaScript : la page est statique, la
   promotion ne l est pas. */
.card .ph{position:relative}
.card .promo{position:absolute;top:12px;right:12px;z-index:2;
  padding:5px 11px;font-size:12px;font-weight:700;letter-spacing:.04em;
  background:var(--bronze-2);color:var(--bark)}

/* L'en-tete est fixe : le hero doit lui reserver sa hauteur, comme le font
   les pages sans hero avec leur padding de 150px. Sans cela, sur un ecran
   court, le contenu aligne en bas remonte et passe sous l'en-tete. */
.hero{position:relative;min-height:56vh;display:flex;align-items:flex-end;overflow:hidden;padding-top:150px}
.hero>picture img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.hero::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(23,16,10,.78),rgba(23,16,10,.42) 46%,rgba(23,16,10,.97))}
.hero .in{position:relative;z-index:3;width:100%;padding-bottom:48px}
.hero h1{margin:12px 0 16px}
.hero p{max-width:56ch}

section{padding:88px 0}

/* barre de tri */
.bar{display:flex;justify-content:space-between;align-items:center;gap:24px;flex-wrap:wrap;
  padding:20px 0;border-block:1px solid var(--line);
  background:rgba(251,247,240,.96);backdrop-filter:blur(12px)}
.grp{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
/* Signature textile — touche 5 sur 5. Le medaillon se pose SUR le filet
   bas de la barre de filtres, legerement en dessous : son centre a 12 px
   sous le trait, donc son haut a 8 px au-dessus. Il ne touche ni les
   boutons, ni le compteur, qui sont dans la barre au-dessus.

   Le fond --bark derriere lui COUPE le filet de la page, et le medaillon
   le redessine lui-meme : ses deux traits reprennent la ligne de part et
   d'autre du losange. Sans ce fond, le filet traverserait le motif. */
.pagne-filtres{width:360px;max-width:100%;height:40px;margin:-8px auto 0;
  position:relative;z-index:1;background:var(--bark);color:#A88560}
.grp b{font-size:9.5px;letter-spacing:.22em;text-transform:uppercase;color:var(--muted);font-weight:700;margin-right:6px}
.chip{background:none;border:1px solid var(--line);color:var(--muted);font:600 11px/1 var(--f-body);
  letter-spacing:.14em;text-transform:uppercase;padding:11px 16px;cursor:pointer;transition:.3s;font-family:var(--f-body)}
.chip:hover{border-color:var(--bronze);color:var(--bronze-2)}
.chip.on{background:var(--bronze);border-color:var(--bronze);color:var(--bark)}
.compte{font-size:12.5px;color:var(--muted)}

/* cartes */
.rooms{display:grid;grid-template-columns:repeat(3,1fr);gap:30px;margin-top:48px}
.card{background:var(--bark-2);border:1px solid transparent;display:flex;flex-direction:column;
  transition:.5s cubic-bezier(.2,.8,.2,1)}
.card:hover{border-color:var(--line);transform:translateY(-4px)}
.card .ph{position:relative;aspect-ratio:4/3;overflow:hidden;background:var(--bark-3)}
/* 06 · Les cartes au survol. La photo s'approche en 1,4 s et un filet or
   se trace sous le titre, de gauche a droite, en .9 s — timings de la
   maquette « Motion design I ».

   Sous (hover:hover) seulement : sur un ecran tactile le « survol » est un
   effleurement qui reste colle apres le doigt, et la carte suivante
   s'ouvrirait avec la photo de la precedente encore agrandie.

   Le filet est POSE en absolu, dans la marge du titre : present sur toutes
   les cartes a l'echelle zero, il ne pousse rien. Un bloc ajoute sous le
   titre aurait decale le texte de toutes les cartes de 9 px. */
.card .ph img{width:100%;height:100%;object-fit:cover}
.card h2{position:relative}
.card h2::after{content:"";position:absolute;left:0;bottom:-5px;width:120px;height:1px;
  background:#A88560;transform:scaleX(0);transform-origin:left}
@media(hover:hover){
  .card .ph img{transition:transform 1.4s var(--ease-out)}
  .card:hover .ph img{transform:scale(1.05)}
  .card h2::after{transition:transform .9s var(--ease-out)}
  .card:hover h2::after{transform:scaleX(1)}
}
.card .tag{position:absolute;top:14px;left:14px;background:var(--bronze);color:var(--bark);
  font-size:9px;letter-spacing:.18em;text-transform:uppercase;font-weight:700;padding:7px 11px}
.card .tx{padding:26px 24px 28px;display:flex;flex-direction:column;flex:1}
.card h2{font-size:1.32rem;margin-bottom:7px;font-weight:400}
.card .meta{font-size:12.5px;color:var(--muted);margin-bottom:14px}
.card p{font-size:13.5px;color:var(--muted);flex:1}
.card .bas{display:flex;justify-content:space-between;align-items:flex-end;gap:14px;
  margin-top:22px;padding-top:18px;border-top:1px solid var(--line-2)}
.card .pr b{display:block;font-family:var(--f-display);font-size:1.6rem;color:var(--bronze);
  line-height:1;font-variant-numeric:tabular-nums;font-weight:400}
.card .pr span{font-size:9.5px;letter-spacing:.16em;text-transform:uppercase;color:var(--muted);font-weight:600}
.card .go{font-size:10px;letter-spacing:.2em;text-transform:uppercase;color:var(--bronze);font-weight:700;white-space:nowrap}
/* Le prix d avant, barre, au-dessus du prix remise. Au-dessus et non a cote :
   les deux nombres cote a cote se lisent comme une fourchette. */
.card .pr .avant{display:block;font-family:var(--f-body);font-size:12.5px;
  margin:0 0 2px;line-height:1}
td.num .avant{margin-right:.5em}
.card:hover .go{color:var(--bronze-2)}
.vide{display:none;text-align:center;color:var(--muted);padding:60px 0;font-style:italic}
.vide.on{display:block}

/* comparateur */
.cmp-sec{background:var(--bark);border-block:1px solid var(--line)}
.cmp-wrap{overflow-x:auto;margin-top:40px;border:1px solid var(--line)}
table{border-collapse:collapse;width:100%;min-width:760px;font-size:14px}
th,td{padding:15px 18px;text-align:left;border-bottom:1px solid var(--line-2)}
thead th{background:var(--bark-3);font-family:var(--f-body);font-size:9.5px;letter-spacing:.2em;
  text-transform:uppercase;color:var(--bronze);font-weight:700;white-space:nowrap}
tbody tr{transition:.3s}
tbody tr:hover{background:rgba(185,138,80,.05)}
tbody th{font-family:var(--f-display);font-size:1.02rem;font-weight:400;color:var(--cream);white-space:nowrap}
tbody th a:hover{color:var(--bronze-2)}
td{color:var(--muted)}
td.num{font-variant-numeric:tabular-nums;color:var(--bronze);white-space:nowrap}
caption{caption-side:bottom;padding:16px 4px 0;font-size:12.5px;color:var(--muted);text-align:left;font-style:italic}
.u{display:none}

/* inclus */
.inc-sec{padding-top:88px;padding-bottom:88px}
.inc{display:grid;grid-template-columns:repeat(4,1fr);gap:1px;background:var(--line);
  border:1px solid var(--line);margin-top:40px}
.inc div{background:var(--bark);padding:26px 22px}
.inc svg{width:21px;height:21px;stroke:var(--bronze);fill:none;stroke-width:1.3;margin-bottom:14px}
.inc b{display:block;font-size:14px;color:var(--cream);font-weight:600;margin-bottom:4px}
.inc span{font-size:12.5px;color:var(--muted)}

.fin{text-align:center;padding-top:88px;padding-bottom:100px;border-top:1px solid var(--line)}
.fin p{max-width:52ch;margin:16px auto 28px;color:var(--muted)}

@media(max-width:1080px){.rooms{grid-template-columns:repeat(2,1fr)}.inc{grid-template-columns:repeat(2,1fr)}}
@media(max-width:720px){
  section{padding:64px 0}
  .rooms{grid-template-columns:minmax(0,1fr);gap:24px}
  /* « Voir la chambre » en majuscules espacees fait 140 px insecables. A
     cote du prix, dans une carte de 255 px, les deux ne tenaient pas. */
  .card .go{white-space:normal}
  .bar{position:static;flex-direction:column;align-items:flex-start;gap:14px}
  .inc{grid-template-columns:1fr}
  /* Le comparateur : 760 px de tableau dans 340 px d'ecran, coupe au
     milieu des colonnes sans rien qui dise qu'il defile. Une fiche par
     categorie : le nom et le tarif en tete, le type et la capacite
     dessous, ce qui la distingue en dernier. */
  .cmp-wrap{overflow:visible}
  table,tbody,tr,th,td,caption{display:block}
  table{min-width:0}
  thead{display:none}
  tbody tr{display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:14px;row-gap:4px;
    padding:16px 18px;border-bottom:1px solid var(--line-2)}
  tbody th,tbody td{padding:0;border:0;white-space:normal}
  tbody th{grid-column:1;grid-row:1}
  td.num{grid-column:2;grid-row:1;align-self:baseline}
  tbody td:nth-of-type(1),tbody td:nth-of-type(2){grid-row:2;font-size:12px;letter-spacing:.06em}
  tbody td:nth-of-type(1){grid-column:1}
  tbody td:nth-of-type(2){grid-column:2;text-align:right}
  tbody td:nth-of-type(3){grid-column:1 / -1;grid-row:3;font-size:13.5px}
  .u{display:inline}
  caption{padding:16px 18px}
}
"""
# Les cinq touches textiles : ce morceau ne part que sur les pages qui
# en portent une.
# Les utilitaires D'ABORD, les placements ensuite : a specificite egale
# c'est la derniere regle qui gagne, et ce sont les placements qui
# doivent gagner. Dans l'autre sens, `.pagne-damas{position:absolute}`
# ecrasait le `position:relative` du placement, et le motif sortait du
# flux — largeur zero, invisible, et le test passait au vert.
CSS = PAGNE_CSS + CSS


INCLUS = [
 ('Petit-déjeuner', "Compris dans toutes les catégories",
  '<path d="M12 3v6M8 21h8M6 12h12l-2 9H8z"/>'),
 ('Navette aéroport', "Offerte, aller et retour",
  '<path d="M2 16l20-7-8 12-2-5-5-2z"/><path d="M4 20h7"/>'),
 ('Wifi', "Gratuit, chambre et espaces communs",
  '<path d="M5 13a10 10 0 0114 0M8.5 16.5a5 5 0 017 0"/><circle cx="12" cy="20" r="1"/>'),
 ('Climatisation', "Dans chaque chambre",
  '<path d="M12 3v18M3 12h18M6 6l12 12M18 6L6 18"/>'),
 ('Piscine &amp; lagune', "Accès libre du lever au coucher",
  '<path d="M3 17c2 1 4-1 6 0s4 1 6 0 4-1 6 0M3 12c2 1 4-1 6 0s4 1 6 0 4-1 6 0"/>'),
 ('Parking', "Gratuit et surveillé",
  '<rect x="3" y="3" width="18" height="18"/><path d="M9 17V7h3.5a3 3 0 010 6H9"/>'),
 ('Réception 24 h/24', "Quelle que soit votre heure d\'arrivée",
  '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
 ('Meilleur tarif garanti', "En réservant en direct ici",
  '<path d="M12 3l2.6 5.6 6.4.9-4.6 4.4 1.1 6.1-5.5-3-5.5 3 1.1-6.1L3 9.5l6.4-.9z"/>'),
]

# ---------------------------------------------------------------------------

b = [header('reserver.html', 'Réserver', 'cta'), drawer('index.html#chambres'), '''
<section class="hero">
  <picture><source srcset="img/opt/sa-main.webp" type="image/webp">
  <img src="img/opt/sa-main.jpg" width="1400" height="933" alt="Le salon d'une suite de l'Hôtel Evannath"></picture>
  <div class="in wrap">
    <nav class="crumb" aria-label="Fil d'Ariane">
      <a href="index.html" data-t="c1">Accueil</a> &nbsp;·&nbsp; <span data-t="c2">Chambres &amp; Suites</span>
    </nav>
    <span class="eyebrow" data-t="eb">Sept catégories · 46 chambres</span>
    <h1 data-t="hh">Où vous allez dormir</h1>
    <p data-t="hp">De la Chambre Standard à la Suite Arabe et ses deux chambres. Chaque catégorie a son décor, sa vue et son tarif affiché en clair — rien ne s'ajoute à l'arrivée.</p>
  </div>
</section>

<section class="wrap" id="liste">
  <div class="bar">
    <div class="grp" role="group" aria-label="Filtrer par type">
      <b data-t="ft">Type</b>
      <button class="chip on" data-f="tout" data-t="f0">Tout voir</button>
      <button class="chip" data-f="chambre" data-t="f1">Chambres</button>
      <button class="chip" data-f="suite" data-t="f2">Suites</button>
      <button class="chip" data-f="famille" data-t="f3">Familles</button>
    </div>
    <div class="grp" role="group" aria-label="Trier">
      <b data-t="tr">Trier</b>
      <button class="chip on" data-s="prix" data-t="t1">Tarif croissant</button>
      <button class="chip" data-s="-prix" data-t="t2">Tarif décroissant</button>
      <button class="chip" data-s="-pax" data-t="t3">Capacité</button>
    </div>
    <span class="compte" id="compte"></span>
  </div>

  ''' + medaillon('carre-large', 'pagne-filtres large') + '''

  <div class="rooms" id="grille">''']

for i, c in enumerate(CHAMBRES):
    ph, alt, _ = c['photos'][0]
    en = CH_EN[c['slug']]
    tag = '<span class="tag" data-t="tg%d">%s</span>' % (i, c['tag']) if c['tag'] else ''
    resume = resume_de(c['p1'])
    EN_CARTES += ('tg%d:"%s",' % (i, en['tag']) if c['tag'] else '') + 'mt%d:"%s",rs%d:"%s",' % (
        i, en['meta'], i, resume_de(en['p1']).replace('"', '\\"'))
    b.append('''    <article class="card" data-slug="%s" data-fam="%s" data-prix="%d" data-pax="%d">
      <a href="%s.html" aria-label="%s — %s FCFA la nuit">
        <div class="ph">%s<!--K:%s--><picture><source srcset="img/opt/%s.webp" type="image/webp">
          <img loading="lazy" src="img/opt/%s.jpg" width="1400" height="933" alt="%s"></picture><!--/K:%s--></div>
      </a>
      <div class="tx">
        <h2><a href="%s.html">%s</a></h2>
        <p class="meta" data-t="mt%d">%s</p>
        <p data-t="rs%d">%s</p>
        <div class="bas">
          <span class="pr"><b data-prix-de="%s">%s</b><span data-t="pn">FCFA · la nuit</span></span>
          <a href="%s.html" class="go" data-t="vc">Voir la chambre &nbsp;&rarr;</a>
        </div>
      </div>
    </article>''' % (c['slug'], FAMILLE[c['slug']], c['prix'], c['pax'],
                     c['slug'], c['nom'], fmt(c['prix']),
                     tag, c['slug'], ph, ph, alt, c['slug'],
                     c['slug'], c['nom'], i, c['meta'], i, resume,
                     c['slug'], fmt(c['prix']), c['slug']))

b.append('''  </div>
  <p class="vide" id="vide" data-t="vd">Aucune catégorie ne correspond à ce filtre.</p>
</section>

<section class="cmp-sec">
  <div class="wrap">
    <span class="eyebrow" data-t="ce">Comparer</span>
    <h2 style="margin-top:14px" data-t="chh">Les sept, côte à côte</h2>
    <div class="cmp-wrap">
      <table>
        <caption data-t="cc">Tarifs par nuit, petit-déjeuner et navette aéroport compris. La taxe de séjour de 1 500 FCFA par personne et par nuit s'ajoute au moment du règlement.</caption>
        <thead><tr>
          <th scope="col" data-t="h1">Catégorie</th><th scope="col" data-t="h2">Type</th>
          <th scope="col" data-t="h3">Personnes</th><th scope="col" data-t="h4">Ce qui la distingue</th>
          <th scope="col" data-t="h5">Tarif / nuit</th>
        </tr></thead>
        <tbody>''')

for c in sorted(CHAMBRES, key=lambda x: x['prix']):
    i = CHAMBRES.index(c)
    fam = FAMILLE[c['slug']]
    b.append('          <tr data-slug="%s" data-prix="%d">'
             '<th scope="row"><a href="%s.html">%s</a></th>'
             '<td data-t="fy-%s">%s</td><td>%d<span class="u" data-t="pers"> pers.</span></td><td data-t="md%d">%s</td><td class="num"><span data-prix-de="%s">%s</span> F</td></tr>'
             % (c['slug'], c['prix'], c['slug'], c['nom'],
                fam, FAM_NOM[fam], c['pax'],
                i, c['meta'].split('·')[-1].strip(), c['slug'], fmt(c['prix'])))
    EN_CARTES += 'md%d:"%s",' % (i, CH_EN[c['slug']]['meta'].split('·')[-1].strip())

b.append('''        </tbody>
      </table>
    </div>
  </div>
</section>

<section class="inc-sec wrap">
  <span class="eyebrow" data-t="ie">Dans toutes les catégories</span>
  <h2 style="margin-top:14px" data-t="ih">Compris, sans supplément</h2>
  <div class="inc">''')

for i, (titre, desc, ic) in enumerate(INCLUS):
    b.append('    <div><svg viewBox="0 0 24 24" aria-hidden="true">%s</svg><b data-t="ia%d">%s</b><span data-t="ib%d">%s</span></div>'
             % (ic, i, titre, i, desc))

b.append('''  </div>
</section>

<section class="fin wrap">
  <span class="eyebrow" data-t="fe">Prêt ?</span>
  <h2 style="margin-top:14px" data-t="fh">Réservez en direct</h2>
  <p data-t="fp">Le tarif affiché ici est notre meilleur tarif. Vous ne le trouverez pas moins cher ailleurs, et l'acompte se règle par Wave, Orange Money, MTN ou carte bancaire.</p>
  <a href="reserver.html" class="btn btn-solid" data-t="cta2">Vérifier les disponibilités</a>
</section>

''' + FOOTER)

JS = NAV_JS + '''

var grille=document.getElementById('grille'),
    cartes=[].slice.call(grille.children),
    compte=document.getElementById('compte'),
    vide=document.getElementById('vide');
var filtre='tout', tri='prix';

function appliquer(){
  var visibles=cartes.filter(function(c){
    var ok = filtre==='tout' || c.dataset.fam===filtre;
    c.style.display = ok ? '' : 'none';
    return ok;
  });
  var signe = tri.charAt(0)==='-' ? -1 : 1, cle = tri.replace('-','');
  visibles.sort(function(a,b){ return signe * (+a.dataset[cle] - +b.dataset[cle]); });
  visibles.forEach(function(c){ grille.appendChild(c); });
  var en = document.documentElement.lang === 'en';
  compte.textContent = visibles.length + (en ? (visibles.length>1 ? ' categories' : ' category')
    : (visibles.length>1 ? ' catégories' : ' catégorie'));
  vide.classList.toggle('on', visibles.length===0);
}

document.querySelectorAll('[data-f]').forEach(function(b){
  b.onclick=function(){
    document.querySelectorAll('[data-f]').forEach(function(x){x.classList.toggle('on',x===b)});
    filtre=b.dataset.f; appliquer();
  };
});
document.querySelectorAll('[data-s]').forEach(function(b){
  b.onclick=function(){
    document.querySelectorAll('[data-s]').forEach(function(x){x.classList.toggle('on',x===b)});
    tri=b.dataset.s; appliquer();
  };
});
appliquer();
/* Le compteur est ecrit ici, hors [data-t] : il se reecrit a chaque bascule. */
window.EVN_LANG = function () { appliquer(); };

var EN={''' + EN_NAV + '''cta:"Book",cta2:"Check availability",
ft:"Type",tr:"Sort",f0:"All",f1:"Rooms",f2:"Suites",f3:"Families",
t1:"Price, low to high",t2:"Price, high to low",t3:"Capacity",
h1:"Category",h2:"Type",h3:"Guests",pers:" guests",h4:"What sets it apart",h5:"Rate / night",
vd:"No category matches this filter.",
c1:"Home",c2:"Rooms &amp; Suites",eb:"Seven categories · 46 rooms",hh:"Where you will sleep",
hp:"From the Standard Room to the two-bedroom Arabian Suite. Each category has its own decor, its own view and its rate shown plainly — nothing is added on arrival.",
pn:"FCFA · per night",vc:"View the room &nbsp;&rarr;",
ce:"Compare",chh:"All seven, side by side",
cc:"Rates per night, breakfast and airport shuttle included. The tourist tax of 1,500 FCFA per person per night is added at payment.",
"fy-chambre":"Room","fy-suite":"Suite","fy-famille":"Family",
ie:"In every category",ih:"Included, at no extra charge",
ia0:"Breakfast",ib0:"Included in every category",ia1:"Airport shuttle",ib1:"Complimentary, both ways",
ia2:"Wi-Fi",ib2:"Free, in rooms and common areas",ia3:"Air conditioning",ib3:"In every room",
ia4:"Pool &amp; lagoon",ib4:"Open from sunrise to sunset",ia5:"Parking",ib5:"Free and supervised",
ia6:"24-hour reception",ib6:"Whatever time you arrive",ia7:"Best rate guaranteed",ib7:"When you book direct here",
fe:"Ready?",fh:"Book direct",
fp:"The rate shown here is our best rate. You will not find it cheaper elsewhere, and the deposit can be paid by Wave, Orange Money, MTN or bank card.",
''' + EN_CARTES + '''};

''' + LANG_JS

LD = _schema.bloc(
    {'@type': 'ItemList',
     'name': "Chambres et suites de l'Hôtel Evannath",
     'numberOfItems': len(CHAMBRES),
     'itemListElement': [
         {'@type': 'ListItem', 'position': i,
          'item': _schema.chambre(c['nom'].replace('&amp;', '&'), c['slug'], c['prix'],
                                  c['pax'], c['meta'], [p[0] for p in c['photos']])}
         for i, c in enumerate(sorted(CHAMBRES, key=lambda x: x['prix']), 1)]},
    _schema.hotel(),
    _schema.fil([('Accueil', 'index'), ('Chambres &amp; Suites', None)]))

JS += REMISE_JS + '''

/* Une promotion en cours pose son etiquette sur la carte ET remplace le prix.
   L etiquette seule laissait le client decouvrir le tarif plein a l etape
   suivante : elle annoncait une remise que la page ne tenait pas.
   Si l API se tait, tout reste au prix affiche — c est le bon sens du repli. */
EVN_REMISE.quand(function (R) {
  /* Les prix de l'administration sont repeints (REMISE_JS) : l'ordre
     « tarif croissant » peut avoir change, on retrie. */
  if (typeof appliquer === 'function') appliquer();
  var fmt = function (n) { return Number(n).toLocaleString('fr-FR'); };
  var etiquette = R.etiquette();

  [].slice.call(document.querySelectorAll('.card[data-slug]')).forEach(function (carte) {
    var p = R.pour(carte.dataset.slug);
    if (!p) return;
    var plein = Number(carte.dataset.prix) || 0;
    var remise = R.prix(plein, carte.dataset.slug);
    if (remise >= plein) return;

    if (p.pastille !== false && !carte.querySelector('.promo')) {
      var ph = carte.querySelector('.ph');
      if (ph) {
        var b = document.createElement('span');
        b.className = 'promo';
        b.textContent = etiquette;
        b.title = R.titre();
        ph.appendChild(b);
      }
    }

    var pr = carte.querySelector('.pr b');
    if (!pr) return;
    var avant = document.createElement('s');
    avant.className = 'avant';
    avant.textContent = fmt(plein) + ' F';
    pr.parentNode.insertBefore(avant, pr);
    pr.textContent = fmt(remise);
    pr.classList.add('apres');
    /* Le lien de la carte annonce le tarif aux lecteurs d ecran : il doit
       dire le meme prix que ce qui est affiche. */
    var lien = carte.querySelector('a[aria-label]');
    if (lien) {
      lien.setAttribute('aria-label', lien.getAttribute('aria-label')
        .replace(fmt(plein), fmt(remise)) + ', remise ' + etiquette);
    }
  });

  /* Le comparateur affiche les memes prix que les cartes, sinon il devient
     l endroit ou le client verifie et trouve autre chose. */
  [].slice.call(document.querySelectorAll('tr[data-slug]')).forEach(function (tr) {
    if (!R.pour(tr.dataset.slug)) return;
    var plein = Number(tr.dataset.prix) || 0;
    var remise = R.prix(plein, tr.dataset.slug);
    if (remise >= plein) return;
    var td = tr.querySelector('td.num');
    if (!td) return;
    td.innerHTML = '<s class="avant">' + fmt(plein) + '</s>'
      + '<span class="apres">' + fmt(remise) + ' F</span>';
  });
});
'''

# Les motifs arrivent au defilement : ce morceau ne part que sur les
# pages qui en portent.
JS = JS + PAGNE_JS

io.open('chambres.html', 'w', encoding='utf-8').write(page(
    "Chambres &amp; Suites — Hôtel Evannath, Assinie | de 67 000 à 280 000 FCFA",
    "Les sept catégories de l'Hôtel Evannath à Assinie PK 19 : de la Chambre Standard "
    "à 67 000 FCFA à la Suite Arabe à 280 000 FCFA. Petit-déjeuner et navette aéroport "
    "compris dans toutes les catégories.",
    "sa-main", CSS, '\n'.join(b), JS, preload="sa-main",
    slug="chambres", jsonld=LD))
print('chambres.html         %d categories' % len(CHAMBRES))


# Les cartes de cette page, pour l'administration (api/_fiches.js) : la
# photo d'origine de chaque carte, et ce qui fixe sa declaration de largeur
# — la photo d'ouverture de la page vaut 100vw (preload), les autres la
# largeur par defaut. Une fiche qui choisit la photo de sa carte d'accueil
# la voit aussi ici.
import json as _json_k
from _chrome import SIZES_DEFAUT as _SD
io.open('donnees/cartes-liste.json', 'w', encoding='utf-8').write(_json_k.dumps(dict(
    cartes={c['slug']: dict(nom=c['photos'][0][0], alt=c['photos'][0][1]) for c in CHAMBRES},
    hero='sa-main', sizes=_SD, sizes_hero='100vw'), ensure_ascii=False, indent=1, sort_keys=True) + '\n')
