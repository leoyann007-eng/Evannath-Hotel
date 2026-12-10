#!/bin/sh
# Prepare la visite au defilement de l'accueil a partir du film genere avec
# Higgsfield (cinq plans de 5 s, enchaines en fondus, 23 s, 1280x720).
#
#   sh outils-visite.sh chemin/vers/film.mp4
#
# Le defilement deplace la tete de lecture : chaque image doit etre une
# image-cle (-g 1), sinon le navigateur doit decoder depuis la cle
# precedente a chaque position et la visite saccade.
set -e
SRC="$1"
[ -f "$SRC" ] || { echo "usage : sh outils-visite.sh film.mp4"; exit 1; }
cd "$(dirname "$0")"

# Ordinateur : 1280x720, ~14 Mo
ffmpeg -v error -y -i "$SRC" -an \
  -vf "scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720,format=yuv420p" \
  -c:v libx264 -preset slow -crf 27 -g 1 -keyint_min 1 -movflags +faststart video/visite.mp4

# Telephone : 854x480, plus leger
ffmpeg -v error -y -i video/visite.mp4 -an -vf "scale=854:480" \
  -c:v libx264 -preset slow -crf 30 -g 1 -keyint_min 1 -movflags +faststart video/visite-mobile.mp4

# L'affiche est la premiere image du film : la bascule affiche -> film
# ne doit pas se voir.
ffmpeg -v error -y -i video/visite.mp4 -frames:v 1 -q:v 3 img/opt/visite-affiche.jpg
ffmpeg -v error -y -i video/visite.mp4 -frames:v 1 -c:v libwebp -quality 78 img/opt/visite-affiche.webp
for W in 640 1024; do
  ffmpeg -v error -y -i video/visite.mp4 -frames:v 1 -vf "scale=$W:-2" -q:v 3 img/opt/visite-affiche-$W.jpg
  ffmpeg -v error -y -i video/visite.mp4 -frames:v 1 -vf "scale=$W:-2" -c:v libwebp -quality 78 img/opt/visite-affiche-$W.webp
done
ls -la video/visite*.mp4 img/opt/visite-affiche*
