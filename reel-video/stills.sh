set -e
python3 build_plan.py
FR=$(python3 -c "import json;p=json.load(open('plan.json'));print(*[b['still'] for b in p['beats']],p['cut']['words'][-1]['f']+14)")
node shot.js wall work/lay $FR & A=$!; node shot.js front work/lay $FR & B=$!; wait $A; wait $B
$1 still.py
