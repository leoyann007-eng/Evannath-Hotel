# Film « La visite » (accueil, version de travail)

Film de 22 s fait avec Hyperframes à partir de huit vraies photos du site
(lagune, paillote, entrée, fontaine, salon, piscine, chambre, lagune).
Chaque photo avance vers le spectateur ; au passage, l'image qui part
s'agrandit et se floute, la suivante arrive nette.

    python3 composer.py 1600 900 visite/index.html      # ordinateur
    python3 composer.py 720 1280 visite-v/index.html    # téléphone
    npx hyperframes render -o visite.mp4                 # dans chaque dossier

Encodage pour le défilement (image clé toutes les 8 images, sans son) :

    ffmpeg -i visite.mp4 -an -vf fps=24 -c:v libx264 -preset slow -crf 30 \
      -g 8 -keyint_min 8 -sc_threshold 0 -bf 0 -pix_fmt yuv420p \
      -movflags +faststart site/video/accueil-visite.mp4

(-g 6 pour la version téléphone, site/video/accueil-visite-m.mp4.)
