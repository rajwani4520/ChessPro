import fs from 'node:fs';
const raw = JSON.parse(fs.readFileSync('public/puzzles.json', 'utf8'));
console.log('n', raw.length);
const p0 = raw[0];
console.log('keys', Object.keys(p0));
console.log('solution type', typeof p0.solution, 'isArray', Array.isArray(p0.solution), 'len', p0.solution && p0.solution.length, 'val', JSON.stringify(p0.solution));
console.log('fen', p0.fen);