import sys
p = 'scripts/gen-puzzles-json2.mjs'
s = open(p).read()
reps = [
    ("const DEPTH_SCAN = 4;\nconst DEPTH_VERIFY = 6;", "const DEPTH_SCAN = 3;\nconst DEPTH_VERIFY = 4;"),
    ("bestMove(fen, DEPTH_SCAN, 1500)", "bestMove(fen, DEPTH_SCAN, 500)"),
    ("bestMove(fen, DEPTH_VERIFY, 3000)", "bestMove(fen, DEPTH_VERIFY, 1200)"),
    ("bestMove(c.fen(), 4, 1200)", "bestMove(c.fen(), 3, 600)"),
    ("bestMove(fen, DEPTH_SCAN, 1200)", "bestMove(fen, DEPTH_SCAN, 400)"),
    ("bestMove(fen, 5, 1000)", "bestMove(fen, 3, 500)"),
]
for a, b in reps:
    if a not in s:
        print('MISSING:', a[:60])
    s = s.replace(a, b)
open(p, 'w').write(s)
print('done')