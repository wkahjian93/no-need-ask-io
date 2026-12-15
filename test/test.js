// Test run: node test/test.js
// 1) the 17 questions agents ask the IO most + messy real-life wording -> right guide, instantly, no AI
// 2) fact questions go to the AI; client details are caught before sending
// 3) the real team server code (in memory): pack download, owner-only upload, AI search finds the right documents
const assert = require('assert'), fs = require('fs'), path = require('path');
const M = require('../docs/match.js'), G = require('../private/guides.js'), SYN = require('../tools/synonyms.js');
let pass = 0, fail = 0;
const t = (name, fn) => { try { fn(); pass++; console.log('  ok  ' + name); } catch (e) { fail++; console.log('  FAIL ' + name + '\n       ' + e.message); } };

console.log('\n1. The 17 common questions (instant guide, no AI)');
const COMMON = [
  ['How to do TCF?', 'tcf'], ['How to download MPOS?', 'mpos'], ['How to check DCMS figures ANP FYC QFYLP NOC?', 'dcms'],
  ['How to login epartner when got bug?', 'login'], ['How to check commission?', 'commission'], ['How to download forms?', 'forms'],
  ['How to check client details?', 'client-details'], ['How to call customer service or new business department?', 'hotline'],
  ['How to check inbox?', 'inbox'], ['How to use ICM?', 'icm'], ['How to check underwriting guide?', 'underwriting'],
  ['How to check product details?', 'product'], ['How to update PDF passcode?', 'pdf-passcode'],
  ['How to download customer PDF / e-policy after inforce?', 'e-policy'], ['How to check customer service submission status?', 'cs-status'],
  ['How to check and submit ROP?', 'rop'], ['How to check customer service manual?', 'cs-manual']
];
for (const [q, id] of COMMON) t(`"${q}" -> ${id}`, () => { const b = M.best(q, G, SYN); assert.ok(b.confident, 'not confident, top ' + (b.top && b.top.guide.id)); assert.strictEqual(b.top.guide.id, id); });

console.log('\n2. Messy real-life wording (English / 中文 / BM / Manglish)');
const MESSY = [
  ['boss my epartner keep loading cannot go in', 'login'], ['IO, how to check my comm ah?', 'commission'], ['怎样查佣金', 'commission'],
  ['nak download borang mana', 'forms'], ['客户的保费几时到期', 'client-details'], ['where to change nominee', 'cs-manual'],
  ['medical checkup clinic near penang', 'panel'], ['how to submit claim for client death', 'claim'], ['mpos cannot update, where download new version', 'mpos'],
  ['client wants tax relief statement', 'premium-statement'], ['Macam mana nak hantar ICM?', 'icm'], ['怎样下载电子保单？', 'e-policy'],
  ['my ANP how much already, where to see', 'dcms'], ['pdf cannot open, ask password', 'pdf-passcode']
];
for (const [q, id] of MESSY) t(`"${q}" -> ${id}`, () => { const b = M.best(q, G, SYN); assert.strictEqual(b.top && b.top.guide.id, id); });

console.log('\n3. Fact questions go to the AI (not a where-to-click guide)');
for (const q of ['SPYE2 free look period how many days?', 'What is the entry age for SPYE2?', '客户想换受益人要准备什么文件？', 'Can client add rider after policy inforce?', 'What is the commission rate for SPYE2?'])
  t(`"${q}" -> AI`, () => assert.ok(!M.best(q, G, SYN).confident));

console.log('\n4. Client details are caught before anything is sent');
t('IC number', () => assert.deepStrictEqual(M.personalData('client IC 900101-07-1234 due date?'), ['an IC number']));
t('phone + policy number', () => assert.strictEqual(M.personalData('call 012-345 6789 about policy 0123456789').length, 2));
t('email', () => assert.ok(M.personalData('send to tan.mei@gmail.com').includes('an email address')));
t('normal question passes', () => assert.deepStrictEqual(M.personalData('How to check commission for 15th?'), []));
t('stripped version has no digits left', () => assert.ok(!/\d{6,}/.test(M.stripPersonal('IC 900101071234 phone 0123456789'))));
t('form codes are not mistaken for client data', () => assert.deepStrictEqual(M.personalData('where is form CSD-PSF07-V15?'), []));

console.log('\n5. Every guide is complete');
for (const g of G) t(`guide ${g.id}`, () => {
  assert.ok(g.title && g.steps.length && g.kw.length && g.src);
  for (const s of g.steps) if (s.shot) assert.ok(fs.existsSync(path.join(__dirname, '..', 'private', 'build', 'shots', s.shot + '.jpg')), 'missing screenshot ' + s.shot);
});

console.log('\n6. Team server (real Code.gs, in memory)');
const S = require('./server-sim.js');
t('agents cannot upload', () => assert.strictEqual(S.call({code: 'test-team-code', op: 'ioput', name: 'pack', text: '{}'}).error, 'not_allowed'));
t('wrong code is refused', () => assert.strictEqual(S.call({code: 'nope', op: 'iopack'}).error, 'unauthorized'));
t('no pack yet -> clear message', () => assert.strictEqual(S.call({code: 'test-team-code', op: 'iopack'}).error, 'no_pack'));
t('owner rejects a wrong file', () => assert.strictEqual(S.call({code: 'test-owner-code', op: 'ioput', name: 'pack', text: JSON.stringify({app: 'other', pad: 'x'.repeat(200)})}).error, 'invalid_request'));
t('owner upload of pack + library', () => { S.preload(); assert.ok(S.files['nnaio_pack.json'] && S.files['nnaio_lib_1.json']); });
let ver;
t('agent downloads the pack once', () => { const r = S.call({code: 'test-team-code', op: 'iopack', have: ''}); ver = r.ver; assert.ok(JSON.parse(r.text).guides.length === G.length); });
t('second time: "same", no download', () => assert.strictEqual(S.call({code: 'test-team-code', op: 'iopack', have: ver}).same, true));
const AI = [
  ['SPYE2 free look period how many days?', /free-?look/i],
  ['客户想换受益人要准备什么文件？', /Change of Nominee/i],
  ['Client admitted to hospital, how does the guarantee letter work?', /Healthcare|Guarantee|Claims and Healthcare/i],
  ['what blood test is GE5', /Blood Test|GE5|New Business Medical/i]
];
for (const [q, re] of AI) t(`AI search for "${q}" finds ${re}`, () => {
  const r = S.call({code: 'test-team-code', op: 'ioask', question: q});
  assert.ok(!r.error, r.error); assert.ok(r.sources.slice(0, 3).some(s => re.test(s.h)), r.sources.slice(0, 3).map(s => s.h).join(' / '));
  const p = fs.readFileSync(path.join(__dirname, 'prompts', S.slug(q) + '.txt'), 'utf8');
  assert.ok(/Use ONLY the SOURCES/.test(p) && p.length < 70000, 'prompt rules or size');
});
console.log('\n7. Chat: follow-up questions remember the conversation (only for that request)');
t('follow-up sends the earlier question to the AI and still finds the right documents', () => {
  const q = 'how about for SRM?', r = S.call({code: 'test-team-code', op: 'ioask', question: q, history: [{q: 'SPYE2 free look period how many days?', a: 'SPYE2 has a 15-day free-look period.'}]});
  assert.ok(!r.error, r.error);
  assert.ok(r.sources.slice(0, 5).some(s => /Smart Revive Max/i.test(s.h)), 'no SRM document in top 5');
  const p = fs.readFileSync(path.join(__dirname, 'prompts', S.slug(q) + '.txt'), 'utf8');
  assert.ok(/CONVERSATION SO FAR[\s\S]*SPYE2 free look period/.test(p), 'history missing from prompt');
  assert.ok(/Facts must still come from the SOURCES/.test(p), 'follow-up rule missing');
});
t('only the last 4 turns are sent, each trimmed', () => {
  const q = 'what is the GE5 blood test', h = Array.from({length: 10}, (_, i) => ({q: 'old question number ' + i, a: 'x'.repeat(5000)}));
  S.call({code: 'test-team-code', op: 'ioask', question: q, history: h});
  const p = fs.readFileSync(path.join(__dirname, 'prompts', S.slug(q) + '.txt'), 'utf8');
  assert.ok(!/old question number 5/.test(p) && /old question number 6/.test(p) && /old question number 9/.test(p), 'wrong turns kept');
  assert.ok(!/x{1501}/.test(p), 'answer not trimmed');
});
t('a first question has no conversation block', () => {
  const p = fs.readFileSync(path.join(__dirname, 'prompts', S.slug('SPYE2 free look period how many days?') + '.txt'), 'utf8');
  assert.ok(!/CONVERSATION SO FAR \(oldest first\)/.test(p));
});
t('bad history is ignored, not an error', () => assert.ok(!S.call({code: 'test-team-code', op: 'ioask', question: 'what is GE5', history: 'nonsense'}).error));
t('the app never saves questions on the phone', () => assert.ok(!/save\('nnaio\.recent', (?!null)/.test(fs.readFileSync(path.join(__dirname, '..', 'docs', 'app.js'), 'utf8'))));
console.log('\n8. Photos and PDFs attached to a question');
const IMG = Buffer.from('fake-jpeg-bytes-for-test').toString('base64');
t('photos reach the AI with the question, plus the attachment rule', () => {
  const q = 'what does this error mean', r = S.call({code: 'test-team-code', op: 'ioask', question: q, images: [IMG, IMG, IMG]});
  assert.ok(!r.error, r.error);
  const ai = S.lastAI(); assert.strictEqual(ai.images, 3);
  assert.ok(/9\. ATTACHMENTS: the agent attached 3 image/.test(ai.prompt) && /Never repeat names, IC/.test(ai.prompt));
});
t('PDF text goes in the prompt, marked as not a GE source, and helps the search', () => {
  const r = S.call({code: 'test-team-code', op: 'ioask', question: 'can this be reinstated, which form?', doc: '[statement.pdf]\nPlan: SmartProtect You Exclusive 2 (SPYE2)\nPolicy status: Lapsed\nreinstatement'});
  assert.ok(!r.error, r.error);
  const ai = S.lastAI(); assert.strictEqual(ai.images, 0);
  assert.ok(/ATTACHED PDF TEXT \(from the agent, not a GE source\):\n\[statement\.pdf\]/.test(ai.prompt));
  assert.ok(r.sources.slice(0, 6).some(s => /reinstat/i.test(s.h)), r.sources.slice(0, 6).map(s => s.h).join(' / '));
});
t('up to 8 images: a 9th is refused', () => assert.strictEqual(S.call({code: 'test-team-code', op: 'ioask', question: 'what is this', images: Array(9).fill(IMG)}).error, 'invalid_request'));
t('oversized or non-image data is refused', () => {
  assert.strictEqual(S.call({code: 'test-team-code', op: 'ioask', question: 'what is this', images: ['A'.repeat(3000001)]}).error, 'invalid_request');
  assert.strictEqual(S.call({code: 'test-team-code', op: 'ioask', question: 'what is this', images: ['<script>alert(1)</script>']}).error, 'invalid_request');
});
t('no attachments: no attachment rule in the prompt', () => {
  S.call({code: 'test-team-code', op: 'ioask', question: 'what is GE5 blood test'});
  assert.ok(!/9\. ATTACHMENTS/.test(S.lastAI().prompt) && S.lastAI().images === 0);
});
t('the old photo reader (Form Filler / What-If) still sends at most 5 images', () => {
  S.call({code: 'test-team-code', op: 'ai', prompt: 'read these', images: Array(7).fill(IMG)});
  assert.strictEqual(S.lastAI().images, 5);
});
t('locked sample PDF exists for the browser test', () => assert.ok(fs.readFileSync(path.join(__dirname, 'fixtures', 'locked-sample.pdf'), 'latin1').includes('/Encrypt')));
console.log('\n9. Nearest panel clinics (worked out on the phone)');
const NEAR = require('../docs/near.js'), CLN = require('../tools/clinics.js');
const CP = CLN.forPack();
t('all 538 clinics in GE\'s listing are parsed, each with a phone, address and postcode', () => {
  const raw = CLN.parseClinics(); assert.strictEqual(raw.length, 538);
  assert.ok(raw.every(c => c.address && /^\d{5}$/.test(c.pc)), 'clinic without postcode');
  assert.ok(raw.filter(c => c.tel).length > 520, 'phones missing');
});
t('every clinic gets a map position inside Malaysia', () => {
  assert.strictEqual(CP.unplaced.length, 0, CP.unplaced.join('; '));
  assert.ok(CP.clinics.every(c => c.lat > 0.8 && c.lat < 7.5 && c.lng > 99.5 && c.lng < 119.5), 'position outside Malaysia');
});
t('distance check: KL to Penang is about 290 km in a straight line', () => { const d = NEAR.km([3.139, 101.687], [5.414, 100.329]); assert.ok(d > 280 && d < 300, d); });
const PEN = NEAR.place('11900', CP.geo, CP.clinics);
t('postcode 11900 is Bayan Lepas, Penang', () => assert.ok(PEN && PEN.at[0] > 5.2 && PEN.at[0] < 5.5 && PEN.at[1] > 100.1 && PEN.at[1] < 100.4, JSON.stringify(PEN)));
t('5 nearest to 11900 are all Penang island clinics, nearest first', () => {
  const r = NEAR.nearest(CP.clinics, PEN.at, {n: 5});
  assert.strictEqual(r.length, 5);
  assert.ok(r.every(x => /PENANG|PULAU PINANG|BAYAN|GELUGOR|JELUTONG|AIR ITAM|GEORGE ?TOWN|BALIK PULAU|\b11\d{3}\b/i.test(x.c.a)), r.map(x => x.c.a).join(' / '));
  assert.ok(r.every((x, i) => !i || r[i - 1].km <= x.km));
});
t('typed towns work: "Bayan Lepas", "ipoh", "Taman Melawati", "Farlim"', () => {
  for (const [q, lat, lng] of [['Bayan Lepas', 5.3, 100.28], ['ipoh', 4.6, 101.08], ['Taman Melawati', 3.21, 101.72], ['Farlim', 5.39, 100.28], ['Sungai Besar', 3.67, 100.98], ['Kajang', 2.99, 101.79]]) {
    const p = NEAR.place(q, CP.geo, CP.clinics);
    assert.ok(p && Math.abs(p.at[0] - lat) < 0.15 && Math.abs(p.at[1] - lng) < 0.2, q + ' -> ' + JSON.stringify(p));
  }
});
t('"Taman Melawati" (KL) is not mixed up with Bukit Melawati (Kuala Selangor)', () => {
  const p = NEAR.place('Taman Melawati', CP.geo, CP.clinics), first = NEAR.nearest(CP.clinics, p.at, {n: 1})[0];
  assert.ok(p.at[1] > 101.6 && /MELAWATI|53100/.test(first.c.a), JSON.stringify(p) + ' ' + first.c.n);
});
t('"Farlim" puts O2 Klinik (Farlim) first', () => assert.strictEqual(NEAR.nearest(CP.clinics, NEAR.place('Farlim', CP.geo, CP.clinics).at, {n: 1})[0].c.n, 'O2 KLINIK (FARLIM)'));
t('searching by clinic name: "pan-medic" finds all 3 Pan-Medic clinics; postcodes are not name searches', () => {
  assert.strictEqual(NEAR.byName('pan-medic', CP.clinics).length, 3);
  assert.strictEqual(NEAR.byName('11900', CP.clinics).length, 0);
});
t('clinics come from the new CSV listing, each with its state and area', () => {
  assert.ok(CP.clinics.every(c => c.st && c.ar), 'state/area missing');
  assert.ok(CP.clinics.some(c => c.st === 'Pulau Pinang') && CP.clinics.some(c => c.st === 'Sabah'));
});
t('AI library spells out the tests, so "treadmill test in Kulim" finds the Kulim clinics', () => {
  const lib = CLN.libraryText().find(g => /Kulim/.test(g.head));
  assert.ok(lib && /Treadmill\/Stress Electrocardiogram/.test(CLN.libraryText().map(g => g.body).join('\n')));
});
t('an unknown postcode falls back to its area, marked rough', () => { const p = NEAR.place('16479', CP.geo, CP.clinics); assert.ok(p && p.rough); });
t('nonsense place gives no result', () => assert.strictEqual(NEAR.place('zzqxw', CP.geo, CP.clinics), null));
t('"needs a treadmill ECG" only returns clinics that list TMX2', () => assert.ok(NEAR.nearest(CP.clinics, PEN.at, {need: 'TMX2'}).every(x => x.c.fac.includes('TMX2'))));
t('the clinic list only reaches phones inside the team pack (not in the public app)', () => {
  const pub = fs.readdirSync(path.join(__dirname, '..', 'docs')).map(f => f.endsWith('.js') ? fs.readFileSync(path.join(__dirname, '..', 'docs', f), 'utf8') : '').join('');
  assert.ok(!/AGOOD CLINIC|MEGAN AVENUE/.test(pub));
});
t('asking "nearest panel clinic" opens the clinic finder', () => assert.ok(/nearest\|dekat\|terdekat/.test(fs.readFileSync(path.join(__dirname, '..', 'docs', 'app.js'), 'utf8'))));
console.log('\n10. Documents added 14 Nov 2026 are searchable');
for (const [q, re] of [
  ['how agent submit eclaim in GreatPlanner', /e-Claims Agent Guide_GreatPlanner/],
  ['healthcare hotline guarantee letter 24 hours', /Healthcare Services Department \(HSD\) FAQ|Healthcare/],
  ['client forgot e-Connect password how to reset', /FAQ e-Connect|e-Connect/],
  ['GESICA facebook chatbot what can it do', /GESICA/]
]) t(`"${q}" finds ${re}`, () => { const r = S.call({code: 'test-team-code', op: 'ioask', question: q}); assert.ok(r.sources.slice(0, 3).some(s => re.test(s.h)), r.sources.slice(0, 3).map(s => s.h).join(' / ')); });
console.log('\n11. Customer Service questions in agents\' own words (EN / 中文 / BM) find the right CS manual topic');
{
  const BENCH = require('./cs-bench.js'); let hit = 0; const miss = [];
  for (const [q, re] of BENCH) { const r = S.call({code: 'test-team-code', op: 'ioask', question: q}); if (r.sources.slice(0, 3).some(x => re.test(x.h))) hit++; else miss.push(q); }
  t(`${hit}/${BENCH.length} CS questions find the right topic in the top 3 (need 90%+)`, () => assert.ok(hit >= BENCH.length * 0.9, 'missed: ' + miss.join(' | ')));
  t('every CS transaction index entry names its GE documents and dates', () => {
    const T = require('../tools/cs-topics.js').topics();
    assert.ok(T.topics.length >= 45 && T.unused.length === 0, T.topics.length + ' topics, unused ' + T.unused.join(', '));
    assert.ok(T.topics.every(x => /GE documents: .+/.test(x.x) && /Agents also call it/.test(x.x)));
  });
}
console.log('\n12. The AI reads more, from more documents');
t('up to 20 sources, about 45,000 characters, at most 3 sections per document', () => {
  const r = S.call({code: 'test-team-code', op: 'ioask', question: 'client want to surrender policy what documents and how long'});
  const docs = {}; r.sources.forEach(x => { const k = x.s + '|' + x.h.replace(/\s*\(p[\d–-]+\)$/, ''); docs[k] = (docs[k] || 0) + 1; });
  assert.ok(r.sources.length > 10 && r.sources.length <= 20, r.sources.length + ' sources');
  assert.ok(Object.values(docs).every(n => n <= 3), JSON.stringify(docs));
  const p = S.lastAI().prompt; assert.ok(p.length < 70000 && /10\. ACCURACY: read ALL the sources/.test(p) && /prefer the one with the newest date/.test(p));
});
console.log('\n13. "Can my client with X buy insurance?" is answered from the Field Underwriting Guide');
for (const [q, re] of [
  ['client father died of heart attack at 50, can he buy?', /Family history of Heart disease/],
  ['my client had stroke last year, can still buy CI?', /^Underwriting: Stroke/],
  ['客户有糖尿病可以买保险吗', /^Underwriting: Diabetes mellitus/],
  ['boleh beli insurans kalau ada kencing manis', /^Underwriting: Diabetes mellitus/],
  ['client got high blood pressure can buy medical card?', /^Underwriting: Hypertension/],
  ['client has gout can buy medical card?', /^Underwriting: Gout/],
  ['客户有乙肝可以买吗', /^Underwriting: Hepatitis B/],
  ['client pregnant 5 months can buy medical card?', /^Underwriting: Pregnancy/],
  ['client BMI 35 overweight can apply?', /BMI/]
]) t(`"${q}" -> ${re}`, () => {
  const r = S.call({code: 'test-team-code', op: 'ioask', question: q});
  assert.ok(re.test(r.sources[0].h), r.sources.slice(0, 3).map(s => s.h).join(' / '));
  assert.ok(/11\. HEALTH AND INSURABILITY/.test(S.lastAI().prompt) && /Never promise acceptance/.test(S.lastAI().prompt));
});
t('health questions go to the AI on the phone, not the "open the guide" screen', () => {
  for (const q of ['客户有糖尿病可以买保险吗', 'boleh beli insurans kalau ada kencing manis', 'client got high blood pressure can buy medical card?']) assert.ok(!M.best(q, G, SYN).confident || M.isFactual(q), q);
  assert.ok(M.best('how to check underwriting guide', G, SYN).confident);
});
t('a normal question does not get the health rule', () => { S.call({code: 'test-team-code', op: 'ioask', question: 'how to check commission'}); assert.ok(!/11\. HEALTH AND INSURABILITY/.test(S.lastAI().prompt)); });
console.log('\n14. Product questions read that product\'s Agency Manual / FAQ entry first');
{
  const PB = require('./product-bench.js'); let hit = 0; const miss = [];
  for (const [q, re] of PB) { const r = S.call({code: 'test-team-code', op: 'ioask', question: q}); if (r.sources.slice(0, 3).some(x => re.test(x.h)) && /12\. PRODUCT KNOWLEDGE/.test(S.lastAI().prompt)) hit++; else miss.push(q); }
  t(`${hit}/${PB.length} product questions lead with the right product entry (need 90%+)`, () => assert.ok(hit >= PB.length * 0.9, 'missed: ' + miss.join(' | ')));
  t('every product entry lists its GE documents, and "medical card" alone does not count as naming a product', () => {
    const P = require('../tools/product-topics.js').topics();
    assert.ok(P.topics.length >= 25 && P.unused.length === 0 && P.topics.every(x => /GE documents: .+/.test(x.x)));
    assert.ok(P.topics.every(x => !/\[[^\]]*\bmedical card\b/.test(x.h)));
  });
  t('a question naming no product does not get the product rule', () => { S.call({code: 'test-team-code', op: 'ioask', question: 'how to change address'}); assert.ok(!/12\. PRODUCT KNOWLEDGE/.test(S.lastAI().prompt)); });
}
console.log('\n15. In force -> Customer Service Manual; before in force -> Field Underwriting Guide');
for (const [q, stage, re] of [
  ['client want to surrender policy, how long to get money', 'cs', /CS transaction|customer-service-manual|Customer Service Manual|Agent FAQ \(customer service\)/],
  ['inforce policy want to add rider', 'cs', /CS transaction: Inclusion of Benefits/],
  ['客户想退保', 'cs', /CS transaction|Customer Service Manual|Agent FAQ \(customer service\)/],
  ['polisi sedia ada nak tukar penama', 'cs', /CS transaction/],
  ['client existing policy change payment frequency to yearly', 'cs', /customer-service|CS transaction|Agent FAQ \(customer service\)/],
  ['client wants to buy, has high blood pressure', 'nb', /^Underwriting: Hypertension/],
  ['proposal pending, what medical requirement for sum assured 1 million', 'nb', /Medical & Financi|Underwriting essentials|limit/i],
  ['客户想买保险，BMI 32 可以吗', 'nb', /BMI/],
  ['nak beli insurans, umur 60, perlu medical check?', 'nb', /Underwriting essentials|Medical & Financi|limit|Agent FAQ \(before sales\)/i],
  ['non medical limit for age 40', 'nb', /Underwriting essentials|limit/i]
]) t(`[${stage}] "${q}"`, () => {
  const r = S.call({code: 'test-team-code', op: 'ioask', question: q}), p = S.lastAI().prompt;
  assert.strictEqual(r.stage, stage);
  assert.ok(re.test(r.sources[0].h), r.sources.slice(0, 3).map(s => s.h).join(' / '));
  assert.ok(stage === 'cs' ? /13\. STAGE - POLICY ALREADY IN FORCE/.test(p) && !/^Study Pack: Underwriting index/.test(r.sources[0].s) : /13\. STAGE - BEFORE THE POLICY IS IN FORCE/.test(p));
});
t('the app\'s switch button can force the other stage', () => {
  const r = S.call({code: 'test-team-code', op: 'ioask', question: 'client want to surrender policy, how long to get money', stage: 'nb'});
  assert.strictEqual(r.stage, 'nb'); assert.ok(/13\. STAGE - BEFORE THE POLICY IS IN FORCE/.test(S.lastAI().prompt));
});
t('unsure if in force: the server asks the agent first, without calling the AI', () => {
  const before = S.aiCalls(), r = S.call({code: 'test-team-code', op: 'ioask', question: 'client want to add rider, has diabetes, can buy?'});
  assert.strictEqual(r.stage, 'unclear');
  assert.ok(r.clarify && /already in force/.test(r.clarify.question) && r.clarify.options.map(o => o.stage).join() === 'cs,nb');
  assert.strictEqual(S.aiCalls(), before, 'AI was called');
  const r2 = S.call({code: 'test-team-code', op: 'ioask', question: 'client want to add rider, has diabetes, can buy?', stage: 'cs'});
  assert.ok(!r2.clarify && r2.stage === 'cs', 'the agent\'s choice is used');
});
t('every AI prompt says: ask one question first if the answer depends on a missing detail', () => {
  S.call({code: 'test-team-code', op: 'ioask', question: 'how many days to submit?'});
  assert.ok(/14\. ASK FIRST IF UNSURE/.test(S.lastAI().prompt) && /"kind":"steps"\|"info"\|"not_covered"\|"clarify"/.test(S.lastAI().prompt));
});
t('questions about neither (e.g. commission) get no stage rule', () => { const r = S.call({code: 'test-team-code', op: 'ioask', question: 'how to check commission'}); assert.strictEqual(r.stage, ''); assert.ok(!/13\. STAGE/.test(S.lastAI().prompt)); });
t('a short follow-up keeps the stage of the question before it', () => {
  const r = S.call({code: 'test-team-code', op: 'ioask', question: 'how many days?', history: [{q: 'client want to surrender policy', a: 'Policy surrender steps'}]});
  assert.strictEqual(r.stage, 'cs');
});
console.log('\n16. Categories: each one reads its own part of the library first');
for (const [cat, q, stage, re, rule] of [
  ['uw', 'how long are medical reports valid?', 'nb', /Underwriting|Agent FAQ \(before sales\)|Medical & Financi|limit/i, /13\. STAGE - BEFORE THE POLICY IS IN FORCE/],
  ['uw', 'what is the BMI limit?', 'nb', /BMI|HEIGHT AND WEIGHT/i, /13\. STAGE - BEFORE/],
  ['cs', 'client wants to change nominee, what documents?', 'cs', /CS transaction|Agent FAQ \(customer service\)|customer-service-manual|Customer Service Manual/, /13\. STAGE - POLICY ALREADY IN FORCE/],
  ['cs', 'how to surrender', 'cs', /CS transaction|Agent FAQ \(customer service\)|customer-service/, /13\. STAGE - POLICY ALREADY IN FORCE/],
  ['product', 'which medical card for a low budget client?', '', /Product:|Agent FAQ \(product\)/, /12\. PRODUCT KNOWLEDGE[\s\S]*15\. CATEGORY - PRODUCT DETAILS/],
  ['epartner', 'where to see my commission', '', /Study Pack \(|ePartner page|Agent FAQ \(personal\)/, /15\. CATEGORY - ePARTNER HOW-TO/]
]) t(`[${cat}] "${q}"`, () => {
  const r = S.call({code: 'test-team-code', op: 'ioask', question: q, cat}), p = S.lastAI().prompt;
  assert.strictEqual(r.stage, stage); assert.strictEqual(r.cat, cat);
  assert.ok(r.sources.slice(0, 3).some(s => re.test(s.s + ' ' + s.h)), r.sources.slice(0, 3).map(s => s.s + ' | ' + s.h).join(' / '));
  assert.ok(rule.test(p), 'rule missing');
});
t('no category: same as before (no category rule)', () => { const r = S.call({code: 'test-team-code', op: 'ioask', question: 'how to check commission'}); assert.strictEqual(r.cat, ''); assert.ok(!/15\. CATEGORY/.test(S.lastAI().prompt)); });
t('an unknown category is ignored', () => assert.strictEqual(S.call({code: 'test-team-code', op: 'ioask', question: 'how to check commission', cat: 'hack'}).cat, ''));
for (const [q, re] of [
  ['how many CPD hours do I need a year?', /Agent FAQ \(personal\) D10/],
  ['can I still submit non face to face case now?', /Agent FAQ \(before sales\) B12/],
  ['SHP or GMV which one to recommend?', /Agent FAQ \(product\) C3/],
  ['does REDEFINE give leads?', /Agent FAQ \(personal\) D11/]
]) t(`your FAQ answer is found: "${q}"`, () => { const r = S.call({code: 'test-team-code', op: 'ioask', question: q}); assert.ok(r.sources.slice(0, 5).some(s => re.test(s.h)), r.sources.slice(0, 5).map(s => s.h).join(' / ')); });
t('the app has the 4 categories, and Find panel clinic sits under Underwriting', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'docs', 'app.js'), 'utf8');
  assert.ok(/epartner: \{title: 'What do you need in ePartner'/.test(app) && /uw: \{title: 'Underwriting guide'[\s\S]*?clinic: true/.test(app) && /cs: \{title: 'Customer service'/.test(app) && /product: \{title: 'Product details'/.test(app));
});
t('question too long is refused', () => assert.strictEqual(S.call({code: 'test-team-code', op: 'ioask', question: 'x'.repeat(700)}).error, 'invalid_request'));
t('short plan code "sig" does not match "signature"', () => assert.ok(!M.terms('change of signature', SYN).includes('smartinvest')));

console.log('\n17. Underwriting / Customer service: Claude reads the whole knowledge base (cached), other categories never');
{
  const KBUW = fs.readFileSync(path.join(__dirname, '..', 'private', 'source', 'uw', 'underwriting-knowledge-base.md'), 'utf8');
  const before = S.aiCalls();
  t('only the OpenAI key: Underwriting reads the whole knowledge base through OpenAI (no Claude call)', () => {
    S.call({code: 'test-owner-code', op: 'ioput', name: 'kbuw', text: KBUW});
    const r = S.call({code: 'test-team-code', op: 'ioask', question: 'what is the BMI limit?', cat: 'uw', history: [{q: 'medical needed at 45?', a: 'Up to RM1,000,000 no ME.'}], images: [IMG]}), b = S.lastKbAI();
    assert.ok(r.kb && !S.lastClaude());
    assert.ok(b.instructions.startsWith(KBUW), 'knowledge base first, so OpenAI caches it');
    assert.ok(/Part 0/.test(b.instructions.slice(KBUW.length)) && /not_covered/.test(b.instructions.slice(KBUW.length)));
    assert.strictEqual(b.text.format.type, 'json_schema'); assert.strictEqual(b.text.format.strict, true);
    assert.deepStrictEqual(b.input.map(x => x.role), ['user', 'assistant', 'user']);
    assert.ok(/AGENT QUESTION: what is the BMI limit\?/.test(b.input[2].content[0].text) && b.input[2].content[1].type === 'input_image');
    assert.strictEqual(r.sources[0].h, 'FUG p.35'); assert.strictEqual(JSON.parse(r.text).stage, 'before_in_force');
  });
  t('OpenAI knowledge-base path is not used for other categories', () => {
    const before = S.lastKbAI();
    for (const q of [{cat: 'epartner'}, {cat: 'product'}, {}]) S.call(Object.assign({code: 'test-team-code', op: 'ioask', question: 'how long are medical reports valid?'}, q));
    assert.strictEqual(S.lastKbAI(), before);
  });
  S.props.ANTHROPIC_API_KEY = 'sim';
  t('only the owner can upload a knowledge base, and only a real one', () => {
    assert.strictEqual(S.call({code: 'test-team-code', op: 'ioput', name: 'kbuw', text: KBUW}).error, 'not_allowed');
    assert.strictEqual(S.call({code: 'test-owner-code', op: 'ioput', name: 'kbuw', text: '# Something else\n' + 'x'.repeat(6000)}).error, 'invalid_request');
    assert.strictEqual(S.call({code: 'test-owner-code', op: 'ioput', name: 'kbcs', text: KBUW}).error, 'invalid_request');
    assert.ok(S.call({code: 'test-owner-code', op: 'ioput', name: 'kbuw', text: KBUW}).ok);
  });
  t('Underwriting question: Claude gets the whole knowledge base as a cached system block', () => {
    const r = S.call({code: 'test-team-code', op: 'ioask', question: 'client BMI 35, need medical?', cat: 'uw'}), c = S.lastClaude().body, h = S.lastClaude().headers;
    assert.ok(r.kb); assert.strictEqual(r.stage, 'nb');
    assert.strictEqual(c.model, 'claude-opus-5-5');
    assert.strictEqual(c.system[0].text, KBUW);
    assert.deepStrictEqual(c.system[0].cache_control, {type: 'ephemeral', ttl: '1h'});
    assert.ok(/Part 0/.test(c.system[1].text) && /page number/.test(c.system[1].text) && /not_covered/.test(c.system[1].text));
    assert.ok(!c.system[1].cache_control, 'only the knowledge base block is cached');
    assert.strictEqual(h['anthropic-version'], '2026-10-21'); assert.strictEqual(c.output_config.format.type, 'json_schema');
    assert.ok(/AGENT QUESTION: client BMI 35/.test(c.messages[c.messages.length - 1].content.slice(-1)[0].text));
    const a = JSON.parse(r.text);
    assert.deepStrictEqual(a.sources, [1]); assert.strictEqual(a.stage, 'before_in_force'); assert.strictEqual(r.sources[0].h, 'FUG p.13');
  });
  t('follow-ups and photos go to Claude as chat turns and image blocks', () => {
    S.call({code: 'test-team-code', op: 'ioask', question: 'and if BMI 40?', cat: 'uw', history: [{q: 'client BMI 35, need medical?', a: 'Yes, ME from 33.'}], images: [IMG]});
    const m = S.lastClaude().body.messages;
    assert.deepStrictEqual(m.slice(0, 2).map(x => x.role), ['user', 'assistant']);
    assert.strictEqual(m[2].content[0].type, 'image');
  });
  for (const [label, q] of [['ePartner', {cat: 'epartner'}], ['Product', {cat: 'product'}], ['no category (Ask anything)', {}], ['Underwriting switched to "already in force"', {cat: 'uw', stage: 'cs'}], ['Customer service before its knowledge base is uploaded', {cat: 'cs'}]])
    t(`${label}: no knowledge base, no Claude call`, () => {
      const n = S.aiCalls(), cl = S.lastClaude(), r = S.call(Object.assign({code: 'test-team-code', op: 'ioask', question: 'how long are medical reports valid?'}, q));
      assert.ok(!r.kb); assert.strictEqual(S.lastClaude(), cl); assert.strictEqual(S.aiCalls(), n + 1);
    });
  t('not signed in: refused before anything is read or sent', () => {
    const n = S.aiCalls(), r = S.call({code: 'wrong-code', op: 'ioask', question: 'BMI limit?', cat: 'uw'});
    assert.strictEqual(r.error, 'unauthorized'); assert.strictEqual(S.aiCalls(), n);
  });
  const KBCS = path.join(__dirname, '..', 'private', 'build', 'customer-service-knowledge-base.md');
  const csText = fs.existsSync(KBCS) ? fs.readFileSync(KBCS, 'utf8') : null;
  if (csText) t('Customer service question: Claude gets Part 0 + only the picked topic', () => {
    assert.ok(S.call({code: 'test-owner-code', op: 'ioput', name: 'kbcs', text: csText}).ok);
    S.setPick(['5.1']);
    const r = S.call({code: 'test-team-code', op: 'ioask', question: 'client wants to surrender', cat: 'cs'}), sys = S.lastClaude().body.system[0].text;
    assert.ok(r.kb); assert.strictEqual(JSON.parse(r.text).stage, 'in_force');
    assert.ok(/## 5\.1 Policy Surrender/.test(sys) && /Part 0\. How the assistant/.test(sys) && !/## 5\.4 Policy Loan/.test(sys));
  });
  delete S.props.ANTHROPIC_API_KEY;
  if (csText) {
    t('Customer service (OpenAI): picker sees only the topic list, answer gets Part 0 + picked topics', () => {
      S.setPick(['5.4', '2.8']);
      S.call({code: 'test-team-code', op: 'ioask', question: '保单贷款利息多少？', cat: 'cs', history: [{q: 'client needs cash', a: 'Options: policy loan or surrender.'}]});
      const p = S.lastPick(), ins = S.lastKbAI().instructions;
      assert.ok(p && /5\.4 Policy Loan/.test(p.instructions) && p.instructions.length < 30000, 'topic list only');
      assert.ok(/Latest question: 保单贷款利息多少/.test(p.input) && /Earlier question: client needs cash/.test(p.input));
      assert.ok(/## 5\.4 Policy Loan/.test(ins) && /## 2\.8 Direct Credit/.test(ins) && !/## 1\.1 Appointment/.test(ins));
      assert.ok(ins.indexOf('## 2.8') < ins.indexOf('## 5.4'), 'sections stay in guide order');
      assert.ok(/# 5\. Cash values/.test(ins), 'part heading included');
      assert.ok(ins.length < csText.length / 4, 'much smaller than the whole knowledge base: ' + ins.length);
      assert.ok(ins.startsWith(csText.slice(0, 2000)), 'Part 0 first, so it stays cacheable');
    });
    t('Customer service: picker returns nothing → Part 0 only (it lists what is not covered)', () => {
      S.setPick([]);
      S.call({code: 'test-team-code', op: 'ioask', question: 'how do I claim my car insurance?', cat: 'cs'});
      const ins = S.lastKbAI().instructions;
      assert.ok(/Not in this knowledge base/.test(ins) && !/^## 1\.1 /m.test(ins));
    });
    t('Customer service: picker fails → keyword match; nothing matches → whole knowledge base', () => {
      S.setPick('fail');
      S.call({code: 'test-team-code', op: 'ioask', question: 'how to change nominee?', cat: 'cs'});
      let ins = S.lastKbAI().instructions;
      assert.ok(/## 1\.1 Appointment \/ Change of Nominee/.test(ins) && !/## 5\.4 Policy Loan/.test(ins));
      S.call({code: 'test-team-code', op: 'ioask', question: '提名人怎么改？', cat: 'cs'});
      ins = S.lastKbAI().instructions;
      assert.ok(ins.startsWith(csText) || ins.indexOf(csText) === 0, 'whole knowledge base as before');
      S.setPick(['5.4']);
    });
    t('Customer service: unknown or repeated topic ids are ignored, at most 4 topics', () => {
      S.setPick(['9.9', '1.1', '1.1', '1.2', '1.3', '1.4', '1.5']);
      S.call({code: 'test-team-code', op: 'ioask', question: 'nominee and address change', cat: 'cs'});
      const ins = S.lastKbAI().instructions;
      assert.strictEqual((ins.match(/^## \d+\.\d+ /gm) || []).length, 4);
      S.setPick(['5.4']);
    });
  }
  t('Underwriting: no topic picking (whole guide), rules ask for the 4-column condition table', () => {
    S.setPick(['5.4']);
    const r = S.call({code: 'test-team-code', op: 'ioask', question: 'client has varicose veins, can he buy insurance?', cat: 'uw'}), b = S.lastKbAI();
    assert.strictEqual(S.lastPick(), null, 'no picker call for underwriting');
    assert.ok(b.instructions.startsWith(KBUW));
    assert.ok(/UNDERWRITING CONSIDERATIONS/.test(b.instructions) && /UNDERWRITING REQUIREMENTS/.test(b.instructions) && /Best case/.test(b.instructions) && /Worst case/.test(b.instructions));
    assert.ok(b.text.format.schema.required.includes('condition'));
    const a = JSON.parse(r.text);
    assert.strictEqual(a.condition.name, 'Varicose veins 静脉曲张'); assert.strictEqual(a.condition.worst, 'Declined');
  });
  t('Underwriting non-condition question: empty condition is dropped from the answer', () => {
    const a = JSON.parse(S.call({code: 'test-team-code', op: 'ioask', question: 'how long are medical reports valid?', cat: 'uw'}).text);
    assert.ok(!('condition' in a));
  });
  t('Customer service rules never ask for a condition table', () => {
    S.call({code: 'test-team-code', op: 'ioask', question: 'policy loan interest', cat: 'cs'});
    assert.ok(!/UNDERWRITING CONSIDERATIONS/.test(S.lastKbAI().instructions) && /Always leave "condition" empty/.test(S.lastKbAI().instructions));
  });
}

console.log('\n18. Speed: knowledge-base questions skip the library; library files are read in parallel by remembered id');
{
  t('Underwriting and Customer service questions do not read the library files', () => {
    const r0 = S.driveReads();
    S.call({code: 'test-team-code', op: 'ioask', question: 'how long are medical reports valid?', cat: 'uw'});
    S.call({code: 'test-team-code', op: 'ioask', question: 'policy loan interest', cat: 'cs'});
    assert.strictEqual(S.driveReads() - r0, 2, 'one read each: its own knowledge base only');
  });
  t('a library question reads all library parts in one parallel batch, same answer sources as the plain read', () => {
    const q = 'how to check my commission statement';
    const r0 = S.driveReads(), a = S.call({code: 'test-team-code', op: 'ioask', question: q});
    const parts = Object.keys(S.files).filter(n => /^nnaio_lib_\d\.json$/.test(n)).length;
    assert.ok(parts >= 2); assert.strictEqual(S.driveReads() - r0, parts);
    S.setDriveFail(403);
    const b = S.call({code: 'test-team-code', op: 'ioask', question: q});
    S.setDriveFail(0);
    assert.deepStrictEqual(b.sources.map(x => x.h), a.sources.map(x => x.h), 'fallback (plain Drive read) gives the same sources');
    assert.strictEqual(S.cache.io_noapi, '1'); delete S.cache.io_noapi;
  });
  t('file ids are remembered, and forgotten when the owner uploads a new library', () => {
    S.call({code: 'test-team-code', op: 'ioask', question: 'how to change address'});
    assert.ok(S.cache['fid:nnaio_lib_1.json']);
    S.preload();
    assert.ok(!S.cache['fid:nnaio_lib_1.json'] && !S.cache['fid:nnaio_pack.json']);
    assert.ok(S.call({code: 'test-team-code', op: 'ioask', question: 'how to check my commission statement'}).sources.length);
  });
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
