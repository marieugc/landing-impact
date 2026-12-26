set -e
rm -f work/LF/wall_*.png work/LF/top_*.png; bash rend3.sh $1
export OMP_NUM_THREADS=1; rm -f work/outf/*
awk 'BEGIN{for(a=39;a<2964;a+=60)print a,(a+60<2964?a+60:2964)}' | xargs -P 4 -L 1 $1 comp3.py
printf '2964 2994\n2994 3024\n3024 3054\n3054 3084\n' | xargs -P 4 -L 1 $1 comp3.py
echo "images $(ls work/outf | grep -cE '^[0-9]+\.png')"
ffmpeg -v error -y -framerate 30 -start_number 39 -i work/outf/%d.png -i work/mix_full.wav -frames:v 3045 -vf "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" -c:v libx264 -preset faster -crf 18 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 256k -shortest -movflags +faststart final_instagram.mp4
