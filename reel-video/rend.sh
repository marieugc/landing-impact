# rendu de tous les calques, 4 navigateurs en parallele
printf '%s\n' "wall 40 90" "wall 90 140" "wall 140 192" "wall 264 302" "wall 302 338" "cut 190 228" "cut 228 265" "chat 0 38" "chat 38 76" "top 0 60" "top 325 395" "close 328 402" "front 76 96" "front 181 192" | if [ -n "$1" ]; then grep -E "$1"; else cat; fi | xargs -P 4 -L 1 node rend.js
