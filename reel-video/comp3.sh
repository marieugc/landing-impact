export OMP_NUM_THREADS=1
until ! pgrep -f rend3.js >/dev/null; do sleep 1; done
rm -f work/outf/*
awk 'BEGIN{for(a=0;a<2964;a+=114)print a,(a+114<2964?a+114:2964)}' | xargs -P 4 -L 1 $1 comp3.py
printf '2964 3000\n3000 3036\n3036 3060\n3060 3084\n' | xargs -P 4 -L 1 $1 comp3.py
ls work/outf/ | grep -cE '^[0-9]+\.png'; echo FINI
