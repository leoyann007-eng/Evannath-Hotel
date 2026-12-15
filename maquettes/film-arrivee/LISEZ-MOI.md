# Film « L'arrivée » et ouverture « lagune »

Ce dossier ne part pas en ligne : il garde de quoi refaire les fichiers de l'accueil.

## Le film (site/video/arrivee.mp4 et arrivee-m.mp4)

Le film est fabriqué avec [Hyperframes](https://hyperframes.heygen.com), uniquement à partir de quatre vraies photos du site : gal-lag-large, gal-lag-bateau, gal-lag-ponton et gal-lag-nuit. Il ne contient aucune image générée par IA.

Pour le refaire :

1. `npx hyperframes init arrivee -e blank --non-interactive --skip-skills`, deux fois : un projet pour le paysage, un autre pour le vertical. Hyperframes n'accepte qu'une composition par projet.
2. Dans chaque projet, copier `gsap.min.js` (paquet npm gsap) et le dossier `assets/` (les quatre photos plus `lag-avant.png`).
3. Générer chaque composition et la rendre :
   - paysage : `python3 composer.py 1600 900 index.html`, puis `npx hyperframes render -o film.mp4`
   - vertical : `python3 composer.py 720 1280 index.html`, puis le même rendu
4. Encoder pour le défilement, en GOP court et sans son :
   - paysage : `ffmpeg -i film.mp4 -an -vf fps=24 -c:v libx264 -crf 27 -g 8 -keyint_min 8 -sc_threshold 0 -bf 0 -pix_fmt yuv420p -movflags +faststart arrivee.mp4`
   - vertical : mêmes réglages, avec `-g 6 -keyint_min 6` à la place de `-g 8 -keyint_min 8`

## L'avant-plan de l'ouverture (site/img/opt/lag-avant*.webp)

`detourer-lagune.py gal-lag-large 740 lag-avant.png 480` détoure la ligne des arbres et l'eau, en enlevant le ciel. La version du site coupe ensuite le bas de l'image à 1190 px, retire le coin de bateau sombre et prolonge l'eau par un miroir de 420 px. Le prolongement sert à ce que l'avant-plan puisse monter sans découvrir de vide en dessous.
