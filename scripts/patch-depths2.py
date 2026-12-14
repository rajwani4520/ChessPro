import sys
p = 'scripts/gen-puzzles-json2.mjs'
s = open(p).read()
reps = [
    ("const DEPTH_SCAN = 3;\nconst DEPTH_VERIFY = 4;", "const DEPTH_SCAN = 2;\nconst DEPTH_VERIFY = 2;"),
    ("const GEN_BUDGET_MS = 90000;", "const GEN_BUDGET_MS = 45000;"),
    ("bestMove(fen, DEPTH_SCAN, 500)", "bestMove(fen, DEPTH_SCAN, 250)"),
    ("bestMove(fen, DEPTH_VERIFY, 1200)", "bestMove(fen, DEPTH_VERIFY, 700)"),
    ("bestMove(c.fen(), 3, 600)", "bestMove(c.fen(), 2, 300)"),
    ("bestMove(fen, DEPTH_SCAN, 400)", "bestMove(fen, DEPTH_SCAN, 200)"),
    ("bestMove(fen, 3, 500)", "bestMove(fen, 2, 250)"),
]
for a, b in reps:
    if a not in s:
        print('MISSING:', a[:60])
    s = s.replace(a, b)
open(p, 'w').write(s)
print('done')