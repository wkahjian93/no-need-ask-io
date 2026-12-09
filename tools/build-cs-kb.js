// Builds private/build/customer-service-knowledge-base.md = Part 0 (how to answer) + parts 1-5,
// written from the Customer Service Manual PDFs (text in private/source/cs-kb/text).
// Checks that every PDF is named in some "Sources:" line, so nothing was skipped.
// Usage: node tools/build-cs-kb.js
const fs = require('fs'), path = require('path');
const K = path.join(__dirname, '..', 'private', 'source', 'cs-kb'), OUT = path.join(__dirname, '..', 'private', 'build', 'customer-service-knowledge-base.md');
const part0 = fs.readFileSync(path.join(K, 'part0.md'), 'utf8').trim();
const parts = fs.readdirSync(path.join(K, 'parts')).filter(f => /^\d-.*\.md$/.test(f)).sort().map(f => fs.readFileSync(path.join(K, 'parts', f), 'utf8').trim());
const kb = [part0, ...parts].join('\n\n\n---\n\n') + '\n';
const STOP = new Set(['faq', 'guide', 'cs', 'il', 'ilp', 'of', 'the', 'for', 'and', 'or', 'in', 'to', 'a', 'policy', 'policies', 'updated', 'epartner', 'version', 'docx', 'with', 'investment', 'linked']);
const words = t => t.toLowerCase().replace(/(\d{1,2})?(jan|feb|mar|apr|may|jun|july?|aug|sept?|oct|nov|dec)\d*\b/g, ' ').replace(/[^a-z]+/g, ' ').split(' ').filter(w => w.length > 1 && !STOP.has(w)).map(w => w.replace(/s$/, ''));
const lines = kb.split('\n').filter(l => /sources?:/i.test(l)).map(l => new Set(words(l)));
// a PDF counts as cited when one Sources line has the key words of its name (any order, any prefix; one may differ)
const missing = fs.readdirSync(path.join(K, 'text')).map(f => f.replace(/\.txt$/, '')).filter(n => {
  const need = words(n);
  return !lines.some(L => need.filter(w => L.has(w)).length >= Math.max(1, need.length - 1));
});
fs.mkdirSync(path.dirname(OUT), {recursive: true});
fs.writeFileSync(OUT, kb);
console.log(`${OUT}\n${kb.length} characters (about ${Math.round(kb.length / 4000)}k tokens), ${parts.length} parts`);
console.log(missing.length ? `NOT CITED (${missing.length}):\n  ` + missing.join('\n  ') : 'Every PDF is cited.');
