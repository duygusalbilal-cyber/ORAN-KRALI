/* ODDS INTELLIGENCE — Bet365 tarihsel oran araştırma platformu
 * Veri: data/manifest.json + data/leagues/*.json (GitHub Actions ile football-data.co.uk'tan üretilir)
 * Kullanıcı içe aktarımları tarayıcıda IndexedDB'de saklanır; hiçbir aktarım mevcut kaydı silmez.
 */
'use strict';

/* ============================ BAHİSÇİ ============================ */
const BOOKS = { b365: { name: 'Bet365', pfx: 'B365', base: 'data/' }, b365r: { name: 'Bet365 İlk Kayıt', pfx: 'B365', base: 'data/books/b365r/' }, bw: { name: 'bwin', pfx: 'BW', base: 'data/books/bw/' }, bv: { name: 'BetVictor', pfx: 'BV', base: 'data/books/bv/' } };
const BOOK = (() => { let b = new URLSearchParams(location.search).get('b'); if (!BOOKS[b]) { try { b = localStorage.getItem('oi_book'); } catch {} } return BOOKS[b] ? b : 'b365'; })();
const BK = BOOKS[BOOK], DBASE = BK.base;
function setBook(b) { try { localStorage.setItem('oi_book', b); } catch {} const u = new URL(location.href); u.searchParams.set('b', b); location.href = u.toString(); }
/** Bet365 dışındaki bahisçilerde ekrandaki "Bet365/B365" yazılarını o bahisçinin adıyla değiştirir (data-keep işaretli alanlar hariç) */
function relabel(root) {
  if (BOOK === 'b365' || BOOK === 'b365r' || !root) return;
  const re = /Bet365|B365/g, w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());) { if (!re.test(n.nodeValue)) continue; re.lastIndex = 0; if (n.parentElement?.closest('[data-keep]')) continue; n.nodeValue = n.nodeValue.replace(re, m => m === 'Bet365' ? BK.name : BK.pfx); }
}
if (BOOK !== 'b365' && BOOK !== 'b365r') { const mo = new MutationObserver(ms => { for (const m of ms) for (const nd of m.addedNodes) relabel(nd.nodeType === 1 ? nd : nd.parentElement); }); addEventListener('DOMContentLoaded', () => mo.observe(document.body, { childList: true, subtree: true })); mo.observe(document.documentElement, { childList: true, subtree: true }); }

/* ============================ ALANLAR ============================ */
const ODDS = ['oH','oD','oA','cH','cD','cA','oO','oU','cO','cU','ahH','ahA','cahH','cahA','iH','iD','iA','kY','kN','i05O','i05U','i15O','i15U'];
const LINES = ['ahL','cahL']; // Asya handikap çizgisi (eksi/sıfır olabilir)
const isLine = k => LINES.includes(k);
const okVal = (k, x) => isLine(k) ? isFinite(x) : x > 1;
const GOALS = ['fh','fa','hh','ha'];
const FIELD = {
  oH:'MS 1 Açılış*', oD:'MS X Açılış*', oA:'MS 2 Açılış*',
  cH:'MS 1 Kapanış', cD:'MS X Kapanış', cA:'MS 2 Kapanış',
  oO:'2.5 Üst Açılış*', oU:'2.5 Alt Açılış*', cO:'2.5 Üst Kapanış', cU:'2.5 Alt Kapanış',
  iH:'İY 1', iD:'İY X', iA:'İY 2', kY:'KG Var', kN:'KG Yok',
  ahL:'AH Çizgi Açılış*', ahH:'AH Ev Açılış*', ahA:'AH Dep Açılış*', cahL:'AH Çizgi Kapanış', cahH:'AH Ev Kapanış', cahA:'AH Dep Kapanış',
  i05O:'İY 0.5 Üst', i05U:'İY 0.5 Alt', i15O:'İY 1.5 Üst', i15U:'İY 1.5 Alt',
};
const GROUPS = [
  {t:'MS 1X2 · Açılış (erken)*', f:['oH','oD','oA']},
  {t:'MS 1X2 · Kapanış', f:['cH','cD','cA']},
  {t:'2.5 Üst/Alt · Açılış*', f:['oO','oU']},
  {t:'2.5 Üst/Alt · Kapanış', f:['cO','cU']},
  {t:'Asya Handikap · Açılış*', f:['ahL','ahH','ahA']},
  {t:'Asya Handikap · Kapanış', f:['cahL','cahH','cahA']},
  {t:'İY 1X2', f:['iH','iD','iA'], imp:1},
  {t:'Karşılıklı Gol', f:['kY','kN'], imp:1},
  {t:'İY Gol Üst/Alt', f:['i05O','i05U','i15O','i15U'], imp:1},
];
const REL = {2:['Bet365 etiketli arşiv','real'], 1:['Kullanıcı beyanı Bet365','user'], 0:['Bahisçi belirsiz','unk']};
const C = {H:'var(--home)', D:'var(--draw)', A:'var(--away)', acc:'var(--acc)', gold:'var(--gold)'};
const HEX = {H:'#5b8cff', D:'#b4a5ff', A:'#ff9f5a', acc:'#35d3c0', gold:'#e8b04a', g:'#2fcf7f', r:'#ef5a5a'};

/* ============================ YARDIMCILAR ============================ */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pf = v => { if (v == null) return NaN; const x = parseFloat(String(v).trim().replace(',', '.')); return isFinite(x) ? x : NaN; };
const P = (k, n, d = 1) => n ? (100 * k / n).toFixed(d) : '–';
const F2 = x => isFinite(x) ? x.toFixed(2) : '–';
const NF = n => Number(n).toLocaleString('tr-TR');
const normTeam = s => String(s || '').toLowerCase().replace(/[^a-z0-9ğüşöçıİ]/g, '');
const fold = s => String(s || '').toLowerCase().replace(/ı/g,'i').replace(/İ/g,'i').replace(/ş/g,'s').replace(/ğ/g,'g').replace(/ü/g,'u').replace(/ö/g,'o').replace(/ç/g,'c').replace(/[^a-z0-9<>.]/g,'');
const ls = { get(k, d) { try { const v = localStorage.getItem('oi_' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
             set(k, v) { try { localStorage.setItem('oi_' + k, JSON.stringify(v)); } catch {} } };
function wilson(k, n, z = 1.96) {
  if (!n) return [NaN, NaN];
  const p = k / n, d = 1 + z * z / n, c = (p + z * z / (2 * n)) / d, h = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d;
  return [Math.max(0, c - h), Math.min(1, c + h)];
}
const ciTxt = (k, n) => { const [a, b] = wilson(k, n); return n ? `%95 GA: ${(a*100).toFixed(1)}–${(b*100).toFixed(1)}` : ''; };
function dateInt(s) { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ''); return m ? +(m[1] + m[2] + m[3]) : 0; }
function dateStr(i) { const s = String(i); return `${s.slice(0,4)}-${s.slice(4,6)}-${s.slice(6,8)}`; }
function parseDateAny(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'number' && v > 20000 && v < 80000) { const d = new Date(Date.UTC(1899, 11, 30) + v * 864e5); return d.toISOString().slice(0, 10); }
  const s = String(v).trim();
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(s);
  if (m) return `${m[1]}-${m[2].padStart(2,'0')}-${m[3].padStart(2,'0')}`;
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/.exec(s);
  if (m) { let y = m[3]; if (y.length === 2) y = (+y > 50 ? '19' : '20') + y; return `${y}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`; }
  return null;
}
const seasonYear = s => { const m = /^(\d{4})/.exec(s || ''); return m ? +m[1] : 0; };

/* ============================ VERİ DEPOSU (sütunsal) ============================ */
const DB = {
  n: 0, cap: 0, keys: new Map(),
  leagues: [], lgIdx: new Map(), seasons: [], seIdx: new Map(), teams: [], tmIdx: new Map(),
  sources: [], cols: {}, ver: 0,
  init(cap = 1024) {
    this.cap = cap;
    this.cols = { lg: new Uint16Array(cap), se: new Uint16Array(cap), dt: new Int32Array(cap), ht: new Int32Array(cap), at: new Int32Array(cap),
                  src: new Uint8Array(cap), rel: new Uint8Array(cap) };
    for (const k of [...ODDS, ...LINES]) this.cols[k] = new Float32Array(cap).fill(NaN);
    for (const k of GOALS) this.cols[k] = new Int8Array(cap).fill(-1);
  },
  grow(min) {
    let cap = this.cap; while (cap < min) cap *= 2;
    for (const k in this.cols) { const o = this.cols[k], a = new o.constructor(cap); if (o instanceof Float32Array) a.fill(NaN); else if (o instanceof Int8Array) a.fill(-1); a.set(o); this.cols[k] = a; }
    this.cap = cap;
  },
  league(code, meta = {}) {
    let i = this.lgIdx.get(code);
    if (i == null) { i = this.leagues.length; this.leagues.push({ code, name: meta.name || code, country: meta.country || '', type: meta.type || 'user', n: 0 }); this.lgIdx.set(code, i); }
    else if (meta.name && this.leagues[i].name === code) Object.assign(this.leagues[i], meta);
    return i;
  },
  season(s) { s = s || '?'; let i = this.seIdx.get(s); if (i == null) { i = this.seasons.length; this.seasons.push(s); this.seIdx.set(s, i); } return i; },
  team(t) { let i = this.tmIdx.get(t); if (i == null) { i = this.teams.length; this.teams.push(t); this.tmIdx.set(t, i); } return i; },
  /** rec: {d,s,h,a,fh,fa,hh,ha, oH...} — dönüş: 'add' | 'dup' | 'bad' ; mevcut kayıt asla silinmez */
  put(rec, lgCode, src, rel, stats) {
    const d = dateInt(rec.d); if (!d || !rec.h || !rec.a) { stats && stats.bad++; return 'bad'; }
    const lg = this.league(lgCode);
    const key = lg + '|' + d + '|' + normTeam(rec.h) + '|' + normTeam(rec.a);
    let i = this.keys.get(key), C = this.cols;
    if (i != null) {
      stats && stats.dup++;
      // yalnızca boş alanları doldur; doğrulanmış kayıtların oranları daha düşük güvenilirlikli kaynakla değiştirilmez
      for (const k of ODDS) { const v = rec[k]; if (v != null && v > 1 && isNaN(C[k][i])) { if (rel >= C.rel[i] || k[0] === 'i' || k[0] === 'k') { C[k][i] = v; stats && stats.filled++; } } }
      for (const k of GOALS) { const v = rec[k]; if (v != null && v >= 0 && C[k][i] < 0) { C[k][i] = v; stats && stats.filled++; } }
      for (const k of LINES) { const v = rec[k]; if (v != null && isFinite(v) && isNaN(C[k][i]) && rel >= C.rel[i]) { C[k][i] = v; stats && stats.filled++; } }
      return 'dup';
    }
    if (this.n >= this.cap) this.grow(this.n + 1);
    i = this.n++;
    C.lg[i] = lg; C.se[i] = this.season(rec.s || (rec.d || '').slice(0, 4)); C.dt[i] = d;
    C.ht[i] = this.team(rec.h); C.at[i] = this.team(rec.a); C.src[i] = src; C.rel[i] = rel;
    for (const k of ODDS) { const v = rec[k]; C[k][i] = v != null && v > 1 ? v : NaN; }
    for (const k of GOALS) { const v = rec[k]; C[k][i] = v != null && v >= 0 && v < 100 ? v : -1; }
    for (const k of LINES) { const v = rec[k]; C[k][i] = v != null && v !== '' && isFinite(v) ? +v : NaN; }
    this.keys.set(key, i); this.leagues[lg].n++;
    stats && stats.add++;
    return 'add';
  },
};
DB.init(4096);

/* ============================ IndexedDB (kullanıcı aktarımları) ============================ */
const IDB = {
  db: null,
  open() { return new Promise(res => { try { const r = indexedDB.open(BOOK === 'b365' ? 'odds-intel' : 'odds-intel-' + BOOK, 1); r.onupgradeneeded = () => r.result.createObjectStore('imports', { keyPath: 'id' }); r.onsuccess = () => { this.db = r.result; res(true); }; r.onerror = () => res(false); } catch { res(false); } }); },
  all() { return new Promise(res => { if (!this.db) return res([]); const q = this.db.transaction('imports').objectStore('imports').getAll(); q.onsuccess = () => res(q.result || []); q.onerror = () => res([]); }); },
  put(o) { return new Promise(res => { if (!this.db) return res(false); const t = this.db.transaction('imports', 'readwrite'); t.objectStore('imports').put(o); t.oncomplete = () => res(true); t.onerror = () => res(false); }); },
  del(id) { return new Promise(res => { if (!this.db) return res(false); const t = this.db.transaction('imports', 'readwrite'); t.objectStore('imports').delete(id); t.oncomplete = () => res(true); }); },
};

/* ============================ YÜKLEME ============================ */
const S = { manifest: null, loaded: 0, total: 0, ready: false, err: null, imports: [] };
function setStatus(txt, cls = '') { const el = $('#status'); el.className = 'pill ' + cls; el.innerHTML = `<span class="dot"></span><span>${txt}</span>`; }
function setLoad(p) { $('#loadbar').style.width = (p * 100) + '%'; if (p >= 1) setTimeout(() => $('#loadbar').style.width = '0', 600); }

async function loadAll() {
  DB.sources[0] = BOOK === 'b365r' ? {id:0,name:'OddsPapi · Bet365',url:'https://oddspapi.io',rel:2} : { id: 0, name: 'football-data.co.uk · ' + BK.name, url: 'https://www.football-data.co.uk/data.php', rel: 2 };
  try {
    const r = await fetch(DBASE + 'manifest.json', { cache: 'no-cache' });
    if (!r.ok) throw new Error('manifest ' + r.status);
    S.manifest = await r.json();
  } catch (e) { S.err = 'nomanifest'; }
  if (S.manifest) {
    if (BOOK==='b365') {
      for(const [i,src,name] of [[1,'snapshot','OddsPortal · ronaldoaf · kayıt zamanı belirsiz'],[2,'vig','VigArchive · ilk ve son fiyat'],[3,'egy','VigArchive · Mısır']]){
        const meta=Object.values(S.manifest.leagues).find(l=>l.source===src);
        DB.sources[i]={id:i,name,url:meta?.source_url,rel:2};
      }
    }
    if(S.manifest.total_matches>DB.cap) DB.grow(S.manifest.total_matches);
    S.failed=[];
    const codes = Object.keys(S.manifest.leagues).sort((a, b) => S.manifest.leagues[b].matches - S.manifest.leagues[a].matches);
    for (const c of codes) DB.league(c, S.manifest.leagues[c]);
    S.total = codes.length;
    // Shared downloads, with individual JSON fallback for older browsers.
    const packs=new Map();
    async function readLeague(code,m){
      if(m.pack&&typeof DecompressionStream!=='undefined'){
        if(!packs.has(m.pack))packs.set(m.pack,(async()=>{
          const response=await fetch(DBASE+'packs/'+m.pack);
          if(!response.ok||!response.body)return null;
          return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).json();
        })().catch(()=>null));
        const pack=await packs.get(m.pack);
        if(pack?.[code]?.rows.length===m.matches){
          const league=pack[code]; delete pack[code]; return league;
        }
      }
      const r=await fetch(DBASE+'leagues/'+code+'.json?v='+(m.sha||''));
      if(!r.ok)throw Error(code);
      return r.json();
    }
    let k = 0;
    const work = async () => {
      while (k < codes.length) {
        if(k%12===0)await new Promise(r=>setTimeout(r,0));
        if(k>=codes.length)break;
        const code = codes[k++], m = S.manifest.leagues[code];
        try {
          const j = await readLeague(code,m), ci = {}; j.cols.forEach((c, i) => ci[c] = i);
          for (const row of j.rows) {
            const rec = {}; for (const c in ci) rec[c] = row[ci[c]];
            DB.put(rec, code, ({snapshot:1,vig:2,egy:3})[m.source] || 0, 2);
          }
        } catch (e) { S.failed.push(code); console.warn('lig yüklenemedi', code, e); }
        S.loaded++; setLoad(S.loaded / S.total);
        setStatus(`Yükleniyor ${S.loaded}/${S.total} lig · ${NF(DB.n)} maç`, 'warn');
      }
    };
    await Promise.all(Array.from({length:6}, work));
  }
  await IDB.open();
  S.imports = await IDB.all();
  for (const im of S.imports) applyImport(im, null);
  S.ready = true; DB.ver++;
  const real = countRel(2);
  if (S.failed?.length) setStatus(NF(DB.n)+' maç · yüklenemeyen lig '+S.failed.length,'warn');
  else if (DB.n) setStatus(`${NF(real)} gerçek Bet365 maçı${DB.n - real ? ' · ' + NF(DB.n - real) + ' içe aktarım' : ''}`, 'ok');
  else setStatus('Veritabanı boş', 'err');
  render();
}
function countRel(r) { let c = 0; for (let i = 0; i < DB.n; i++) if (DB.cols.rel[i] === r) c++; return c; }
function applyImport(im, stats) {
  const sid = DB.sources.length;
  DB.sources.push({ id: sid, name: im.name, url: im.url || '', rel: im.rel, importId: im.id, date: im.date });
  im._sid = sid;
  for (const r of im.records) DB.put(r, r.lg || im.league || 'USER', sid, im.rel, stats);
}

/* ============================ FİLTRE (global) ============================ */
const G = Object.assign({ leagues: [], y1: 0, y2: 9999, minRel: 1, team: '' }, ls.get('G', {}));
let baseCache = { sig: '', idx: null };
function baseIdx() {
  const sig = JSON.stringify(G) + DB.ver + ':' + DB.n;
  if (baseCache.sig === sig) return baseCache.idx;
  const C = DB.cols, mask = new Uint8Array(DB.leagues.length);
  if (G.leagues.length) for (const c of G.leagues) { const i = DB.lgIdx.get(c); if (i != null) mask[i] = 1; } else mask.fill(1);
  const syear = DB.seasons.map(seasonYear);
  const tset = G.team ? new Set(DB.teams.map((t, i) => fold(t).includes(fold(G.team)) ? i : -1).filter(i => i >= 0)) : null;
  const out = new Int32Array(DB.n); let k = 0;
  for (let i = 0; i < DB.n; i++) {
    if (!mask[C.lg[i]] || C.rel[i] < G.minRel) continue;
    const y = syear[C.se[i]]; if (y < G.y1 || y > G.y2) continue;
    if (tset && !tset.has(C.ht[i]) && !tset.has(C.at[i])) continue;
    out[k++] = i;
  }
  baseCache = { sig, idx: out.subarray(0, k) };
  return baseCache.idx;
}
function filterBar(onChange) {
  const years = DB.seasons.map(seasonYear).filter(Boolean); const ymin = Math.min(...years, 2000), ymax = Math.max(...years, 2026);
  const lgs = DB.leagues.filter(l => l.n).sort((a, b) => (a.country + a.name).localeCompare(b.country + b.name, 'tr'));
  const el = document.createElement('div'); el.className = 'card'; el.style.marginBottom = '14px';
  el.innerHTML = `<h3>Filtreler <span class="tag">${G.leagues.length ? G.leagues.length + ' lig' : 'Tüm ligler'}</span></h3>
    <div class="chips" id="fl">${lgs.map(l => `<span class="chip ${G.leagues.includes(l.code) ? 'on' : ''}" data-c="${esc(l.code)}">${esc(l.country)} ${esc(l.name)}<small>${NF(l.n)}</small></span>`).join('')}</div>
    <div class="row" style="margin-top:12px">
      <div class="fld"><label>Sezon başı (yıl)</label><div class="rng"><input id="fy1" inputmode="numeric" value="${G.y1 > ymin ? G.y1 : ymin}"><span>–</span><input id="fy2" inputmode="numeric" value="${G.y2 < ymax ? G.y2 : ymax}"></div></div>
      <div class="fld" style="min-width:160px"><label>Takım (opsiyonel)</label><input id="ftm" placeholder="ör. Galatasaray" value="${esc(G.team)}"></div>
      <div class="fld"><label>Veri güvenilirliği</label><select id="frel" class="sel"><option value="2">Yalnızca doğrulanmış Bet365</option><option value="1">+ Kullanıcı beyanı Bet365</option><option value="0">+ Bahisçi belirsiz (Bet365 değil)</option></select></div>
      <button class="btn sm" id="fclr">Ligleri temizle</button>
    </div>`;
  el.querySelector('#frel').value = G.minRel;
  const commit = () => { ls.set('G', G); onChange(); };
  el.querySelector('#fl').onclick = e => { const c = e.target.closest('.chip'); if (!c) return; const code = c.dataset.c; G.leagues = G.leagues.includes(code) ? G.leagues.filter(x => x !== code) : [...G.leagues, code]; c.classList.toggle('on'); el.querySelector('h3 .tag').textContent = G.leagues.length ? G.leagues.length + ' lig' : 'Tüm ligler'; commit(); };
  el.querySelector('#fy1').onchange = e => { G.y1 = +e.target.value || 0; commit(); };
  el.querySelector('#fy2').onchange = e => { G.y2 = +e.target.value || 9999; commit(); };
  el.querySelector('#ftm').onchange = e => { G.team = e.target.value.trim(); commit(); };
  el.querySelector('#frel').onchange = e => { G.minRel = +e.target.value; commit(); };
  el.querySelector('#fclr').onclick = () => { G.leagues = []; commit(); render(); };
  return el;
}

/* ============================ İSTATİSTİK MOTORU ============================ */
function res(i) { const C = DB.cols, h = C.fh[i], a = C.fa[i]; return h < 0 || a < 0 ? null : h > a ? 'H' : h < a ? 'A' : 'D'; }
function hres(i) { const C = DB.cols, h = C.hh[i], a = C.ha[i]; return h < 0 || a < 0 ? null : h > a ? 'H' : h < a ? 'A' : 'D'; }
const RK = { H: '1', D: 'X', A: '2' };
function implied(i, pre) { // normalize edilmiş ima edilen olasılıklar
  const C = DB.cols, a = C[pre + 'H'][i], b = C[pre + 'D'][i], c = C[pre + 'A'][i];
  if (!(a > 1 && b > 1 && c > 1)) return null;
  const s = 1 / a + 1 / b + 1 / c; return { H: 1 / a / s, D: 1 / b / s, A: 1 / c / s, m: s - 1 };
}
function stats(idx) {
  const C = DB.cols, st = { n: idx.length, ft: 0, H: 0, D: 0, A: 0, goals: 0, o25: 0, btts: 0, ht: 0, hH: 0, hD: 0, hA: 0, h05: 0, h15: 0,
    htft: {}, score: {}, ghist: new Array(8).fill(0), imp: { o: { H: 0, D: 0, A: 0, n: 0, m: 0 }, c: { H: 0, D: 0, A: 0, n: 0, m: 0 } },
    roi: { o: { H: [0, 0], D: [0, 0], A: [0, 0], O: [0, 0], U: [0, 0] }, c: { H: [0, 0], D: [0, 0], A: [0, 0], O: [0, 0], U: [0, 0] } },
    lg: {}, rel: [0, 0, 0], ah: { n: 0, W: 0, HW: 0, P: 0, HL: 0, L: 0, src: { o: 0, c: 0 } } };
  for (const i of idx) {
    st.rel[C.rel[i]]++;
    st.lg[C.lg[i]] = (st.lg[C.lg[i]] || 0) + 1;
    const r = res(i);
    if (r) {
      st.ft++; st[r]++; const g = C.fh[i] + C.fa[i]; st.goals += g; if (g > 2.5) st.o25++; if (C.fh[i] > 0 && C.fa[i] > 0) st.btts++;
      st.ghist[Math.min(7, g)]++; const sc = C.fh[i] + '-' + C.fa[i]; st.score[sc] = (st.score[sc] || 0) + 1;
      for (const p of ['o', 'c']) {
        const im = implied(i, p);
        if (im) { const t = st.imp[p]; t.H += im.H; t.D += im.D; t.A += im.A; t.m += im.m; t.n++; }
        for (const o of ['H', 'D', 'A']) { const od = C[p + o][i]; if (od > 1) { const R = st.roi[p][o]; R[0]++; R[1] += (r === o ? od - 1 : -1); } }
        const oo = C[p + 'O'][i], ou = C[p + 'U'][i];
        if (oo > 1) { const R = st.roi[p].O; R[0]++; R[1] += g > 2.5 ? oo - 1 : -1; }
        if (ou > 1) { const R = st.roi[p].U; R[0]++; R[1] += g < 2.5 ? ou - 1 : -1; }
      }
      { const lo = C.ahL[i], lc = C.cahL[i], L = isFinite(lo) ? lo : lc;
        if (isFinite(L)) { const a = st.ah; a.n++; a.src[isFinite(lo) ? 'o' : 'c']++; const m = C.fh[i] - C.fa[i] + L; if (m > 0.3) a.W++; else if (m > 0.1) a.HW++; else if (m > -0.1) a.P++; else if (m > -0.3) a.HL++; else a.L++; } }
      const hr = hres(i);
      if (hr) { st.ht++; st['h' + hr]++; const hg = C.hh[i] + C.ha[i]; if (hg > 0.5) st.h05++; if (hg > 1.5) st.h15++; const k = RK[hr] + '/' + RK[r]; st.htft[k] = (st.htft[k] || 0) + 1; }
    }
  }
  return st;
}

/* ============================ GRAFİKLER (SVG) ============================ */
function niceMax(v) { if (!(v > 0)) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))), r = v / p; return (r <= 1 ? 1 : r <= 2 ? 2 : r <= 2.5 ? 2.5 : r <= 5 ? 5 : 10) * p; }
function chartFrame(W, H, L, B, ymin, ymax, fmt, ticks = 4) {
  let s = '';
  for (let t = 0; t <= ticks; t++) {
    const v = ymin + (ymax - ymin) * t / ticks, y = H - B - (H - B - 10) * t / ticks;
    s += `<line x1="${L}" x2="${W - 6}" y1="${y}" y2="${y}" stroke="#1f2733" stroke-width="1"/><text x="${L - 6}" y="${y + 3}" fill="#667286" font-size="10" text-anchor="end" font-family="JetBrains Mono">${fmt(v)}</text>`;
  }
  return s;
}
function lineChart({ labels, series, h = 230, fmt = v => v.toFixed(0), ymin, ymax }) {
  const W = 680, H = h, L = 44, B = 26, n = labels.length; if (!n) return '<div class="empty">Veri yok</div>';
  const all = series.flatMap(s => s.values.filter(isFinite));
  const lo = ymin ?? Math.min(0, ...all), hi = ymax ?? niceMax(Math.max(...all, 0.0001));
  const X = i => L + (n === 1 ? (W - L - 10) / 2 : (W - L - 14) * i / (n - 1)), Y = v => H - B - (H - B - 10) * (v - lo) / (hi - lo || 1);
  let s = chartFrame(W, H, L, B, lo, hi, fmt);
  const step = Math.ceil(n / 12);
  labels.forEach((l, i) => { if (i % step === 0 || i === n - 1) s += `<text x="${X(i)}" y="${H - 8}" fill="#667286" font-size="10" text-anchor="middle">${esc(l)}</text>`; });
  for (const se of series) {
    let d = '', pen = false;
    se.values.forEach((v, i) => { if (isFinite(v)) { d += (pen ? 'L' : 'M') + X(i).toFixed(1) + ',' + Y(v).toFixed(1); pen = true; } else pen = false; });
    s += `<path d="${d}" fill="none" stroke="${se.color}" stroke-width="2" stroke-linejoin="round"/>`;
    se.values.forEach((v, i) => { if (isFinite(v) && n <= 40) s += `<circle cx="${X(i)}" cy="${Y(v)}" r="2.5" fill="${se.color}"><title>${esc(se.name)} ${esc(labels[i])}: ${fmt(v)}</title></circle>`; });
  }
  return `<div class="chart"><svg viewBox="0 0 ${W} ${H}">${s}</svg></div><div class="legend">${series.map(x => `<span><i style="background:${x.color}"></i>${esc(x.name)}</span>`).join('')}</div>`;
}
function barChart({ labels, series, h = 230, stacked = false, fmt = v => v.toFixed(0), ymax }) {
  const W = 680, H = h, L = 44, B = 26, n = labels.length; if (!n) return '<div class="empty">Veri yok</div>';
  const tot = labels.map((_, i) => stacked ? series.reduce((a, s) => a + (s.values[i] || 0), 0) : Math.max(...series.map(s => s.values[i] || 0)));
  const hi = ymax ?? niceMax(Math.max(...tot, 0.0001));
  const bw = (W - L - 10) / n, Y = v => (H - B - 10) * v / hi;
  let s = chartFrame(W, H, L, B, 0, hi, fmt);
  const step = Math.ceil(n / 12);
  labels.forEach((l, i) => {
    const x0 = L + bw * i + bw * 0.12, w = bw * 0.76;
    if (stacked) { let acc = 0; series.forEach(se => { const v = se.values[i] || 0, hh = Y(v); s += `<rect x="${x0}" y="${H - B - Y(acc) - hh}" width="${w}" height="${Math.max(0, hh)}" fill="${se.color}" rx="1.5"><title>${esc(l)} · ${esc(se.name)}: ${fmt(v)}</title></rect>`; acc += v; }); }
    else { const k = series.length, sw = w / k; series.forEach((se, j) => { const v = se.values[i] || 0, hh = Y(v); s += `<rect x="${x0 + sw * j}" y="${H - B - hh}" width="${Math.max(1, sw - 1)}" height="${Math.max(0, hh)}" fill="${se.color}" rx="1.5"><title>${esc(l)} · ${esc(se.name)}: ${fmt(v)}</title></rect>`; }); }
    if (i % step === 0 || i === n - 1) s += `<text x="${x0 + w / 2}" y="${H - 8}" fill="#667286" font-size="10" text-anchor="middle">${esc(l)}</text>`;
  });
  return `<div class="chart"><svg viewBox="0 0 ${W} ${H}">${s}</svg></div>${series.length > 1 ? `<div class="legend">${series.map(x => `<span><i style="background:${x.color}"></i>${esc(x.name)}</span>`).join('')}</div>` : ''}`;
}
function bar3(st) {
  if (!st.ft) return '<div class="empty">Sonuç verisi yok</div>';
  const seg = (k, c) => { const p = 100 * st[k] / st.ft; return `<div style="width:${p}%;background:${c}">${p >= 9 ? RK[k] + ' %' + p.toFixed(0) : ''}</div>`; };
  return `<div class="bar3">${seg('H', HEX.H)}${seg('D', HEX.D)}${seg('A', HEX.A)}</div>`;
}
function hbar(label, k, n, color, mark) {
  const p = n ? 100 * k / n : 0, [a, b] = wilson(k, n);
  return `<div class="hb"><span>${label}</span><div class="tr"><i style="width:${p}%;background:${color}"></i>${mark != null ? `<em style="left:${mark}%" title="İma edilen"></em>` : ''}</div><span class="v" style="${color === HEX.g ? 'color:var(--down);font-weight:800' : ''}">%${p.toFixed(1)}</span></div>
    ${n ? `<div class="muted mono" style="font-size:10.5px;margin:-3px 0 6px 78px">${k}/${n} · GA ${(a * 100).toFixed(1)}–${(b * 100).toFixed(1)}</div>` : ''}`;
}

/* ============================ GÖRÜNÜMLER ============================ */
const ICON = {
  tools: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z"/></svg>',
  today: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><circle cx="12" cy="15" r="1.6" fill="currentColor"/></svg>',
  dash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  move: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 17l5-5 4 4 8-8"/><path d="M15 8h5v5"/></svg>',
  stats: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
  data: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/></svg>',
  src: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 4h12l4 4v12H4z"/><path d="M8 12h8M8 16h6M8 8h4"/></svg>',
};
const VIEWS = [
  { id: 'desk', t: 'Oran Kralı', sub: 'Futbol  /  Tarihsel oran masası', ic: 'dash', short: 'Masa' },
  { id: 'surprise', t: 'Sürpriz İY/MS', sub: 'Bet365 · Bugün ve yarın · Türkiye saati', ic:'move', short:'Sürpriz' },
  { id: 'form', t: 'Takım karşılaştır', sub: 'Form · gol dağılımı · karşılıklı gol · ikili geçmiş', ic:'stats', short:'Form' },
  { id: 'tracks', t: 'Bet365 zaman çizgisi', sub: 'Maç öncesi • 2018–2026 • bağımsız tarihsel kayıtlar', ic:'move', short:'Zaman' },
  { id: 'multi', t: 'Çoklu analiz', sub: 'Aynı tarih sınırı ile farklı oran gruplarını karşılaştır', ic:'search', short:'Çoklu' },
  { id: 'toto', t: '15 maç hesabı', sub: 'Tam sistem dağılımı · elle girilen sonuçlar', ic:'tools', short:'15 maç' },
  { id: 'guide', t: 'Yöntem ve sözlük', sub: 'Kaynaklar, örneklem ve sınırlamalar', ic:'data', short:'Rehber' },
  { id: 'lab', t: 'Hesaplayıcılar', sub: 'Marj, olasılık, oran değişimi ve Poisson skor modeli', ic: 'stats', short: 'Hesap' },
  { id: 'today', t: 'Bugünün Maçları', sub: 'Günlük bülten ve benzer geçmiş maçlar', ic: 'today', short: 'Bugün' },
  { id: 'tools', t: 'Araçlar', sub: 'Güvenilir maçlar, oran hareketi arama, takım & karşılaşma, tahmin günlüğü', ic: 'tools', short: 'Araçlar' },
  { id: 'manual', t: 'Oran Gir', sub: 'Oranları seç → birebir aynı oranlarla açılmış geçmiş maçlar', ic: 'search', short: 'Oran Gir' },
  { id: 'dash', t: 'Panel', sub: 'Veritabanı özeti ve kapsam', ic: 'dash', short: 'Panel' },
  { id: 'search', t: 'Benzer Oranlar', sub: 'Oran aralığına uyan geçmiş maçlar ve sonuç dağılımı', ic: 'search', short: 'Ara' },
  { id: 'move', t: 'Oran Hareketi', sub: 'Açılış (erken) → kapanış değişimi ve sonuç ilişkisi', ic: 'move', short: 'Hareket' },
  { id: 'stats', t: 'Analiz Merkezi', sub: 'Lig, sezon, oran bandı ve takım istatistikleri', ic: 'stats', short: 'Analiz' },
  { id: 'data', t: 'Veri Merkezi', sub: 'Kapsam, içe aktarma, mükerrer ve eksik veri kontrolü', ic: 'data', short: 'Veri' },
  { id: 'src', t: 'Kaynak Araştırması', sub: 'İncelenen ücretsiz ve ücretli kaynaklar', ic: 'src', short: 'Kaynak' },
];
/** Menüde gösterilmeyen sekmeler (kod duruyor; geri açmak için listeden çıkarmak yeterli) */
const HIDDEN = ['src'];
let VIEW = (location.hash || '#desk').slice(1); if (HIDDEN.includes(VIEW)) VIEW = 'today'; if (!VIEWS.find(v => v.id === VIEW)) VIEW = 'today';
function nav() {
  const mk = small => VIEWS.filter(v => !HIDDEN.includes(v.id)).map(v => `<button data-v="${v.id}" class="${v.id === VIEW ? 'on' : ''}">${ICON[v.ic]}${small ? v.short : v.t}</button>`).join('');
  $('#nav').innerHTML = mk(false); $('#bnav').innerHTML = mk(true);
  for (const b of document.querySelectorAll('[data-v]')) b.onclick = () => { VIEW = b.dataset.v; location.hash = VIEW; render(); window.scrollTo(0, 0); };
}
function render() {
  document.querySelector('.archive-info')?.remove();
  nav(); const v = VIEWS.find(x => x.id === VIEW);
  $('#title').textContent = v.t; $('#subtitle').textContent = v.sub;
  $('#bookbar').innerHTML = Object.entries(BOOKS).map(([k, b]) => `<button data-book="${k}" class="${k === BOOK ? 'on' : ''}">${b.name}</button>`).join('');
  $('#bookbar').querySelectorAll('[data-book]').forEach(x => x.onclick = () => { if (x.dataset.book !== BOOK) setBook(x.dataset.book); });
  document.querySelector('.brand small').textContent = BK.name.toUpperCase() + ' ARŞİVİ';
  const root = $('#view'); root.innerHTML = '';
  $('#bnav .on')?.scrollIntoView({block:'nearest',inline:'nearest'});
  if (!S.ready) { root.innerHTML = `<div class="empty">Veritabanı yükleniyor…<div class="progress"><i style="width:${S.total ? 100 * S.loaded / S.total : 5}%"></i></div></div>`; return; }
  if(BOOK==='b365'&&['manual','today','move','tools','search','stats','data','dash'].includes(VIEW)){
    const info=document.createElement('div');info.className='note info archive-info';
    info.textContent='Arşivde Açılış* alanı erken, ilk veya zamanı belirsiz tek fiyatı gösterir. Kaynak ayrıntısı maç kartındadır. Tek fiyatlar hareket hesabına girmez.';
    root.before(info);
  }
  ({ surprise:surpriseView, form:teamForm,tracks:trackView,multi:multiView,toto:totoView,guide:guideView,desk: oddsDesk, lab: oddsLab, today: vToday, tools: vTools, manual: vManual, dash: vDash, search: vSearch, move: vMove, stats: vStats, data: vData, src: vSrc })[VIEW](root);
}
function emptyDB(root) {
  root.insertAdjacentHTML('beforeend', `<div class="empty"><h3 style="color:var(--tx)">Henüz gerçek veri yüklenmedi</h3>
    <p>Gerçek Bet365 verileri GitHub Actions tarafından football-data.co.uk'tan otomatik indirilir (<span class="mono">.github/workflows/update-data.yml</span>). İlk çalıştırma birkaç dakika sürer; tamamlanınca bu sayfayı yenileyin.</p>
    <p>Beklerken <b>Veri Merkezi</b>'nden kendi CSV / Excel / JSON dosyanızı içe aktarabilirsiniz.</p>
    <p class="muted">Bu platform hiçbir zaman örnek/sahte veri göstermez.</p></div>`);
}

/* ---------- PANEL ---------- */
function vDash(root) {
  if (!DB.n) return emptyDB(root);
  const C = DB.cols; let real = 0, close = 0, pre = 0, ht = 0, ou = 0, minD = 99999999, maxD = 0;
  const bySeason = new Map();
  for (let i = 0; i < DB.n; i++) {
    if (C.rel[i] === 2) real++;
    const hp = !isNaN(C.oH[i]), hc = !isNaN(C.cH[i]);
    if (hp) pre++; if (hc) close++; if (C.hh[i] >= 0) ht++; if (!isNaN(C.oO[i])) ou++;
    if (C.dt[i] < minD) minD = C.dt[i]; if (C.dt[i] > maxD) maxD = C.dt[i];
    const y = seasonYear(DB.seasons[C.se[i]]); if (!y) continue;
    let b = bySeason.get(y); if (!b) bySeason.set(y, b = { pre: 0, both: 0, close: 0, fav: 0, favN: 0, n: 0, H: 0, D: 0, A: 0 });
    b.n++; if (hp && hc) b.both++; else if (hp) b.pre++; else if (hc) b.close++;
    const r = res(i); if (r) { b[r]++; const pfx = hc ? 'c' : 'o', o = { H: C[pfx + 'H'][i], D: C[pfx + 'D'][i], A: C[pfx + 'A'][i] };
      if (o.H > 1 && o.A > 1) { const f = o.H <= o.A ? 'H' : 'A'; b.favN++; if (r === f) b.fav++; } }
  }
  const years = [...bySeason.keys()].sort((a, b) => a - b), lab = years.map(y => "'" + String(y).slice(2));
  const lgN = DB.leagues.filter(l => l.n).length;
  const all = stats(baseIdxAll());
  root.innerHTML = `
  <div class="grid g6">
    ${kpi('Toplam maç', NF(DB.n), `${NF(real)} doğrulanmış Bet365`)}
    ${kpi('Lig', lgN, `${new Set(DB.leagues.filter(l => l.n).map(l => l.country)).size} ülke`)}
    ${kpi('Tarih aralığı', String(minD).slice(0, 4) + '–' + String(maxD).slice(0, 4), dateStr(maxD) + ' son maç')}
    ${kpi('Açılış* 1X2', P(pre, DB.n, 0) + '%', NF(pre) + ' maç')}
    ${kpi('Kapanış 1X2', P(close, DB.n, 0) + '%', NF(close) + ' maç')}
    ${kpi('İY skoru', P(ht, DB.n, 0) + '%', NF(ht) + ' maç · 2.5 Ü/A oranı ' + P(ou, DB.n, 0) + '%')}
  </div>
  <div class="note" style="margin-top:14px"><b>* Açılış oranı hakkında:</b> Ücretsiz kaynaklarda Bet365'in gerçek açılış oranı toplu olarak bulunmuyor. "Açılış*" alanı football-data.co.uk'un <span class="mono">B365H/D/A</span> sütunudur: hafta sonu maçları için Cuma, hafta içi maçlar için Salı öğleden sonra kaydedilen erken (kapanış öncesi) Bet365 oranı. Kapanış oranı (<span class="mono">B365CH/CD/CA</span>) ise maç başlamadan önceki son oran.</div>
  <div class="grid g2" style="margin-top:14px">
    <div class="card"><h3>Sezon bazında veri kapsamı</h3>${barChart({ labels: lab, stacked: true, series: [
      { name: 'Açılış* + Kapanış', color: HEX.acc, values: years.map(y => bySeason.get(y).both) },
      { name: 'Yalnız açılış*', color: '#3a6dff', values: years.map(y => bySeason.get(y).pre) },
      { name: 'Yalnız kapanış', color: HEX.gold, values: years.map(y => bySeason.get(y).close) }], fmt: v => v >= 1000 ? (v / 1000).toFixed(0) + 'b' : v.toFixed(0) })}</div>
    <div class="card"><h3>Sezonlara göre sonuç dağılımı (%)</h3>${lineChart({ labels: lab, ymin: 0, ymax: 60, fmt: v => v.toFixed(0), series: [
      { name: 'Ev (1)', color: HEX.H, values: years.map(y => { const b = bySeason.get(y), t = b.H + b.D + b.A; return t ? 100 * b.H / t : NaN; }) },
      { name: 'Beraberlik (X)', color: HEX.D, values: years.map(y => { const b = bySeason.get(y), t = b.H + b.D + b.A; return t ? 100 * b.D / t : NaN; }) },
      { name: 'Deplasman (2)', color: HEX.A, values: years.map(y => { const b = bySeason.get(y), t = b.H + b.D + b.A; return t ? 100 * b.A / t : NaN; }) },
      { name: 'Favori kazandı', color: HEX.gold, values: years.map(y => { const b = bySeason.get(y); return b.favN ? 100 * b.fav / b.favN : NaN; }) }] })}</div>
  </div>
  <div class="grid g3" style="margin-top:14px">
    <div class="card"><h3>Genel sonuç dağılımı <span class="tag">${NF(all.ft)} maç</span></h3>${bar3(all)}
      <div style="margin-top:12px">${hbar('2.5 Üst', all.o25, all.ft, HEX.acc)}${hbar('KG Var', all.btts, all.ft, HEX.gold)}${hbar('İY 0.5 Üst', all.h05, all.ht, '#3a6dff')}</div></div>
    <div class="card" style="grid-column:span 2"><h3>En geniş ligler</h3><div class="tw" style="max-height:330px">${leagueCovTable(8)}</div></div>
  </div>`;
}
function baseIdxAll() { const C = DB.cols, o = new Int32Array(DB.n); let k = 0; for (let i = 0; i < DB.n; i++) if (C.rel[i] >= 1) o[k++] = i; return o.subarray(0, k); }
const kpi = (l, v, d) => `<div class="card kpi"><div class="lbl">${l}</div><div class="val">${v}</div><div class="det">${d}</div></div>`;
function leagueCovTable(limit) {
  const m = S.manifest?.leagues || {};
  const rows = DB.leagues.filter(l => l.n).sort((a, b) => b.n - a.n).slice(0, limit || 999);
  return `<table><thead><tr><th>Lig</th><th class="n">Maç</th><th>Sezonlar</th><th class="n">Açılış*</th><th class="n">Kapanış</th><th class="n">İY</th><th class="n">2.5 Ü/A</th><th class="n">Asya H.</th><th>Kaynak</th></tr></thead><tbody>${rows.map(l => {
    const mm = m[l.code], cv = mm?.coverage, ss = mm ? Object.keys(mm.seasons) : [];
    const closeFrom = mm ? Object.entries(mm.seasons).find(([, v]) => v.close1x2 > 50)?.[0] : null;
    return `<tr><td>${esc(l.country)} <b>${esc(l.name)}</b> <span class="muted mono">${esc(l.code)}</span></td><td class="n">${NF(l.n)}</td><td class="mono">${ss.length ? esc(ss[0]) + ' → ' + esc(ss[ss.length - 1]) : '–'}</td>
      <td class="n">${cv ? cv.pre1x2 + '%' : '–'}</td><td class="n" title="Kapanış oranı %50+ olan ilk sezon">${cv ? cv.close1x2 + '%' : '–'}${closeFrom ? ` <span class="muted">(${esc(closeFrom)}→)</span>` : ''}</td><td class="n">${cv ? cv.ht + '%' : '–'}</td><td class="n">${cv ? cv.ou + '%' : '–'}</td><td class="n">${cv && cv.ah != null ? cv.ah + '%' : '–'}</td>
      <td>${mm ? '<span class="tag real">football-data</span>' : '<span class="tag user">içe aktarım</span>'}</td></tr>`; }).join('')}</tbody></table>`;
}

/* ---------- BUGÜNÜN MAÇLARI ---------- */
const manualKey = 'manualOdds_' + BOOK;
const emptyManual = { h: '', d: '', a: '', o: '', u: '', l: '', x: '', y: '', tol: 0, basis: 'o', lg: '', title: '' };
const manualState = { ...emptyManual, ...ls.get(manualKey, {}) };
const T = manualState;
let fixtureTol = 0;
let FIX = null;
async function loadFixtures() {
  if (FIX) return FIX;
  try { const r = await fetch(DBASE + 'fixtures.json', { cache: 'no-cache' }); FIX = r.ok ? await r.json() : { rows: [] }; } catch { FIX = { rows: [] }; }
  FIX.live = { rows: [] };
  if (BOOK === 'b365' || BOOK === 'b365r') {
    try { const r = await fetch('data/live/fixtures.json', { cache: 'no-cache' }); if (r.ok) FIX.live = await r.json(); } catch {}
    try { const r = await fetch('data/live/true_odds.json', { cache: 'no-cache' }); if (r.ok) FIX.liveTrue = (await r.json()).rows || {}; } catch {}
    // Biten maçlar: OddsPapi oran geçmişinden gerçek açılış ve kapanış, kartlardaki ilk/son görülen oranın yerine geçer
    for (const r of FIX.live.rows || []) { const t = (FIX.liveTrue || {})[r.id]; if (t && t.oH) { Object.assign(r, t); r.trueOdds = true; } }
  }
  return FIX;
}
/** OddsPapi lig adı → football-data lig kodu (geçmiş veriyle aynı lig filtresi için) */
const LIVE_LG = [['turk', 'super lig', 'T1'], ['england', 'premier league', 'E0'], ['england', 'championship', 'E1'], ['england', 'league one', 'E2'], ['england', 'league two', 'E3'],
  ['scotland', 'premiership', 'SC0'], ['spain', 'laliga 2', 'SP2'], ['spain', 'laliga', 'SP1'], ['italy', 'serie b', 'I2'], ['italy', 'serie a', 'I1'],
  ['germany', '2. bundesliga', 'D2'], ['germany', 'bundesliga', 'D1'], ['france', 'ligue 2', 'F2'], ['france', 'ligue 1', 'F1'], ['netherlands', 'eredivisie', 'N1'],
  ['belgium', 'pro league', 'B1'], ['portugal', 'liga portugal', 'P1'], ['greece', 'super league', 'G1']];
function liveLg(cat, tour) { const c = (cat || '').toLowerCase(), t = (tour || '').toLowerCase(); const m = LIVE_LG.find(([a, b]) => c.includes(a) && t === b); return m && DB.lgIdx.has(m[2]) ? m[2] : [cat, tour].filter(Boolean).join(' · '); }
/** OddsPapi satırı → liste satırı (UTC → TR saati, TR'de yaz saati yok: +3) */
function liveRows(L) {
  const fetched = Date.parse(L.generated_at || 0);
  return (L.rows || []).filter(r => r.oH && r.oD && r.oA && r.start).map(r => {
    const t = Date.parse(r.start), tr = new Date(t + 3 * 36e5).toISOString();
    return { id: r.id, h: r.h, a: r.a, lg: liveLg(r.cat, r.tour), oH: r.oH, oD: r.oD, oA: r.oA, oO: r.oO, oU: r.oU, kY: r.kY, kN: r.kN,
      cH: r.cH, cD: r.cD, cA: r.cA, cO: r.cO, cU: r.cU, ckY: r.ckY, ckN: r.ckN, trueOdds: !!r.trueOdds, openAt: r.openAt || L.generated_at, lastAt: r.lastAt, hist: r.hist || [], started: t <= Date.now(), iH: r.iH, iD: r.iD, iA: r.iA, i05O: r.i05O, i05U: r.i05U, i15O: r.i15O, i15U: r.i15U,
      trd: tr.slice(0, 10), trt: tr.slice(11, 16), live: true, fetched: L.generated_at, basis: 'o' };
  });
}
function todayStr(off = 0) { const d = new Date(Date.now() + off * 864e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function lgName(code) { const i = DB.lgIdx.get(code); return i != null ? DB.leagues[i].country + ' ' + DB.leagues[i].name : code; }
function vManual(root) {
  if (!DB.lgIdx.has(T.lg)) T.lg = '';

  const lgs = DB.leagues.filter(l => l.n).sort((a, b) => (a.country + a.name).localeCompare(b.country + b.name, 'tr'));
  root.innerHTML = `
  <div class="note info" style="margin-bottom:12px" data-keep>
    <b>${esc(BK.name)} · ${NF(DB.n)} maç</b>
    ${BOOK === 'b365r' ? ' · Gerçek açılış arşivi 2026’da başlıyor. <button class="btn sm" id="wideSearch">Geniş Bet365 arşivinde ara</button>' : ''}
    <div>Yalnızca dolu alanlar birlikte aranır. Daha fazla sonuç için bir alanı boş bırakabilir veya toleransı artırabilirsin.</div>
  </div>
  <div class="card"><h3>Maçın oranlarını gir <span class="tag">${T.title ? esc(T.title) : 'elle giriş'}</span></h3>
    <div class="fgrid" style="grid-template-columns:repeat(3,1fr)">
      ${[['h', 'MS 1'], ['d', 'MS X'], ['a', 'MS 2']].map(([k, l]) => `<div class="fld"><label>${l}</label><input data-t="${k}" readonly placeholder="seç" value="${esc(T[k])}" style="font-size:20px;text-align:center;cursor:pointer;caret-color:transparent"></div>`).join('')}
    </div>
    <div class="fgrid ${BOOK !== 'b365' ? 'hide' : ''}" style="grid-template-columns:repeat(2,1fr);margin-top:10px">
      ${[['o', '2.5 Üst (ops.)'], ['u', '2.5 Alt (ops.)']].map(([k, l]) => `<div class="fld"><label>${l}</label><input data-t="${k}" readonly placeholder="seç" value="${esc(T[k])}" style="font-size:18px;text-align:center;cursor:pointer;caret-color:transparent"></div>`).join('')}
    </div>
    <div class="fgrid ${BOOK !== 'b365' ? 'hide' : ''}" style="grid-template-columns:repeat(3,1fr);margin-top:10px">
      ${[['l', 'AH çizgi (ops.)'], ['x', 'AH ev (ops.)'], ['y', 'AH dep (ops.)']].map(([k, l]) => `<div class="fld"><label>${l}</label><input data-t="${k}" readonly placeholder="seç" value="${T[k] === '' ? '' : esc(fmtV(k, T[k]))}" style="font-size:16px;text-align:center;cursor:pointer;caret-color:transparent"></div>`).join('')}
    </div>
    <div class="fld" style="margin-top:12px"><label>Tolerans (±)</label><div class="chips" id="ttol">${[0, 0.01, 0.02, 0.03, 0.05, 0.1].map(t => `<span class="chip ${+T.tol === t ? 'on' : ''}" data-v="${t}">${t ? '±' + t : 'Birebir aynı'}</span>`).join('')}</div></div>
    <div class="fld" style="margin-top:12px"><label>Hangi geçmiş oranla karşılaştırılsın?</label>
      <div class="seg" id="tbas"><button data-v="o" class="${T.basis === 'o' ? 'on' : ''}">Açılış* (2002 →, çok maç)</button><button data-v="c" class="${T.basis === 'c' ? 'on' : ''}">Kapanış (2019 →)</button></div></div>
    <div class="fld" style="margin-top:12px"><label>Lig</label><select class="sel" id="tlg"><option value="">Tüm ligler</option>${lgs.map(l => `<option value="${esc(l.code)}" ${T.lg === l.code ? 'selected' : ''}>${esc(l.country)} ${esc(l.name)}</option>`).join('')}</select></div>
    <div class="row" style="margin-top:14px"><button class="btn pri" id="tgo" style="flex:1;padding:13px;font-size:15px">Geçmişte bu oranlarla oynanan maçları bul</button><button class="btn" id="tclr">Temizle</button></div>
  </div>
  <div id="tres"></div>
`;
  root.querySelector('#wideSearch')?.addEventListener('click', () => {
    ls.set('manualOdds_b365', { ...T, lg: '' });
    setBook('b365');
  });
  root.querySelectorAll('input[data-t]').forEach(i => i.onclick = () => openPicker(i.dataset.t));
  root.querySelector('#ttol').onclick = e => { const c = e.target.closest('.chip'); if (!c) return; T.tol = +c.dataset.v; ls.set(manualKey, T); root.querySelectorAll('#ttol .chip').forEach(x => x.classList.toggle('on', x === c)); if (todayConds().length) runToday(false); };
  root.querySelector('#tbas').onclick = e => { const b = e.target.closest('button'); if (!b) return; T.basis = b.dataset.v; ls.set(manualKey, T); root.querySelectorAll('#tbas button').forEach(x => x.classList.toggle('on', x === b)); if (todayConds().length) runToday(false); };
  root.querySelector('#tlg').onchange = e => { T.lg = e.target.value; ls.set(manualKey, T); if (todayConds().length) runToday(false); };
  root.querySelector('#tclr').onclick = () => { Object.assign(T, emptyManual); ls.set(manualKey, T); lastResult = null; render(); };
  root.querySelector('#tgo').onclick = () => runToday(true);
  if (lastResult && lastResult.today && !lastResult.fx) renderToday();
}

const TF = { h: 'H', d: 'D', a: 'A', o: 'O', u: 'U' }, TL = { h: 'MS 1', d: 'MS X', a: 'MS 2', o: '2.5 Üst', u: '2.5 Alt', l: 'Asya handikap çizgisi (ev)', x: 'AH ev oranı', y: 'AH dep oranı' };
const TK = ['h', 'd', 'a', 'o', 'u', 'l', 'x', 'y'];
const tfield = (k, basis = T.basis) => { const ah = { l: 0, x: 1, y: 2 }; return k in ah ? (basis === 'o' ? ['ahL', 'ahH', 'ahA'] : ['cahL', 'cahH', 'cahA'])[ah[k]] : basis + TF[k]; };
const fmtV = (k, v) => k === 'l' ? (v > 0 ? '+' : '') + (+v).toFixed(2) : (+v).toFixed(2);
/** Oran kutusuna dokununca: veritabanında (diğer seçili oranlarla birlikte) gerçekten bulunan oranları listeler */
function openPicker(k, all) {
  const C = DB.cols, field = tfield(k), tol = +T.tol || 0, eps = 1e-4, li = T.lg ? DB.lgIdx.get(T.lg) : null;
  const others = [];
  for (const kk of TK) { if (kk === k) continue; const x = pf(T[kk]), f = tfield(kk); if (okVal(f, x)) others.push([C[f], x - tol - eps, x + tol + eps]); }
  const count = useOthers => {
    const A = C[field], cnt = new Map();
    outer: for (let i = 0; i < DB.n; i++) {
      if (C.rel[i] < 1 || (li != null && C.lg[i] !== li)) continue;
      const v = A[i]; if (!okVal(field, v)) continue;
      if (useOthers) for (const [a, lo, hi] of others) { const w = a[i]; if (!(w >= lo && w <= hi)) continue outer; }
      const key = Math.round(v * 100) || 0; cnt.set(key, (cnt.get(key) || 0) + 1);
    }
    return [...cnt.entries()].sort((a, b) => a[0] - b[0]);
  };
  const showAll = all || !others.length;
  const vals = count(!showAll), nAll = showAll ? vals.length : count(false).length, nFit = others.length ? (showAll ? count(true).length : vals.length) : 0;
  const basisTxt = T.basis === 'o' ? 'Açılış' : 'Kapanış';
  // Hızlı atlama: oran aralıkları
  const RNG = k === 'l' ? [] : [[1, 1.5], [1.5, 2], [2, 3], [3, 5], [5, 1000]];
  $('#modalBody').innerHTML = `<h3>${TL[k]} — dokunarak seç <span class="tag">${basisTxt}</span><button class="btn sm" id="pkx" style="margin-left:auto">✕</button></h3>
    ${others.length ? `<div class="seg" id="pkmode" style="display:flex;margin-bottom:8px"><button data-a="0" class="${showAll ? '' : 'on'}" style="flex:1;text-align:center">Diğer seçimlerle uyumlu (${nFit})</button><button data-a="1" class="${showAll ? 'on' : ''}" style="flex:1;text-align:center">Tüm oranlar (${nAll})</button></div>` : ''}
    ${RNG.length && vals.length > 30 ? `<div class="chips" id="pkjump" style="margin-bottom:8px">${RNG.map(([lo, hi]) => `<span class="chip" data-lo="${lo}">${hi > 100 ? lo.toFixed(2) + '+' : lo.toFixed(2) + '–' + hi.toFixed(2)}</span>`).join('')}</div>` : ''}
    <div class="muted" style="font-size:11.5px;margin-bottom:6px">Bir orana dokun: geçmişte bu oranla ${T.basis === 'o' ? 'açılmış' : 'kapanmış'} maçlar hemen listelenir.</div>
    <div id="pkgrid" style="display:grid;grid-template-columns:repeat(3,1fr);gap:7px;max-height:52vh;overflow:auto;padding-bottom:4px"></div>
    <div class="row" style="margin-top:10px;gap:6px"><button class="btn" id="pkclr" style="flex:1">Boş bırak</button>
      <details style="flex:2"><summary class="muted" style="font-size:12px;cursor:pointer;padding:8px 0">Listede yoksa elle yaz</summary>
        <div class="row" style="margin-top:6px"><input id="pkin" class="sel" inputmode="decimal" placeholder="1.40" style="flex:1;font-size:16px"><button class="btn pri" id="pkok">Tamam</button></div></details></div>`;
  const grid = $('#pkgrid');
  const sel = T[k] !== '' ? (+T[k]).toFixed(2) : null;
  grid.innerHTML = vals.length ? vals.map(([v, n]) => { const x = (v / 100).toFixed(2); return `<button class="btn mono" data-v="${x}" style="padding:12px 4px;font-size:17px;font-weight:700;line-height:1.2;${x === sel ? 'border-color:var(--acc);background:#35d3c033' : ''}">${fmtV(k, v / 100)}<br><span class="muted" style="font-size:11px;font-weight:400">${NF(n)} maç</span></button>`; }).join('')
    : `<div class="muted" style="grid-column:1/-1;padding:10px">${others.length ? 'Seçtiğin diğer oranlarla birlikte geçmişte maç yok. "Tüm oranlar"a geç ya da diğer oranlardan birini boş bırak.' : 'Bu oran için veri yok.'}</div>`;
  const choose = v => { T[k] = v; T.title = ''; ls.set(manualKey, T); const inp = document.querySelector(`input[data-t="${k}"]`); if (inp) inp.value = v === '' ? '' : fmtV(k, v); $('#modal').classList.remove('on'); if (todayConds().length) runToday(false); else { lastResult = null; $('#tres').innerHTML = ''; } };
  grid.querySelectorAll('[data-v]').forEach(b => b.onclick = () => choose(b.dataset.v));
  $('#pkmode')?.addEventListener('click', e => { const b = e.target.closest('button'); if (b) openPicker(k, b.dataset.a === '1'); });
  $('#pkjump')?.addEventListener('click', e => { const c = e.target.closest('.chip'); if (!c) return; const lo = +c.dataset.lo; const t = [...grid.querySelectorAll('[data-v]')].find(b => +b.dataset.v >= lo); if (t) grid.scrollTop = t.offsetTop - grid.offsetTop; });
  $('#pkok').onclick = () => { const x = pf($('#pkin').value); if (okVal(field, x)) choose(x.toFixed(2)); };
  $('#pkclr').onclick = () => choose('');
  $('#pkx').onclick = () => $('#modal').classList.remove('on');
  $('#modal').classList.add('on');
  const cur = sel ? grid.querySelector(`[data-v="${sel}"]`) : null; if (cur) grid.scrollTop = cur.offsetTop - grid.offsetTop - 80;
}
function todayConds(T = manualState) {
  const tol = +T.tol || 0, cs = [], eps = 1e-4;
  for (const k of TK) { const x = pf(T[k]), f = tfield(k, T.basis); if (okVal(f, x)) cs.push([f, x - tol - eps, x + tol + eps]); }
  return cs;
}
function runToday(scroll, T = manualState) {
  const cs = todayConds(T);
  if (!cs.length) { alert('En az bir oran gir (ör. MS 1).'); return; }
  const C = DB.cols, li = T.lg ? DB.lgIdx.get(T.lg) : null, arrs = cs.map(c => [C[c[0]], c[1], c[2]]), out = []; let pool = 0;
  outer: for (let i = 0; i < DB.n; i++) {
    if (C.rel[i] < 1 || (li != null && C.lg[i] !== li)) continue; pool++;
    for (const [a, lo, hi] of arrs) { const v = a[i]; if (!(v >= lo && v <= hi)) continue outer; }
    out.push(i);
  }
  lastResult = { idx: out, cs, pool, st: stats(out), today: true, title: T.title, fx: VIEW === 'today' }; page = 0; sortKey = 'dt'; sortDir = -1;
  renderToday(T);
  if (scroll) $('#tres').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function renderToday(T = manualState) {
  const el = $('#tres'); if (!el || !lastResult) return;
  renderResult(el);
  const R = lastResult, C = DB.cols, list = Array.from(R.idx).sort((x, y) => C.dt[y] - C.dt[x]), show = list.slice(0, 40);
  el.insertAdjacentHTML('afterbegin', `<div class="card" style="margin-top:14px"><h3>Bu oranlarla ${T.basis === 'c' ? 'kapanmış' : 'açılmış'} ${NF(list.length)} maç ${list.length > show.length ? '<span class="tag">ilk 40 · tamamı aşağıda</span>' : ''}</h3>
    ${list.length ? show.map(i => { const r = res(i), hr = hres(i); return `<div class="row click" data-i="${i}" style="padding:9px 0;border-bottom:1px solid var(--line);cursor:pointer;gap:8px;flex-wrap:nowrap">
      <div style="flex:1;min-width:0"><div style="font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(DB.teams[C.ht[i]])} – ${esc(DB.teams[C.at[i]])}</div>
      <div class="muted" style="font-size:11px">${dateStr(C.dt[i])} · ${esc(DB.leagues[C.lg[i]].country)} ${esc(DB.leagues[C.lg[i]].name)} · <span class="mono">${F2(C[T.basis + 'H'][i])} / ${F2(C[T.basis + 'D'][i])} / ${F2(C[T.basis + 'A'][i])}</span></div></div>
      <div style="text-align:right"><div class="mono" style="font-size:17px;font-weight:700">${r ? C.fh[i] + '-' + C.fa[i] : '–'}</div><div class="muted mono" style="font-size:10.5px">İY ${hr ? C.hh[i] + '-' + C.ha[i] : '–'}${r && hr ? ' · ' + RK[hr] + '/' + RK[r] : ''}</div></div></div>`; }).join('')
    : '<div class="empty">Geçmişte bu oranların birebir aynısıyla açılmış maç yok. Toleransı ±0.01 veya ±0.02 yapmayı dene ya da bir oranı boş bırak.</div>'}</div>`);
  el.querySelectorAll('.row[data-i]').forEach(d => d.onclick = () => matchModal(+d.dataset.i));
  if (lastResult.title) el.insertAdjacentHTML('afterbegin', `<div class="note info" style="margin-top:14px;font-size:14px"><b>${esc(lastResult.title)}</b> maçının ${T.basis === 'c' ? 'oranlarıyla geçmişte KAPANIŞ oranı aynı olan' : 'açılış oranlarıyla geçmişte oynanan'} maçlar · ${T.lg ? esc(lgName(T.lg)) : 'tüm ligler'}</div>`);
}
/* --- Günün maçları listesi ve maç analizi --- */
const FXS = Object.assign({ day: 'today', same: false, view: 'o' }, ls.get('FXS', {})); let FXSEL = null;
function lastSunday(y, m) { const d = new Date(Date.UTC(y, m + 1, 0)); d.setUTCDate(d.getUTCDate() - d.getUTCDay()); return d; }
/** football-data saatleri İngiltere saatidir → Türkiye saatine çevir */
function ukToTr(d, t) {
  const m = /^(\d{1,2}):(\d{2})/.exec(t || ''); if (!m) return { d, t: '' };
  const [y, mo, da] = d.split('-').map(Number);
  const utcGuess = Date.UTC(y, mo - 1, da, +m[1], +m[2]);
  const bst = utcGuess >= lastSunday(y, 2).getTime() + 36e5 && utcGuess < lastSunday(y, 9).getTime() + 36e5;
  const tr = new Date(utcGuess - (bst ? 36e5 : 0) + 3 * 36e5);
  return { d: tr.toISOString().slice(0, 10), t: tr.toISOString().slice(11, 16) };
}
/** Kullanıcının elle eklediği maçlar (bu cihazda, bahisçiye göre ayrı) */
const myFx = () => ls.get('myfx_' + BOOK, []);
function fxRows(fx) {
  const src = (fx.rows || []).filter(r => r.oH && r.oD && r.oA).map(r => { const tr = ukToTr(r.d, r.t); return { ...r, trd: tr.d, trt: tr.t }; });
  const mine = myFx().map(r => ({ ...r, trd: r.d, trt: r.t, man: true }));
  // OddsPapi maçları: football-data listesinde zaten olanları tekrar gösterme
  const key4 = (s) => normTeam(s).slice(0, 4), seen = new Set(src.map(r => r.trd + key4(r.h) + key4(r.a)));
  const live = liveRows(fx.live || {}).filter(r => !seen.has(r.trd + key4(r.h) + key4(r.a)));
  return [...src, ...live, ...mine].filter(r => r.trd >= todayStr()).sort((a, b) => (a.trd + a.trt).localeCompare(b.trd + b.trt) || (a.lg || '').localeCompare(b.lg || ''));
}
function addFxModal(after) {
  const names = [...new Set(DB.teams)].sort((a, b) => a.localeCompare(b, 'tr'));
  const lgs = DB.leagues.filter(l => l.n).sort((a, b) => (a.country + a.name).localeCompare(b.country + b.name, 'tr'));
  const now = new Date(), hh = String(Math.min(23, now.getHours() + 1)).padStart(2, '0') + ':00';
  const odd = (k, l) => `<div class="fld"><label>${l}</label><input id="af_${k}" inputmode="decimal" placeholder="—" style="text-align:center;font-size:17px"></div>`;
  $('#modalBody').innerHTML = `<h3>Maç ekle <span class="tag">${esc(BK.name)} oranları</span><button class="btn sm" id="afx" style="margin-left:auto">✕</button></h3>
    <datalist id="afteams">${names.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
    <div class="muted" style="font-size:12px;margin-bottom:10px">Flashscore'da (veya başka bir yerde) gördüğün <b>${esc(BK.name)}</b> oranlarını gir. Başka bahisçinin oranını girme; geçmiş ${esc(BK.name)} maçlarıyla karşılaştırılacak.</div>
    <div class="fgrid" style="grid-template-columns:1fr 1fr">
      <div class="fld"><label>Ev sahibi</label><input id="af_h" list="afteams" style="font-family:inherit"></div>
      <div class="fld"><label>Deplasman</label><input id="af_a" list="afteams" style="font-family:inherit"></div></div>
    <div class="fgrid" style="grid-template-columns:1fr 1fr;margin-top:10px">
      <div class="fld"><label>Tarih</label><input id="af_d" type="date" value="${todayStr()}" style="font-family:inherit"></div>
      <div class="fld"><label>Saat (TR)</label><input id="af_t" type="time" value="${hh}" style="font-family:inherit"></div></div>
    <div class="fld" style="margin-top:10px"><label>Lig</label><select class="sel" id="af_lg"><option value="">Diğer / kupa (aşağıya yaz)</option>${lgs.map(l => `<option value="${esc(l.code)}">${esc(l.country)} ${esc(l.name)}</option>`).join('')}</select>
      <input id="af_lgt" placeholder="ör. Türkiye Kupası" style="margin-top:6px;font-family:inherit"></div>
    <div class="fld" style="margin-top:10px"><label>Girdiğin oranlar hangisi?</label><select class="sel" id="af_b">
      <option value="c">Güncel oran / maça yakın (Flashscore) → geçmiş KAPANIŞ oranlarıyla karşılaştır</option>
      <option value="o">Açılış oranı → geçmiş AÇILIŞ* oranlarıyla karşılaştır</option></select>
      <div class="muted" style="font-size:11px;margin-top:4px">Kapanış verisi 2019/20'den beri var (daha az maç); açılış verisi 2002'den beri.</div></div>
    <div class="fgrid" style="grid-template-columns:repeat(3,1fr);margin-top:10px">${odd('oH', 'MS 1')}${odd('oD', 'MS X')}${odd('oA', 'MS 2')}</div>
    ${BOOK === 'b365' ? `<div class="fgrid" style="grid-template-columns:1fr 1fr;margin-top:10px">${odd('oO', '2.5 Üst (ops.)')}${odd('oU', '2.5 Alt (ops.)')}</div>` : ''}
    <button class="btn pri" id="afok" style="width:100%;margin-top:14px;padding:12px">Listeye ekle</button>
    <div class="muted" style="font-size:11.5px;margin-top:8px">Bu cihazda saklanır; maç günü geçince listeden kalkar. Lig seçersen sonuçlar o lige göre de filtrelenebilir; kupa maçları tüm liglerdeki lig maçlarıyla karşılaştırılır.</div>`;
  $('#modal').classList.add('on');
  $('#afx').onclick = () => $('#modal').classList.remove('on');
  $('#af_lg').onchange = e => { $('#af_lgt').style.display = e.target.value ? 'none' : ''; };
  $('#afok').onclick = () => {
    const v = id => ($('#af_' + id)?.value || '').trim(), o = k => { const x = pf(v(k)); return x > 1 ? +x.toFixed(2) : null; };
    const r = { id: 'm' + Date.now(), h: v('h'), a: v('a'), d: v('d'), t: v('t'), lg: v('lg') || v('lgt') || 'Diğer', basis: v('b') || 'c', oH: o('oH'), oD: o('oD'), oA: o('oA'), oO: o('oO'), oU: o('oU') };
    if (!r.h || !r.a) return alert('Takım adlarını gir.');
    if (!r.d) return alert('Tarih gir.');
    if (!(r.oH && r.oD && r.oA)) return alert('MS 1, X ve 2 oranlarının üçünü de gir (ör. 1.85).');
    const L = myFx().filter(x => x.d >= todayStr()); L.push(r); ls.set('myfx_' + BOOK, L);
    $('#modal').classList.remove('on'); after();
  };
}
/** Satırın seçili baza göre oranı: kapanışta (varsa) son görülen oran, açılışta ilk görülen oran */
const mvPctTxt = (a, b) => { if (!(a && b) || a === b) return ''; const pc = 100 * (b - a) / a; return `<span class="mv ${pc < 0 ? 'dn' : 'up'}" style="font-size:10px">${pc < 0 ? '▼' : '▲'}${Math.abs(pc).toFixed(1)}%</span>`; };
const fxOdd = (r, k, p) => (p === 'c' && r['c' + k] != null ? r['c' + k] : r['o' + k]);
const trTime = iso => iso ? new Date(Date.parse(iso) + 3 * 36e5).toISOString().slice(5, 16).replace('T', ' ').replace(/^(\d\d)-(\d\d)/, '$2.$1') : '';
function quickStats(r, tol) {
  const C = DB.cols, p = r.basis || 'o', AH = C[p + 'H'], AD = C[p + 'D'], AA = C[p + 'A'], e = tol + 1e-4, li = FXS.same ? DB.lgIdx.get(r.lg) : null;
  let n = 0, H = 0, D = 0, A = 0; const xH = fxOdd(r, 'H', p), xD = fxOdd(r, 'D', p), xA = fxOdd(r, 'A', p);
  for (let i = 0; i < DB.n; i++) {
    if (!(Math.abs(AH[i] - xH) <= e && Math.abs(AD[i] - xD) <= e && Math.abs(AA[i] - xA) <= e)) continue;
    if (C.rel[i] < 1 || C.fh[i] < 0 || (li != null && C.lg[i] !== li)) continue;
    n++; const x = res(i); if (x === 'H') H++; else if (x === 'D') D++; else A++;
  }
  return { n, H, D, A };
}
/** En yüksek yüzde yeşil ve kalın */
const GREEN = 'var(--down)';
const hiPct = (lbl, k, n, isMax, col) => `<span class="mono" style="${isMax ? `color:${GREEN};font-weight:800;background:#2fcf7f1f;border-radius:5px;padding:0 4px` : `color:${col}`}">${lbl} %${P(k, n, 0)}</span>`;
const qsHtml = (q, lbl) => { if (!q.n) return `<span class="muted" style="font-size:10.5px">${lbl}</span> <span class="muted">eşleşme yok</span>`; const m = Math.max(q.H, q.D, q.A);
  return `<span class="muted" style="font-size:10.5px">${lbl}</span> <b class="mono">${q.n}</b> maç · ${hiPct('1', q.H, q.n, q.H === m, 'var(--home)')} ${hiPct('X', q.D, q.n, q.D === m, 'var(--draw)')} ${hiPct('2', q.A, q.n, q.A === m, 'var(--away)')}`; };

const fixtureFilter = { league: '', team: '' };
function fixtureLeague(r) { return lgName(r.lg) || 'Diğer'; }
function leagueCounts(fixtures) {
  const counts = new Map();
  for (const r of fixtures) {
    const name = fixtureLeague(r);
    counts.set(name, (counts.get(name) || 0) + 1);
  }
  return [...counts].sort(([a], [b]) => a.localeCompare(b, 'tr'));
}

async function vToday(root) {
  root.innerHTML = '<div class="empty">Günün maçları yükleniyor…</div>';
  const fx = await loadFixtures(); if (VIEW !== 'today') return;
  const V = FXS.view === 'c' ? 'c' : 'o';
  // Açılış sekmesi: açılış oranı olan maçlar (football-data, OddsPapi ilk görülen, elle girilen açılış)
  // Kapanış sekmesi: son/kapanış oranı olan maçlar (OddsPapi son oran, elle girilen güncel oran)
  const rows = fxRows(fx).filter(r => V === 'o' ? (r.man ? r.basis !== 'c' : true) : (r.man ? r.basis === 'c' : !!r.cH));
  for (const r of rows) if (!r.man) r.basis = V;
  if (FXSEL != null && rows[FXSEL]) return fxDetail(root, rows[FXSEL], rows);
  FXSEL = null;

  const t0 = todayStr(), t1 = todayStr(1);

  const shown = rows.filter(r => FXS.day === 'all' || r.trd === (FXS.day === 'today' ? t0 : t1));
  const leagues = leagueCounts(shown);
  if (!leagues.some(([name]) => name === fixtureFilter.league)) fixtureFilter.league = '';
  const dayLbl = d => d === t0 ? 'Bugün' : d === t1 ? 'Yarın' : new Date(d + 'T12:00').toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' });
  root.innerHTML = `
  <button class="btn pri" id="fxadd" style="width:100%;margin-bottom:12px;padding:11px">+ Maç ekle (Flashscore vb.'den ${esc(BK.name)} oranlarıyla)</button>
  <div class="seg" id="fxview" style="display:flex;margin-bottom:12px"><button data-v="o" class="${V === 'o' ? 'on' : ''}" style="flex:1;text-align:center;padding:11px;font-size:14px;font-weight:700">AÇILIŞ ORANLARI</button><button data-v="c" class="${V === 'c' ? 'on' : ''}" style="flex:1;text-align:center;padding:11px;font-size:14px;font-weight:700">KAPANIŞ / SON ORANLAR</button></div>
  <div class="row" style="margin-bottom:12px">
    <div class="seg" id="fxday"><button data-v="today" class="${FXS.day === 'today' ? 'on' : ''}">Bugün (${rows.filter(r => r.trd === t0).length})</button><button data-v="tomorrow" class="${FXS.day === 'tomorrow' ? 'on' : ''}">Yarın (${rows.filter(r => r.trd === t1).length})</button><button data-v="all" class="${FXS.day === 'all' ? 'on' : ''}">Tümü (${rows.length})</button></div>
    <label class="chk"><input type="checkbox" id="fxsame" ${FXS.same ? 'checked' : ''}> Geçmiş maçları yalnız aynı ligde ara</label></div>
  <div class="fx-tools grp">
    <div class="fld"><label for="fxleague">Lig veya kupa</label>
      <select id="fxleague"><option value="">Tüm ligler (${shown.length} maç)</option>
      ${leagues.map(([name, count]) => `<option value="${esc(name)}">${esc(name)} (${count})</option>`).join('')}</select></div>
    <div class="fld"><label for="fxteam">Takım ara</label><input type="search" id="fxteam" placeholder="Ev sahibi veya deplasman"></div>
    <button class="btn" id="fxclear">Temizle</button>
    <span id="fxcount" role="status"></span>
  </div>
  <details class="fx-help"><summary>Oranlar ve veri kaynakları</summary>
  ${BOOK === 'b365r' ? `<div class="note" style="margin-bottom:12px"><b>Bet365 Gerçek</b> arşivi: Ocak 2026'dan beri biten maçların OddsPapi oran geçmişinden alınan <b>gerçek açılış</b> (ilk oran) ve <b>kapanış</b> (başlamadan önceki son oran) Bet365 oranları. Skorlar football-data'dan eşleştirildi. Arşiv her gün büyür.</div>` : ''}
  <div class="note info" style="margin-bottom:12px">${V === 'o'
    ? `Kartlarda büyük yazılan oranlar <b>${esc(BK.name)} AÇILIŞ oranları</b>. Maça dokun: geçmişte <b>açılışı</b> bu oranlarla aynı olan maçlar ve nasıl bittikleri açılır.`
    : `Kartlarda büyük yazılan oranlar <b>${esc(BK.name)} KAPANIŞ / SON oranları</b> (maç başlamadan önce alınan en son oran). Maça dokun: geçmişte <b>kapanışı</b> bu oranlarla aynı olan maçlar açılır. Bu sekmede sadece son oranı takip edilen maçlar var.`} Kart altında hızlı özet: birebir eşleşme ve ±0.02 toleransla.
    <br><span class="muted">Lig maçları: football-data.co.uk (açılış oranı, 4 saatte bir kontrol) · son ${fx.generated_at ? esc(fx.generated_at.slice(0, 16).replace('T', ' ')) + ' UTC' : '—'}${fx.live && fx.live.generated_at ? ` · <b>güncel oran</b> etiketli maçlar ve kupalar: OddsPapi, kota ve maç saatine göre · son ${esc(fx.live.generated_at.slice(0, 16).replace('T', ' '))} UTC` : ''}</span></div>
  </details>
  <div class="empty" id="fxnone" hidden>Bu filtrelerle maç bulunamadı. Başka bir lig seç veya filtreleri temizle.</div>
  <div id="fxl"></div>`;
  const el = root.querySelector('#fxl');
  if (!shown.length) {
    el.innerHTML = `<div class="empty">${rows.length ? 'Bu gün için oranı yayınlanmış maç yok.' : 'Şu an oranı yayınlanmış yaklaşan maç yok.'}<br><span class="muted" style="font-size:12.5px">Kaynak, hafta sonu maçlarının oranlarını genelde Cuma, hafta içi maçlarınkini Salı günü yayınlar. Arada oynanacak bir maçı yukarıdaki <b>+ Maç ekle</b> ile ekleyebilirsin.</span></div>`;
  } else {
    let html = '', lastD = '', lastL = '';
    for (const r of shown) {
      if (r.trd !== lastD) { lastD = r.trd; lastL = ''; html += `<div data-day-heading class="sec-title" style="margin:16px 0 6px">${dayLbl(r.trd)}</div>`; }
      if (fixtureLeague(r) !== lastL) { lastL = fixtureLeague(r); html += `<div data-lg-heading class="muted" style="font-size:11px;text-transform:uppercase;letter-spacing:.08em;margin:12px 0 6px">${esc(lastL)}</div>`; }
      const k = rows.indexOf(r);
      html += `<div class="grp" data-k="${k}" style="margin-bottom:8px;cursor:pointer">
        <div class="row" style="justify-content:space-between;flex-wrap:nowrap;gap:8px"><div style="min-width:0"><span class="mono muted" style="font-size:12px">${esc(r.trt)}</span> <b>${esc(r.h)} – ${esc(r.a)}</b>${r.man ? ` <span class="tag user">elle · ${r.basis === 'c' ? 'güncel→kapanış' : 'açılış'}</span>` : ''}${r.live && r.trueOdds ? ` <span class="tag real">bitti · gerçek açılış/kapanış</span>` : r.live && r.started ? ` <span class="tag real">başladı</span>` : ''}</div>${r.man ? `<button class="btn sm" data-rm="${esc(r.id)}" title="Sil">✕</button>` : ''}<span style="color:var(--acc);font-size:18px">›</span></div>
        <div class="grid" style="grid-template-columns:repeat(3,1fr);gap:6px;margin:8px 0">${[['1', 'H'], ['X', 'D'], ['2', 'A']].map(([l, c]) => `<div style="text-align:center;padding:7px;border-radius:9px;background:var(--bg);border:1px solid var(--line2)"><div class="muted" style="font-size:10px">MS ${l} ${V === 'o' ? (r.trueOdds ? 'gerçek açılış' : 'açılış') : (r.trueOdds ? 'gerçek kapanış' : r.started ? 'kapanış' : 'son')}</div><div class="mono" style="font-size:16px;font-weight:700;color:${HEX[c]}">${F2(fxOdd(r, c, V))}</div></div>`).join('')}</div>
        ${r.live && r.cH ? (() => { const mv = k => { const a = r['o' + k], b = r['c' + k]; if (!(a && b) || a === b) return ''; const pc = 100 * (b - a) / a; return `<span class="mv ${pc < 0 ? 'dn' : 'up'}">${pc < 0 ? '▼' : '▲'}${Math.abs(pc).toFixed(1)}%</span>`; };
          return V === 'o'
            ? `<div style="font-size:11.5px;margin:-2px 0 6px"><span class="muted">${r.trueOdds ? 'Gerçek kapanış' : 'Son görülen ' + trTime(r.lastAt)}:</span> <span class="mono">${F2(r.cH)} ${mv('H')} / ${F2(r.cD)} ${mv('D')} / ${F2(r.cA)} ${mv('A')}</span></div>`
            : `<div style="font-size:11.5px;margin:-2px 0 6px"><span class="muted">${r.trueOdds ? 'Gerçek açılış' : 'Açılış ' + trTime(r.openAt)}:</span> <span class="mono">${F2(r.oH)} / ${F2(r.oD)} / ${F2(r.oA)}</span> ${r.trueOdds ? '' : `<span class="muted">· son oran ${trTime(r.lastAt)}</span>`}</div>`; })() : ''}
        ${r.oO || r.ahL != null ? `<div class="muted mono" style="font-size:11px;margin-bottom:6px">${fxOdd(r, 'O', V) ? `2.5 Üst ${F2(fxOdd(r, 'O', V))} · 2.5 Alt ${F2(fxOdd(r, 'U', V))}` : ''}${r.ahL != null ? ` · AH ${fmtV('l', r.ahL)} @ ${F2(r.ahH)}/${F2(r.ahA)}` : ''}</div>` : ''}
        ${r.live && (r.kY || r.iH || r.i05O) ? `<div class="muted mono" style="font-size:11px;margin-bottom:6px">${r.kY ? `KG Var ${F2(r.kY)} / Yok ${F2(r.kN)}` : ''}${r.iH ? ` · İY ${F2(r.iH)}/${F2(r.iD)}/${F2(r.iA)}` : ''}${r.i05O ? ` · İY0.5Ü ${F2(r.i05O)}` : ''}${r.i15O ? ` · İY1.5Ü ${F2(r.i15O)}` : ''}</div>` : ''}
        <div class="qs" data-q="${k}" style="font-size:12px;line-height:1.7"><span class="muted">hesaplanıyor…</span></div></div>`;
    }
    el.innerHTML = html;
    el.querySelectorAll('[data-k]').forEach(d => d.onclick = e => { if (e.target.closest('[data-rm]')) return; FXSEL = +d.dataset.k; window.scrollTo(0, 0); render(); });
    el.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { if (!confirm('Bu maç listeden silinsin mi?')) return; ls.set('myfx_' + BOOK, myFx().filter(x => x.id !== b.dataset.rm)); render(); });
    // hızlı özetleri parça parça hesapla (arayüz donmasın)
    const qs = [...el.querySelectorAll('.qs')]; let j = 0;
    const step = () => { if (!qs[0]?.isConnected) return; const end = Math.min(qs.length, j + 4); for (; j < end; j++) { const r = rows[+qs[j].dataset.q]; qs[j].innerHTML = qsHtml(quickStats(r, 0), 'Birebir:') + '<br>' + qsHtml(quickStats(r, 0.02), '±0.02:'); } if (j < qs.length) setTimeout(step, 0); };
    setTimeout(step, 30);
  }
  const league = root.querySelector('#fxleague'), team = root.querySelector('#fxteam');
  league.value = fixtureFilter.league;
  team.value = fixtureFilter.team;
  const applyFilters = () => {
    fixtureFilter.league = league.value;
    fixtureFilter.team = team.value;
    const query = fold(team.value);
    let dayHeading, leagueHeading, count = 0;
    for (const item of el.children) {
      if (item.hasAttribute('data-day-heading')) {
        dayHeading = item; item.hidden = true;
      } else if (item.hasAttribute('data-lg-heading')) {
        leagueHeading = item; item.hidden = true;
      } else if (item.hasAttribute('data-k')) {
        const r = rows[+item.dataset.k];
        item.hidden = !!((league.value && fixtureLeague(r) !== league.value) ||
          (query && !fold(r.h).includes(query) && !fold(r.a).includes(query)));
        if (!item.hidden) {
          count++;
          if (dayHeading) dayHeading.hidden = false;
          if (leagueHeading) leagueHeading.hidden = false;
        }
      }
    }
    root.querySelector('#fxcount').textContent = count + ' / ' + shown.length + ' maç';
    root.querySelector('#fxnone').hidden = !shown.length || count > 0;
    root.querySelector('#fxclear').disabled = !league.value && !team.value;
  };
  league.onchange = team.oninput = applyFilters;
  root.querySelector('#fxclear').onclick = () => { league.value = team.value = ''; applyFilters(); };
  applyFilters();
  root.querySelector('#fxadd').onclick = () => addFxModal(() => { fixtureFilter.league = fixtureFilter.team = ''; FXS.day = 'all'; ls.set('FXS', FXS); render(); });
  root.querySelector('#fxview').onclick = e => { const b = e.target.closest('button'); if (!b) return; FXS.view = b.dataset.v; ls.set('FXS', FXS); render(); };
  root.querySelector('#fxday').onclick = e => { const b = e.target.closest('button'); if (!b) return; FXS.day = b.dataset.v; ls.set('FXS', FXS); render(); };
  root.querySelector('#fxsame').onchange = e => { FXS.same = e.target.checked; ls.set('FXS', FXS); render(); };
}
function fxDetail(root, r, rows) {
  const T = { ...emptyManual, tol: fixtureTol };
  root.innerHTML = `
  <button class="btn" id="fxback" style="margin-bottom:12px">‹ Günün maçları</button>
  <div class="card"><div class="muted" style="font-size:12px">${esc(lgName(r.lg))} · ${esc(r.trd)} ${esc(r.trt)} (TR)</div>
    <div style="font-size:20px;font-weight:700;margin:4px 0 10px">${esc(r.h)} – ${esc(r.a)}</div>
    <div class="grid" style="grid-template-columns:repeat(3,1fr);gap:6px">${[['1', 'H'], ['X', 'D'], ['2', 'A']].map(([l, c]) => `<div style="text-align:center;padding:9px;border-radius:10px;background:var(--bg);border:1px solid var(--line2)"><div class="muted" style="font-size:10px">MS ${l} açılış${r.live ? '' : '*'}</div><div class="mono" style="font-size:20px;font-weight:700;color:${HEX[c]}">${F2(r['o' + c])}</div>${r.live && r.cH ? `<div class="muted" style="font-size:10px;margin-top:4px">${r.started ? 'kapanış' : 'son'}</div><div class="mono" style="font-size:16px;font-weight:700">${F2(r['c' + c])} ${mvPctTxt(r['o' + c], r['c' + c])}</div>` : ''}</div>`).join('')}</div>
    ${r.live && r.hist && r.hist.length > 1 ? `<div class="muted" style="font-size:11px;margin-top:8px">Oran geçmişi (1 / X / 2): ${r.hist.map(h => `<span class="mono">${trTime((r.openAt || '2026').slice(0, 4) + '-' + h[0] + ':00Z')} ${F2(h[1])}/${F2(h[2])}/${F2(h[3])}</span>`).join(' → ')}</div>` : ''}
    ${r.oO ? `<label class="chk" style="margin-top:10px"><input type="checkbox" id="fxou"> 2.5 Üst ${F2(r.oO)} / Alt ${F2(r.oU)} oranını da eşleştir</label>` : ''}
    ${r.ahL != null ? `<label class="chk" style="margin-top:10px"><input type="checkbox" id="fxah"> Asya handikap ${fmtV('l', r.ahL)} @ ${F2(r.ahH)} / ${F2(r.ahA)} da eşleştir</label>` : ''}
    ${r.live && (r.kY || r.iH || r.i05O || r.i15O) ? `<div class="grid" style="grid-template-columns:repeat(2,1fr);gap:6px;margin-top:10px;font-size:12px">${[['KG Var', r.kY], ['KG Yok', r.kN], ['İY 1', r.iH], ['İY X', r.iD], ['İY 2', r.iA], ['İY 0.5 Üst', r.i05O], ['İY 0.5 Alt', r.i05U], ['İY 1.5 Üst', r.i15O], ['İY 1.5 Alt', r.i15U]].filter(x => x[1]).map(([l, v]) => `<div class="grp" style="padding:7px 10px;display:flex;justify-content:space-between"><span class="muted">${l}</span><b class="mono">${F2(v)}</b></div>`).join('')}</div>
      <div class="muted" style="font-size:11px;margin-top:4px">KG ve İY oranları bilgi amaçlı gösterilir; geçmiş arşivde bu oranlar olmadığı için eşleştirmede kullanılamaz. Bu maçların geçmiş KG/İY <b>sonuç</b> yüzdeleri aşağıda.</div>` : ''}
    ${r.live ? `<div class="muted" style="font-size:11.5px;margin-top:8px">Açılış: maç listeye ilk girdiğinde görülen Bet365 oranı (${trTime(r.openAt)}). ${r.trueOdds ? 'Kapanış' : 'Son görülen'}: maç başlamadan önce alınan son oran (${trTime(r.lastAt)}). Kaynak: OddsPapi.</div>` : ''}
    <div class="fld" style="margin-top:12px"><label>Geçmişteki hangi oranla karşılaştırılsın?</label><div class="seg" id="fxbas"><button data-v="o" class="${(r.basis || 'o') === 'o' ? 'on' : ''}">${r.live ? 'Açılışı ↔ geçmiş açılış*' : 'Açılış* (2002 →)'}</button><button data-v="c" class="${r.basis === 'c' ? 'on' : ''}">${r.live && r.cH ? 'Son/kapanışı ↔ geçmiş kapanış' : 'Kapanış (2019 →)'}</button></div></div>
    <div class="fld" style="margin-top:12px"><label>Eşleşme</label><div class="chips" id="fxtol">${[0, 0.01, 0.02, 0.05].map(t => `<span class="chip ${+T.tol === t ? 'on' : ''}" data-v="${t}">${t ? '±' + t : 'Birebir aynı'}</span>`).join('')}</div></div>
    ${DB.lgIdx.has(r.lg) ? `<label class="chk" style="margin-top:10px"><input type="checkbox" id="fxsame2" ${FXS.same ? 'checked' : ''}> Sadece ${esc(lgName(r.lg))} maçları</label>` : `<div class="note" style="margin-top:10px">${r.man ? 'Elle eklenen maç. ' : ''}Bu lig/kupa için geçmiş veri yok; tüm liglerdeki aynı oranlı lig maçlarıyla karşılaştırılıyor. Kupa maçları farklı oynanabilir, sonuçları buna göre oku.</div>`}
  </div>
  <div id="tres"></div>`;
  const run = () => {
    const ou = root.querySelector('#fxou')?.checked, ah = root.querySelector('#fxah')?.checked && r.ahL != null;
    const p = r.basis || 'o', oO = fxOdd(r, 'O', p), oU = fxOdd(r, 'U', p);
    Object.assign(T, { h: String(fxOdd(r, 'H', p)), d: String(fxOdd(r, 'D', p)), a: String(fxOdd(r, 'A', p)), o: ou && oO ? String(oO) : '', u: ou && oU ? String(oU) : '', l: ah ? String(r.ahL) : '', x: ah && r.ahH ? String(r.ahH) : '', y: ah && r.ahA ? String(r.ahA) : '', basis: r.basis || 'o', lg: FXS.same && DB.lgIdx.has(r.lg) ? r.lg : '', title: `${r.h} – ${r.a}` });
    runToday(false, T);
  };
  root.querySelector('#fxback').onclick = () => { FXSEL = null; render(); };
  root.querySelector('#fxbas').onclick = e => { const b = e.target.closest('button'); if (!b) return; r.basis = b.dataset.v; root.querySelectorAll('#fxbas button').forEach(x => x.classList.toggle('on', x === b)); run(); };
  root.querySelector('#fxtol').onclick = e => { const c = e.target.closest('.chip'); if (!c) return; fixtureTol = T.tol = +c.dataset.v; root.querySelectorAll('#fxtol .chip').forEach(x => x.classList.toggle('on', x === c)); run(); };
  root.querySelector('#fxsame2')?.addEventListener('change', e => { FXS.same = e.target.checked; ls.set('FXS', FXS); run(); });
  root.querySelector('#fxou')?.addEventListener('change', run);
  root.querySelector('#fxah')?.addEventListener('change', run);
  run();
}

/* ============================ ARAÇLAR (4 özellik) ============================ */
const TS = Object.assign({ tab: 'rank' }, ls.get('TS', {}));
/** Eşleşen maçların kısa listesi (skor + oranlar). mv=true ise açılış→kapanış gösterilir */
function matchList(idx, { limit = 40, mv = false, empty = 'Eşleşen maç yok.' } = {}) {
  const C = DB.cols, list = Array.from(idx).sort((x, y) => C.dt[y] - C.dt[x]), show = list.slice(0, limit);
  if (!list.length) return `<div class="empty">${empty}</div>`;
  return show.map(i => { const r = res(i), hr = hres(i);
    const odds = mv ? `${F2(C.oH[i])}→${F2(C.cH[i])} ${mvHtml(i, 'H')} / ${F2(C.oD[i])}→${F2(C.cD[i])} / ${F2(C.oA[i])}→${F2(C.cA[i])} ${mvHtml(i, 'A')}`
                    : `${F2(C.oH[i])} / ${F2(C.oD[i])} / ${F2(C.oA[i])}`;
    return `<div class="row click" data-i="${i}" style="padding:9px 0;border-bottom:1px solid var(--line);cursor:pointer;gap:8px;flex-wrap:nowrap">
      <div style="flex:1;min-width:0"><div style="font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(DB.teams[C.ht[i]])} – ${esc(DB.teams[C.at[i]])}</div>
      <div class="muted" style="font-size:11px">${dateStr(C.dt[i])} · ${esc(DB.leagues[C.lg[i]].name)} · <span class="mono">${odds}</span></div></div>
      <div style="text-align:right"><div class="mono" style="font-size:17px;font-weight:700">${r ? C.fh[i] + '-' + C.fa[i] : '–'}</div><div class="muted mono" style="font-size:10.5px">İY ${hr ? C.hh[i] + '-' + C.ha[i] : '–'}${r && hr ? ' · ' + RK[hr] + '/' + RK[r] : ''}</div></div></div>`; }).join('')
    + (list.length > show.length ? `<div class="muted" style="font-size:11.5px;margin-top:6px">İlk ${limit} maç gösteriliyor · tamamı aşağıdaki tabloda</div>` : '');
}
function bindRows(el) { el.querySelectorAll('.row[data-i]').forEach(d => d.onclick = () => matchModal(+d.dataset.i)); }
/** Liste + tam istatistik paneli */
function showResult(el, idx, cs, pool, title, mv) {
  lastResult = { idx, cs, pool, st: stats(idx) }; page = 0; sortKey = 'dt'; sortDir = -1;
  renderResult(el);
  el.insertAdjacentHTML('afterbegin', `<div class="card" style="margin-top:14px"><h3>${esc(title)} <span class="tag">${NF(idx.length)} maç</span></h3>${matchList(idx, { mv })}</div>`);
  bindRows(el);
}
const sampleBadge = n => n >= 100 ? ['Yüksek', 'real'] : n >= 30 ? ['Orta', 'user'] : n >= 10 ? ['Düşük', 'unk'] : ['Çok düşük', 'unk'];

function vTools(root) {
  const tabs = [['rank', 'Güvenilir Maçlar'], ['mv', 'Oran Hareketi Arama'], ['team', 'Takım & Karşılaşma'], ['log', 'Tahmin Günlüğü']];
  root.innerHTML = `<div class="chips" id="tstab" style="margin-bottom:14px">${tabs.map(([k, l]) => `<span class="chip ${TS.tab === k ? 'on' : ''}" data-v="${k}" style="font-size:13px;padding:8px 12px">${l}</span>`).join('')}</div><div id="tbody"></div>`;
  root.querySelector('#tstab').onclick = e => { const c = e.target.closest('.chip'); if (!c) return; TS.tab = c.dataset.v; ls.set('TS', TS); render(); };
  const body = root.querySelector('#tbody');
  if (!DB.n) return emptyDB(body);
  ({ rank: tRank, mv: tMove, team: tTeam, log: tLog })[TS.tab](body);
}

/* ---- 4) Bugünkü maçları güvenilirliğe göre sırala ---- */
async function tRank(el) {
  el.innerHTML = '<div class="empty">Hesaplanıyor…</div>';
  const fx = await loadFixtures(); if (VIEW !== 'tools' || TS.tab !== 'rank') return;
  const rows = fxRows(fx), tol = TS.rtol ?? 0.02;
  if (!rows.length) { el.innerHTML = '<div class="empty">Şu an oranı yayınlanmış yaklaşan maç yok (kaynak Salı ve Cuma günleri yükler).</div>'; return; }
  const items = rows.map((r, k) => { const q = quickStats(r, tol); const best = q.n ? ['H', 'D', 'A'].sort((a, b) => q[b] - q[a])[0] : null; return { r, k, q, best }; })
    .sort((a, b) => b.q.n - a.q.n);
  el.innerHTML = `<div class="note info" style="margin-bottom:12px">Yaklaşan maçlar, geçmişte <b>aynı açılış oranlarıyla</b> kaç maç oynandığına göre sıralandı. Çok maçlı eşleşmeler daha güvenilir bir tablo verir; 10'dan az maçlı sonuçlar büyük ölçüde şanstır. "En sık sonuç" geçmişte en çok görüleni gösterir, tahmin değildir.</div>
    <div class="row" style="margin-bottom:12px"><span class="muted" style="font-size:12px">Eşleşme:</span><div class="chips" id="rtol">${[0, 0.02, 0.05].map(t => `<span class="chip ${tol === t ? 'on' : ''}" data-v="${t}">${t ? '±' + t : 'Birebir'}</span>`).join('')}</div></div>
    ${items.map(({ r, k, q, best }) => { const [bl, bc] = sampleBadge(q.n), [lo, hi] = best ? wilson(q[best], q.n) : [0, 0];
      return `<div class="grp" data-k="${k}" style="margin-bottom:8px;cursor:pointer;${q.n < 10 ? 'opacity:.55' : ''}">
        <div class="row" style="justify-content:space-between;flex-wrap:nowrap;gap:8px"><div style="min-width:0"><span class="mono muted" style="font-size:11px">${esc(r.trd.slice(5))} ${esc(r.trt)}</span> <b>${esc(r.h)} – ${esc(r.a)}</b><div class="muted" style="font-size:11px">${esc(lgName(r.lg))} · <span class="mono">${F2(r.oH)} / ${F2(r.oD)} / ${F2(r.oA)}</span></div></div>
          <span class="tag ${bc}">${bl} · ${NF(q.n)} maç</span></div>
        ${q.n ? `<div style="font-size:12.5px;margin-top:6px">En sık sonuç: <b style="color:${HEX[best]}">MS ${RK[best]} · %${P(q[best], q.n, 0)}</b> <span class="muted mono" style="font-size:11px">(GA %${(lo * 100).toFixed(0)}–${(hi * 100).toFixed(0)})</span>
          <span class="muted mono" style="font-size:11px"> · 1 %${P(q.H, q.n, 0)} X %${P(q.D, q.n, 0)} 2 %${P(q.A, q.n, 0)}</span></div>` : '<div class="muted" style="font-size:12px;margin-top:6px">Bu oranlarla geçmiş maç yok.</div>'}</div>`; }).join('')}`;
  el.querySelector('#rtol').onclick = e => { const c = e.target.closest('.chip'); if (!c) return; TS.rtol = +c.dataset.v; ls.set('TS', TS); tRank(el); };
  el.querySelectorAll('[data-k]').forEach(d => d.onclick = () => { FXSEL = +d.dataset.k; fixtureTol = tol; VIEW = 'today'; location.hash = 'today'; window.scrollTo(0, 0); render(); });
}

/* ---- 1) Oran hareketine göre arama ---- */
const MV = Object.assign({ oH: '', oD: '', oA: '', cH: '', cD: '', cA: '', tol: 0.02, out: 'H', dir: 'down', pct: 5, lg: '' }, ls.get('MV', {}));
function tMove(el) {
  const lgs = DB.leagues.filter(l => l.n).sort((a, b) => (a.country + a.name).localeCompare(b.country + b.name, 'tr'));
  const inp = (k, l) => `<div class="fld"><label>${l}</label><input data-m="${k}" inputmode="decimal" placeholder="—" value="${esc(MV[k])}" style="text-align:center;font-size:17px"></div>`;
  el.innerHTML = `<div class="card"><h3>Açılış → kapanış hareketiyle ara</h3>
    <div class="muted" style="font-size:12px;margin-bottom:10px">Örnek: açılışı 1.80 olan ve kapanışa kadar %5'ten fazla düşen ev sahipleri nasıl bitti? Hem açılış* hem kapanış oranı olan maçlar (çoğu 2019/20 sonrası) aranır. Boş alan filtrelenmez.</div>
    <div class="gh" style="font-size:12px;color:var(--tx2);margin-bottom:6px">Açılış* oranları</div>
    <div class="fgrid" style="grid-template-columns:repeat(3,1fr)">${inp('oH', 'MS 1')}${inp('oD', 'MS X')}${inp('oA', 'MS 2')}</div>
    <div class="gh" style="font-size:12px;color:var(--tx2);margin:12px 0 6px">Kapanış oranları (ops.)</div>
    <div class="fgrid" style="grid-template-columns:repeat(3,1fr)">${inp('cH', 'MS 1')}${inp('cD', 'MS X')}${inp('cA', 'MS 2')}</div>
    <div class="fld" style="margin-top:12px"><label>Hareket koşulu</label><div class="row">
      <select class="sel" id="mvout" style="width:auto"><option value="H">MS 1 oranı</option><option value="D">MS X oranı</option><option value="A">MS 2 oranı</option></select>
      <select class="sel" id="mvdir" style="width:auto"><option value="down">en az şu kadar düştü</option><option value="up">en az şu kadar yükseldi</option><option value="flat">en fazla şu kadar değişti</option><option value="any">koşul yok</option></select>
      <div class="rng" style="width:110px"><input id="mvpct" inputmode="decimal" value="${esc(MV.pct)}"><span>%</span></div></div></div>
    <div class="fld" style="margin-top:12px"><label>Tolerans (oranlar için)</label><div class="chips" id="mvtol">${[0, 0.02, 0.05, 0.1].map(t => `<span class="chip ${+MV.tol === t ? 'on' : ''}" data-v="${t}">${t ? '±' + t : 'Birebir'}</span>`).join('')}</div></div>
    <div class="fld" style="margin-top:12px"><label>Lig</label><select class="sel" id="mvlg"><option value="">Tüm ligler</option>${lgs.map(l => `<option value="${esc(l.code)}" ${MV.lg === l.code ? 'selected' : ''}>${esc(l.country)} ${esc(l.name)}</option>`).join('')}</select></div>
    <button class="btn pri" id="mvgo" style="width:100%;margin-top:14px;padding:13px;font-size:15px">Hareketi eşleşen maçları bul</button></div>
    <div id="mvres"></div>`;
  el.querySelector('#mvout').value = MV.out; el.querySelector('#mvdir').value = MV.dir;
  el.querySelectorAll('input[data-m]').forEach(i => i.oninput = () => { MV[i.dataset.m] = i.value.trim(); ls.set('MV', MV); });
  el.querySelector('#mvout').onchange = e => { MV.out = e.target.value; ls.set('MV', MV); };
  el.querySelector('#mvdir').onchange = e => { MV.dir = e.target.value; ls.set('MV', MV); };
  el.querySelector('#mvpct').oninput = e => { MV.pct = e.target.value; ls.set('MV', MV); };
  el.querySelector('#mvlg').onchange = e => { MV.lg = e.target.value; ls.set('MV', MV); };
  el.querySelector('#mvtol').onclick = e => { const c = e.target.closest('.chip'); if (!c) return; MV.tol = +c.dataset.v; ls.set('MV', MV); el.querySelectorAll('#mvtol .chip').forEach(x => x.classList.toggle('on', x === c)); };
  el.querySelector('#mvgo').onclick = () => {
    const C = DB.cols, tol = +MV.tol || 0, e = 1e-4, cs = [];
    for (const k of ['oH', 'oD', 'oA', 'cH', 'cD', 'cA']) { const x = pf(MV[k]); if (x > 1) cs.push([k, x - tol - e, x + tol + e]); }
    const o = MV.out, pct = Math.abs(pf(MV.pct)) || 0, dir = MV.dir, li = MV.lg ? DB.lgIdx.get(MV.lg) : null;
    const arrs = cs.map(c => [C[c[0]], c[1], c[2]]), out = []; let pool = 0;
    outer: for (let i = 0; i < DB.n; i++) {
      if (C.rel[i] < 1 || (li != null && C.lg[i] !== li)) continue;
      if (!(C.oH[i] > 1 && C.cH[i] > 1)) continue; pool++;
      for (const [a, lo, hi] of arrs) { const v = a[i]; if (!(v >= lo && v <= hi)) continue outer; }
      if (dir !== 'any') { const p = mvPct(i, o); if (isNaN(p)) continue; if (dir === 'down' && !(p <= -pct)) continue; if (dir === 'up' && !(p >= pct)) continue; if (dir === 'flat' && !(Math.abs(p) <= pct)) continue; }
      out.push(i);
    }
    const dtxt = dir === 'any' ? '' : ` · MS ${RK[o]} ${dir === 'down' ? '≥%' + pct + ' düştü' : dir === 'up' ? '≥%' + pct + ' yükseldi' : '±%' + pct + ' içinde'}`;
    showResult(el.querySelector('#mvres'), out, cs, pool, 'Açılış → kapanış eşleşen maçlar' + dtxt, true);
    el.querySelector('#mvres').scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
}

/* ---- 2) Takım & karşılaşma geçmişi ---- */
const TM = Object.assign({ a: '', b: '', min: '', max: '', side: 'all', basis: 'o' }, ls.get('TM', {}));
function teamIdxSet(name) { const q = normTeam(name); const s = new Set(); if (!q) return s; DB.teams.forEach((t, i) => { if (normTeam(t) === q) s.add(i); }); if (!s.size) DB.teams.forEach((t, i) => { if (normTeam(t).includes(q)) s.add(i); }); return s; }
function tTeam(el) {
  const names = [...new Set(DB.teams)].sort((a, b) => a.localeCompare(b, 'tr'));
  el.innerHTML = `<datalist id="teamlist">${names.map(n => `<option value="${esc(n)}">`).join('')}</datalist>
    <div class="card"><h3>Takım geçmişi ve karşılaşmalar</h3>
    <div class="muted" style="font-size:12px;margin-bottom:10px">İsimler kaynakta İngilizce yazılır (ör. Galatasaray, Fenerbahce, Man City, Real Madrid). Yazmaya başlayınca öneriler çıkar.</div>
    <div class="fgrid" style="grid-template-columns:1fr 1fr">
      <div class="fld"><label>Takım</label><input id="tma" list="teamlist" value="${esc(TM.a)}" placeholder="ör. Chelsea" style="font-family:inherit"></div>
      <div class="fld"><label>Rakip (ops., karşılaşma geçmişi)</label><input id="tmb" list="teamlist" value="${esc(TM.b)}" placeholder="ör. Crystal Palace" style="font-family:inherit"></div></div>
    <div class="fld" style="margin-top:12px"><label>Takımın kendi MS oranı aralığı (ops.)</label><div class="row">
      <div class="rng" style="width:170px"><input id="tmmin" inputmode="decimal" placeholder="min" value="${esc(TM.min)}"><span>–</span><input id="tmmax" inputmode="decimal" placeholder="maks" value="${esc(TM.max)}"></div>
      <select class="sel" id="tmbas" style="width:auto"><option value="o">Açılış*</option><option value="c">Kapanış</option></select>
      <select class="sel" id="tmside" style="width:auto"><option value="all">Ev + deplasman</option><option value="home">Sadece evinde</option><option value="away">Sadece deplasmanda</option></select></div></div>
    <button class="btn pri" id="tmgo" style="width:100%;margin-top:14px;padding:13px;font-size:15px">Göster</button></div><div id="tmres"></div>`;
  el.querySelector('#tmbas').value = TM.basis; el.querySelector('#tmside').value = TM.side;
  const sv = () => { TM.a = el.querySelector('#tma').value.trim(); TM.b = el.querySelector('#tmb').value.trim(); TM.min = el.querySelector('#tmmin').value.trim(); TM.max = el.querySelector('#tmmax').value.trim(); TM.basis = el.querySelector('#tmbas').value; TM.side = el.querySelector('#tmside').value; ls.set('TM', TM); };
  el.querySelector('#tmgo').onclick = () => { sv(); runTeam(el.querySelector('#tmres')); };
  if (TM.a) runTeam(el.querySelector('#tmres'));
}
function runTeam(out) {
  const C = DB.cols, A = teamIdxSet(TM.a), B = TM.b ? teamIdxSet(TM.b) : null;
  if (!A.size) { out.innerHTML = `<div class="empty" style="margin-top:14px">"${esc(TM.a)}" bulunamadı. Önerilerden seçmeyi dene.</div>`; return; }
  const lo = pf(TM.min), hi = pf(TM.max), p = TM.basis, idx = [], h2h = [];
  const rec = { n: 0, W: 0, D: 0, L: 0, gf: 0, ga: 0 };
  for (let i = 0; i < DB.n; i++) {
    if (C.rel[i] < 1) continue;
    const home = A.has(C.ht[i]), away = A.has(C.at[i]); if (!home && !away) continue;
    if (B && ((home && B.has(C.at[i])) || (away && B.has(C.ht[i])))) h2h.push(i);
    if (TM.side === 'home' && !home) continue; if (TM.side === 'away' && !away) continue;
    const own = C[p + (home ? 'H' : 'A')][i];
    if ((isFinite(lo) || isFinite(hi)) && !(own > 1 && (!isFinite(lo) || own >= lo - 1e-4) && (!isFinite(hi) || own <= hi + 1e-4))) continue;
    idx.push(i);
    const r = res(i); if (!r) continue; rec.n++; const gf = home ? C.fh[i] : C.fa[i], ga = home ? C.fa[i] : C.fh[i]; rec.gf += gf; rec.ga += ga; rec[gf > ga ? 'W' : gf < ga ? 'L' : 'D']++;
  }
  const rng = isFinite(lo) || isFinite(hi) ? ` · kendi ${p === 'o' ? 'açılış*' : 'kapanış'} oranı ${isFinite(lo) ? lo.toFixed(2) : '…'}–${isFinite(hi) ? hi.toFixed(2) : '…'}` : '';
  const side = TM.side === 'home' ? ' · evinde' : TM.side === 'away' ? ' · deplasmanda' : '';
  let html = `<div class="card" style="margin-top:14px"><h3>${esc(TM.a)}${side}${rng} <span class="tag">${NF(rec.n)} maç</span></h3>
    ${rec.n ? `${hbar('Kazandı', rec.W, rec.n, HEX.g)}${hbar('Berabere', rec.D, rec.n, HEX.D)}${hbar('Kaybetti', rec.L, rec.n, HEX.r)}
    <div class="muted" style="font-size:12px">Maç başı attığı <b class="mono">${(rec.gf / rec.n).toFixed(2)}</b>, yediği <b class="mono">${(rec.ga / rec.n).toFixed(2)}</b></div>` : '<div class="muted">Bu koşulda maç yok.</div>'}</div>`;
  if (B) {
    const s = { n: 0, W: 0, D: 0, L: 0 }; for (const i of h2h) { const r = res(i); if (!r) continue; s.n++; const aHome = A.has(C.ht[i]); const w = r === 'D' ? 'D' : (r === 'H') === aHome ? 'W' : 'L'; s[w]++; }
    html += `<div class="card" style="margin-top:14px"><h3>Karşılaşma geçmişi: ${esc(TM.a)} – ${esc(TM.b)} <span class="tag">${NF(h2h.length)} maç</span></h3>
      ${s.n ? `<div style="font-size:13px;margin-bottom:8px">${esc(TM.a)}: <b style="color:var(--down)">${s.W} G</b> · <b>${s.D} B</b> · <b style="color:var(--up)">${s.L} M</b></div>` : ''}${matchList(h2h, { limit: 60, empty: 'Bu iki takım veritabanında karşılaşmamış.' })}</div>`;
  }
  html += `<div class="card" style="margin-top:14px"><h3>Maçlar <span class="tag">${NF(idx.length)}</span></h3>${matchList(idx, { limit: 60 })}</div>`;
  out.innerHTML = html; bindRows(out);
}

/* ---- 3) Tahmin günlüğü (bu cihazda saklanır) ---- */
const PICKS = { '1': 'MS 1', 'X': 'MS X', '2': 'MS 2', 'O': '2.5 Üst', 'U': '2.5 Alt', 'KY': 'KG Var', 'KN': 'KG Yok' };
function pickOdds(r, pk) { return { '1': r.oH, 'X': r.oD, '2': r.oA, 'O': r.oO, 'U': r.oU }[pk] || ''; }
function evalPick(e) {
  const li = DB.lgIdx.get(e.lg); if (li == null) return null;
  const i = DB.keys.get(li + '|' + dateInt(e.d) + '|' + normTeam(e.h) + '|' + normTeam(e.a)); if (i == null) return null;
  const C = DB.cols, h = C.fh[i], a = C.fa[i]; if (h < 0) return null;
  const ok = { '1': h > a, 'X': h === a, '2': h < a, 'O': h + a > 2.5, 'U': h + a < 2.5, 'KY': h > 0 && a > 0, 'KN': !(h > 0 && a > 0) }[e.pk];
  return { ok, score: h + '-' + a, i };
}
async function tLog(el) {
  const fx = await loadFixtures(); if (VIEW !== 'tools' || TS.tab !== 'log') return;
  const rows = fxRows(fx), J = ls.get('journal', []);
  const ev = J.map(e => ({ e, r: evalPick(e) }));
  const done = ev.filter(x => x.r), hit = done.filter(x => x.r.ok).length;
  let net = 0, netN = 0; for (const x of done) { const o = pf(x.e.odds); if (o > 1) { netN++; net += x.r.ok ? o - 1 : -1; } }
  const byPick = {}, byBand = {}; const band = o => !(o > 1) ? 'oran yok' : o < 1.5 ? '< 1.50' : o < 2 ? '1.50–1.99' : o < 3 ? '2.00–2.99' : '3.00+';
  for (const x of done) { for (const [m, k] of [[byPick, PICKS[x.e.pk]], [byBand, band(pf(x.e.odds))]]) { m[k] = m[k] || [0, 0]; m[k][0]++; if (x.r.ok) m[k][1]++; } }
  const tbl = (m) => Object.entries(m).map(([k, [n, w]]) => `<tr><td>${esc(k)}</td><td class="n">${n}</td><td class="n"><b>%${P(w, n, 0)}</b></td><td class="n muted">${ciTxt(w, n).replace('%95 GA: ', '')}</td></tr>`).join('');
  el.innerHTML = `
  <div class="card"><h3>Yeni tahmin ekle</h3>
    <div class="fld"><label>Maç (yaklaşan maçlardan)</label><select class="sel" id="jfx"><option value="">— seç —</option>${rows.map((r, k) => `<option value="${k}">${esc(r.trd.slice(5))} ${esc(r.trt)} · ${esc(r.h)} – ${esc(r.a)}</option>`).join('')}</select></div>
    <div class="fgrid" style="grid-template-columns:1fr 1fr;margin-top:10px">
      <div class="fld"><label>Tahmin</label><select class="sel" id="jpk">${Object.entries(PICKS).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></div>
      <div class="fld"><label>Oran (ops.)</label><input id="jod" inputmode="decimal" placeholder="—" style="text-align:center"></div></div>
    <div class="fld" style="margin-top:10px"><label>Not (ops.)</label><input id="jnote" placeholder="neden bu tahmin?" style="font-family:inherit"></div>
    <button class="btn pri" id="jadd" style="width:100%;margin-top:12px;padding:12px">Günlüğe ekle</button>
    <div class="muted" style="font-size:11.5px;margin-top:8px">Maç bitip sonuç veritabanına girince (genelde 1–3 gün) tahmin otomatik kontrol edilir. Kayıtlar <b>bu cihazda</b> saklanır; yedek için aşağıdan dışa aktar.</div></div>
  <div class="grid g3" style="margin-top:14px">
    ${kpi('Sonuçlanan', NF(done.length), `${J.length - done.length} bekliyor`)}
    ${kpi('İsabet', done.length ? '%' + P(hit, done.length) : '–', done.length ? `${hit}/${done.length} · ${ciTxt(hit, done.length)}` : 'henüz sonuç yok')}
    ${kpi('Sabit 1 birim', netN ? (net >= 0 ? '+' : '') + net.toFixed(2) : '–', netN ? `${netN} oranlı tahmin · getiri %${(100 * net / netN).toFixed(1)}` : 'oran girilmiş tahmin yok')}</div>
  ${done.length ? `<div class="grid g2" style="margin-top:14px"><div class="card"><h3>Tahmin türüne göre</h3><table><thead><tr><th></th><th class="n">n</th><th class="n">İsabet</th><th class="n">%95 GA</th></tr></thead><tbody>${tbl(byPick)}</tbody></table></div>
    <div class="card"><h3>Oran aralığına göre</h3><table><thead><tr><th></th><th class="n">n</th><th class="n">İsabet</th><th class="n">%95 GA</th></tr></thead><tbody>${tbl(byBand)}</tbody></table></div></div>` : ''}
  ${done.length && done.length < 50 ? `<div class="note" style="margin-top:14px">${done.length} sonuçlanmış tahmin, gerçek isabet oranını ölçmek için henüz az. Güven aralığı daralana kadar (en az 100 tahmin) yüzdeleri temkinli oku.</div>` : ''}
  <div class="card" style="margin-top:14px"><h3>Tahminler <span class="tag">${J.length}</span></h3>
    ${ev.length ? ev.slice().reverse().map(({ e, r }) => `<div class="row" style="padding:9px 0;border-bottom:1px solid var(--line);gap:8px;flex-wrap:nowrap">
      <div style="flex:1;min-width:0"><div style="font-weight:600">${esc(e.h)} – ${esc(e.a)}</div><div class="muted" style="font-size:11px">${esc(e.d)} · ${esc(lgName(e.lg))} · <b style="color:var(--tx)">${PICKS[e.pk]}</b>${e.odds ? ' @ ' + esc(e.odds) : ''}${e.note ? ' · ' + esc(e.note) : ''}</div></div>
      <div style="text-align:right">${r ? `<div class="mono" style="font-weight:700">${r.score}</div><span class="tag ${r.ok ? 'real' : 'unk'}">${r.ok ? 'Tuttu' : 'Tutmadı'}</span>` : '<span class="tag">Bekliyor</span>'}</div>
      <button class="btn sm" data-del="${esc(e.id)}" title="Sil">✕</button></div>`).join('') : '<div class="muted">Henüz tahmin yok.</div>'}
    <div class="row" style="margin-top:12px"><button class="btn sm" id="jexp">Dışa aktar (yedek)</button><button class="btn sm" id="jimp">İçe aktar</button><input type="file" id="jfile" accept=".json" hidden></div></div>`;
  const fxSel = el.querySelector('#jfx'), pk = el.querySelector('#jpk'), od = el.querySelector('#jod');
  const fill = () => { const r = rows[+fxSel.value]; if (r && fxSel.value !== '') { const o = pickOdds(r, pk.value); od.value = o ? (+o).toFixed(2) : ''; } };
  fxSel.onchange = fill; pk.onchange = fill;
  el.querySelector('#jadd').onclick = () => {
    if (fxSel.value === '') return alert('Önce bir maç seç.');
    const r = rows[+fxSel.value];
    J.push({ id: 'j' + Date.now(), lg: r.lg, d: r.d, h: r.h, a: r.a, pk: pk.value, odds: od.value.trim(), note: el.querySelector('#jnote').value.trim(), at: new Date().toISOString() });
    ls.set('journal', J); tLog(el);
  };
  el.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { if (!confirm('Bu tahmin silinsin mi?')) return; ls.set('journal', J.filter(e => e.id !== b.dataset.del)); tLog(el); });
  el.querySelector('#jexp').onclick = () => { const b = new Blob([JSON.stringify(J, null, 1)], { type: 'application/json' }), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'oran-krali-tahmin-gunlugu.json'; a.click(); };
  el.querySelector('#jimp').onclick = () => el.querySelector('#jfile').click();
  el.querySelector('#jfile').onchange = async e => { try { const arr = JSON.parse(await e.target.files[0].text()); if (!Array.isArray(arr)) throw 0; const ids = new Set(J.map(x => x.id)); for (const x of arr) if (x && x.id && !ids.has(x.id)) J.push(x); ls.set('journal', J); tLog(el); } catch { alert('Dosya okunamadı.'); } };
}

/* ---------- BENZER ORAN ARAMA ---------- */
const Q = Object.assign({ mode: 'tol', tol: 0.05, v: {}, r: {} }, ls.get('Q', {}));
let lastResult = null, page = 0, sortKey = 'dt', sortDir = -1;
function vSearch(root) {
  if (!DB.n) emptyDB(root);
  root.appendChild(filterBar(() => {}));
  const cov = {}; const C = DB.cols;
  for (const k of [...ODDS, ...LINES]) { let c = 0; for (let i = 0; i < DB.n; i++) if (!isNaN(C[k][i])) c++; cov[k] = c; }
  const card = document.createElement('div'); card.className = 'card';
  card.innerHTML = `<h3>Oran kriterleri
      <span class="seg tag" style="padding:0"><button data-m="tol" class="${Q.mode === 'tol' ? 'on' : ''}">Değer ± Tolerans</button><button data-m="rng" class="${Q.mode === 'rng' ? 'on' : ''}">Min – Maks Aralık</button></span></h3>
    <div class="muted" style="font-size:12px;margin-bottom:10px">Boş bırakılan alan filtrelenmez. ${Q.mode === 'tol' ? 'Her alan için girilen oran ± tolerans aralığı aranır.' : 'Her alan için alt ve üst sınır girin (biri boş olabilir).'}</div>
    ${Q.mode === 'tol' ? `<div class="row" style="margin-bottom:12px"><div class="fld" style="width:140px"><label>Tolerans (±)</label><input id="tol" inputmode="decimal" value="${Q.tol}"></div>
      <div class="chips" id="tolq">${[0.01, 0.02, 0.05, 0.1, 0.2].map(t => `<span class="chip ${+Q.tol === t ? 'on' : ''}" data-t="${t}">±${t}</span>`).join('')}</div></div>` : ''}
    <div class="grid g2">${GROUPS.filter(g => g.imp || g.f.some(k => cov[k])).map(g => `<div class="grp"><div class="gh">${g.t}${g.imp ? ' <span class="tag user">yalnız içe aktarılan veride</span>' : ''}</div>
      <div class="fgrid">${g.f.map(k => `<div class="fld"><label>${FIELD[k].replace('*', '').replace(' Açılış', '').replace(' Kapanış', '').replace('AH ', '')}</label>${Q.mode === 'tol'
        ? `<input data-k="${k}" inputmode="decimal" placeholder="—" value="${Q.v[k] ?? ''}">`
        : `<div class="rng"><input data-k="${k}" data-b="0" inputmode="decimal" placeholder="min" value="${Q.r[k]?.[0] ?? ''}"><span>–</span><input data-k="${k}" data-b="1" inputmode="decimal" placeholder="maks" value="${Q.r[k]?.[1] ?? ''}"></div>`}
        <div class="cnt">${NF(cov[k])} maçta var</div></div>`).join('')}</div></div>`).join('')}</div>
    <div class="row" style="margin-top:14px"><button class="btn pri" id="go">Geçmiş maçları tara</button>${Q.mode === 'tol' ? '<button class="btn" id="nearest">En benzer 50 maçı bul</button>' : ''}<button class="btn" id="clr">Temizle</button>
      <button class="btn sm" id="ex1" title="Proje talimatındaki örnek aralıklar">Örnek aralığı yükle</button><span class="spacer"></span><span class="muted" id="qinfo"></span></div>`;
  root.appendChild(card);
  const out = document.createElement('div'); out.id = 'sres'; root.appendChild(out);
  card.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { Q.mode = b.dataset.m; ls.set('Q', Q); render(); });
  card.querySelectorAll('input[data-k]').forEach(inp => inp.oninput = () => {
    const k = inp.dataset.k;
    if (Q.mode === 'tol') { if (inp.value.trim()) Q.v[k] = inp.value.trim(); else delete Q.v[k]; }
    else { Q.r[k] = Q.r[k] || ['', '']; Q.r[k][+inp.dataset.b] = inp.value.trim(); if (!Q.r[k][0] && !Q.r[k][1]) delete Q.r[k]; }
    ls.set('Q', Q);
  });
  const tolEl = card.querySelector('#tol'); if (tolEl) tolEl.oninput = () => { Q.tol = tolEl.value; ls.set('Q', Q); };
  card.querySelector('#tolq')?.addEventListener('click', e => { const c = e.target.closest('.chip'); if (!c) return; Q.tol = +c.dataset.t; ls.set('Q', Q); render(); });
  card.querySelector('#clr').onclick = () => { Q.v = {}; Q.r = {}; ls.set('Q', Q); lastResult = null; render(); };
  card.querySelector('#ex1').onclick = () => { Q.mode = 'rng'; Q.r = { oH: ['1.70', '2.00'], oD: ['3.00', '3.80'], oA: ['3.50', '5.00'], cH: ['1.60', '1.90'], cD: ['3.00', '4.00'], cA: ['3.50', '5.50'] }; ls.set('Q', Q); render(); };
  const nearest = card.querySelector('#nearest');
  if (nearest) {
    const hint = card.querySelector('#qinfo');
    hint.textContent = 'Benzerlik için MS 1/X/2 açılış ve kapanışını girin. Yalnız bu altı oran ve genel filtreler kullanılır.';
    nearest.onclick = () => {
      const values = SIX.map(k => Number(String(Q.v[k] ?? '').trim().replace(',', '.')));
      if (!values.every(v => Number.isFinite(v) && v > 1)) {
        hint.textContent = 'Altı MS oranının her biri 1’den büyük olmalı.';
        return;
      }
      nearestSearch(values, out);
    };
  }
  card.querySelector('#go').onclick = () => { runSearch(); renderResult(out); out.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  if (lastResult) renderResult(out);
}
function conds() {
  const cs = [], tol = Math.abs(pf(Q.tol)) || 0;
  if (Q.mode === 'tol') { for (const k in Q.v) { const v = pf(Q.v[k]); if (okVal(k, v)) cs.push([k, v - tol - 1e-4, v + tol + 1e-4]); } }
  else for (const k in Q.r) { const a = pf(Q.r[k][0]), b = pf(Q.r[k][1]); if (isFinite(a) || isFinite(b)) cs.push([k, isFinite(a) ? a - 1e-6 : -Infinity, isFinite(b) ? b + 1e-6 : Infinity]); }
  return cs;
}
const SIX = ['oH', 'oD', 'oA', 'cH', 'cD', 'cA'];
function rankOdds(C, pool, target, before = Infinity) {
  const scores = new Map();
  for (const i of pool) {
    if (!(C.dt[i] < before && C.fh[i] >= 0 && C.fa[i] >= 0)) continue;
    let distance = 0;
    for (let j = 0; j < SIX.length; j++) {
      const value = C[SIX[j]][i];
      if (!Number.isFinite(value) || value <= 1) { distance = Infinity; break; }
      distance += Math.abs(Math.log(value / target[j]));
    }
    if (Number.isFinite(distance)) scores.set(i, 100 * Math.exp(-distance / SIX.length));
  }
  const idx = [...scores.keys()].sort((a, b) => scores.get(b) - scores.get(a) || C.dt[b] - C.dt[a]).slice(0, 50);
  return { idx, scores };
}
function nearestSearch(target, out, before) {
  const {idx, scores} = rankOdds(DB.cols, baseIdx(), target, before);
  const fmt = values => values.map(x => x.toFixed(2)).join(' / ');
  const label = fmt(target.slice(0, 3)) + ' → ' + fmt(target.slice(3)) + (before ? ' · ' + dateStr(before) + ' öncesi' : '');
  lastResult = {idx, scores, label, cs: [], pool: scores.size, st: stats(idx)};
  page = 0; sortKey = 'similarity'; sortDir = -1;
  renderResult(out);
  out.scrollIntoView({behavior: 'smooth', block: 'start'});
}
function runSearch() {
  if (sortKey === 'similarity') { sortKey = 'dt'; sortDir = -1; }
  const cs = conds(), base = baseIdx(), C = DB.cols, arrs = cs.map(c => [C[c[0]], c[1], c[2]]), out = [];
  outer: for (const i of base) { for (const [a, lo, hi] of arrs) { const v = a[i]; if (!(v >= lo && v <= hi)) continue outer; } out.push(i); }
  lastResult = { idx: out, cs, pool: base.length, st: stats(out) }; page = 0;
}
function renderResult(out) {
  const R = lastResult; if (!R) return;
  const st = R.st, n = st.n;
  const cdesc = R.cs.length ? R.cs.map(([k, a, b]) => `${FIELD[k]} ${isFinite(a) ? (a + 1e-6).toFixed(2) : '…'}–${isFinite(b) ? (b - 1e-6).toFixed(2) : '…'}`).join(' · ') : 'Oran kriteri yok (tüm havuz)';
  const io = st.imp.o, ic = st.imp.c;
  const row = (k, lbl) => { const ro = st.roi.o[k], rc = st.roi.c[k];
    return `<tr><td><span class="res ${k}">${RK[k]}</span> ${lbl}</td><td class="n">${st[k]}</td><td class="n"><b>%${P(st[k], st.ft)}</b></td><td class="n muted">${ciTxt(st[k], st.ft).replace('%95 GA: ', '')}</td>
      <td class="n">${io.n ? '%' + (100 * io[k] / io.n).toFixed(1) : '–'}</td><td class="n">${ic.n ? '%' + (100 * ic[k] / ic.n).toFixed(1) : '–'}</td>
      <td class="n ${ro[0] ? (ro[1] >= 0 ? 'mv dn' : 'mv up') : ''}">${ro[0] ? (100 * ro[1] / ro[0]).toFixed(1) + '%' : '–'}</td><td class="n ${rc[0] ? (rc[1] >= 0 ? 'mv dn' : 'mv up') : ''}">${rc[0] ? (100 * rc[1] / rc[0]).toFixed(1) + '%' : '–'}</td></tr>`; };
  const htft = ['1/1', 'X/1', '2/1', '1/X', 'X/X', '2/X', '1/2', 'X/2', '2/2'];
  const mx = Math.max(1, ...htft.map(k => st.htft[k] || 0));
  const scores = Object.entries(st.score).sort((a, b) => b[1] - a[1]).slice(0, 12);
  const lgs = Object.entries(st.lg).sort((a, b) => b[1] - a[1]).slice(0, 10);
  const small = n < 30;
  out.innerHTML = `
  <div class="sec-title">Sonuçlar <span class="tag">${esc(R.label || cdesc)}</span></div>
  ${R.scores ? '<p class="muted">En yakın 50 maç · Her oranda küçük değerin büyük değere oranı alınır. Altı oranın geometrik ortalaması benzerlik yüzdesidir. Kazanma olasılığı göstermez.</p>' : ''}
  ${small ? `<div class="note" style="margin-bottom:12px"><b>Küçük örneklem (${n} maç).</b> Yüzdeler bu kadar az maçta çok oynaktır; güven aralıklarına bakın veya toleransı genişletin.</div>` : ''}
  <div class="grid g6">
    ${kpi('Eşleşen maç', NF(n), `Havuz: ${NF(R.pool)} · %${P(n, R.pool, 2)}`)}
    ${(() => { const m = Math.max(st.H, st.D, st.A); const g = (k, v) => st.ft && st[k] === m ? `<span style="color:${GREEN}">${v} ▲</span>` : v; st._g = g; return ''; })()}
    ${kpi('MS 1', st._g('H', '%' + P(st.H, st.ft)), `${st.H}/${st.ft} <span class="ci">${ciTxt(st.H, st.ft)}</span>`)}
    ${kpi('MS X', st._g('D', '%' + P(st.D, st.ft)), `${st.D}/${st.ft} <span class="ci">${ciTxt(st.D, st.ft)}</span>`)}
    ${kpi('MS 2', st._g('A', '%' + P(st.A, st.ft)), `${st.A}/${st.ft} <span class="ci">${ciTxt(st.A, st.ft)}</span>`)}
    ${kpi('Ort. gol', st.ft ? (st.goals / st.ft).toFixed(2) : '–', `2.5 Üst %${P(st.o25, st.ft)} · KG %${P(st.btts, st.ft)}`)}
    ${kpi('İY verisi', NF(st.ht), `İY 0.5 Üst %${P(st.h05, st.ht)} · 1.5 Üst %${P(st.h15, st.ht)}`)}
  </div>
  <div class="grid g3" style="margin-top:14px">
    <div class="card"><h3>Maç sonucu</h3>${bar3(st)}<div style="margin-top:12px">
      ${hbar('Ev (1)', st.H, st.ft, st.H === Math.max(st.H, st.D, st.A) ? HEX.g : HEX.H, ic.n ? 100 * ic.H / ic.n : io.n ? 100 * io.H / io.n : null)}
      ${hbar('Ber. (X)', st.D, st.ft, st.D === Math.max(st.H, st.D, st.A) ? HEX.g : HEX.D, ic.n ? 100 * ic.D / ic.n : io.n ? 100 * io.D / io.n : null)}
      ${hbar('Dep. (2)', st.A, st.ft, st.A === Math.max(st.H, st.D, st.A) ? HEX.g : HEX.A, ic.n ? 100 * ic.A / ic.n : io.n ? 100 * io.A / io.n : null)}</div>
      <div class="muted" style="font-size:11px">Beyaz çizgi: oranların ima ettiği ortalama olasılık (marj arındırılmış).</div></div>
    <div class="card"><h3>Gol pazarları</h3>
      ${(() => { const pair = (a, b, la, lb, n) => hbar(la, a, n, a >= b ? HEX.g : '#4a5568') + hbar(lb, b, n, b > a ? HEX.g : '#4a5568');
        return pair(st.o25, st.ft - st.o25, '2.5 Üst', '2.5 Alt', st.ft) + pair(st.btts, st.ft - st.btts, 'KG Var', 'KG Yok', st.ft)
          + pair(st.h05, st.ht - st.h05, 'İY 0.5 Ü', 'İY 0.5 A', st.ht) + pair(st.h15, st.ht - st.h15, 'İY 1.5 Ü', 'İY 1.5 A', st.ht); })()}
      <div class="muted" style="font-size:11px">Yeşil: çiftin yüksek olanı.</div></div>
    <div class="card"><h3>İY / MS matrisi <span class="tag">${NF(st.ht)} maç</span></h3>
      <div class="matrix"><div class="h"></div><div class="h">MS 1</div><div class="h">MS X</div><div class="h">MS 2</div>
      ${['1', 'X', '2'].map(h => `<div class="h">İY ${h}</div>${['1', 'X', '2'].map(f => { const v = st.htft[h + '/' + f] || 0; return `<div style="background:${v === mx && v > 0 ? '#2fcf7f40;outline:2px solid #2fcf7f' : `rgba(53,211,192,${(0.06 + 0.55 * v / mx).toFixed(2)})`}" title="${h}/${f}: ${v}"><b>${h}/${f}</b><br>%${P(v, st.ht)}<br><span class="muted">${v}</span></div>`; }).join('')}`).join('')}</div>
      <div style="margin-top:10px">${(() => { const m = Math.max(st.hH, st.hD, st.hA); return hbar('İY 1', st.hH, st.ht, st.hH === m ? HEX.g : HEX.H) + hbar('İY X', st.hD, st.ht, st.hD === m ? HEX.g : HEX.D) + hbar('İY 2', st.hA, st.ht, st.hA === m ? HEX.g : HEX.A); })()}</div></div>
  </div>
  ${st.ah.n ? `<div class="card" style="margin-top:14px"><h3>Asya handikap · ev sahibi tarafı <span class="tag">${NF(st.ah.n)} maç · Bet365 çizgisi${st.ah.src.c ? ' (açılış* yoksa kapanış)' : ''}</span></h3>
    ${hbar('Kazandı', st.ah.W, st.ah.n, HEX.g)}${hbar('Yarım kaz.', st.ah.HW, st.ah.n, '#7be3ad')}${hbar('İade', st.ah.P, st.ah.n, '#667286')}${hbar('Yarım kay.', st.ah.HL, st.ah.n, '#f19090')}${hbar('Kaybetti', st.ah.L, st.ah.n, HEX.r)}
    <div class="muted" style="font-size:11.5px">Ev sahibi, maçın Bet365 handikap çizgisiyle oynandığında nasıl sonuçlanırdı (ör. -0.5 çizgide 1-0 = kazandı). Deplasman tarafı bunun tersidir.</div></div>` : ''}
  <div class="card" style="margin-top:14px"><h3>Gerçekleşen vs. oranların ima ettiği olasılık · tarihsel sabit bahis getirisi</h3>
    <div class="tw"><table><thead><tr><th>Sonuç</th><th class="n">Adet</th><th class="n">Gerçekleşen</th><th class="n">%95 güven aralığı</th><th class="n">İma (açılış*)</th><th class="n">İma (kapanış)</th><th class="n">Getiri açılış*</th><th class="n">Getiri kapanış</th></tr></thead>
    <tbody>${row('H', 'Ev')}${row('D', 'Beraberlik')}${row('A', 'Deplasman')}
      <tr><td>2.5 Üst</td><td class="n">${st.o25}</td><td class="n"><b>%${P(st.o25, st.ft)}</b></td><td class="n muted">${ciTxt(st.o25, st.ft).replace('%95 GA: ', '')}</td><td class="n">–</td><td class="n">–</td>${['o', 'c'].map(p => { const r = st.roi[p].O; return `<td class="n ${r[0] ? (r[1] >= 0 ? 'mv dn' : 'mv up') : ''}">${r[0] ? (100 * r[1] / r[0]).toFixed(1) + '%' : '–'}</td>`; }).join('')}</tr>
      <tr><td>2.5 Alt</td><td class="n">${st.ft - st.o25}</td><td class="n"><b>%${P(st.ft - st.o25, st.ft)}</b></td><td class="n muted">${ciTxt(st.ft - st.o25, st.ft).replace('%95 GA: ', '')}</td><td class="n">–</td><td class="n">–</td>${['o', 'c'].map(p => { const r = st.roi[p].U; return `<td class="n ${r[0] ? (r[1] >= 0 ? 'mv dn' : 'mv up') : ''}">${r[0] ? (100 * r[1] / r[0]).toFixed(1) + '%' : '–'}</td>`; }).join('')}</tr>
    </tbody></table></div>
    <div class="muted" style="font-size:11.5px;margin-top:8px">Getiri: her maça 1 birim yatırılsaydı geçmişte oluşacak net sonuç (yüzde). Ortalama marj: açılış* %${io.n ? (100 * io.m / io.n).toFixed(1) : '–'}, kapanış %${ic.n ? (100 * ic.m / ic.n).toFixed(1) : '–'}. <b>Geçmiş performans gelecekteki sonucu garanti etmez; bu tablo tahmin değildir.</b></div></div>
  <div class="grid g2" style="margin-top:14px">
    <div class="card"><h3>Toplam gol dağılımı</h3>${barChart({ labels: ['0', '1', '2', '3', '4', '5', '6', '7+'], series: [{ name: 'Maç', color: HEX.acc, values: st.ghist }], h: 190 })}</div>
    <div class="card"><h3>En sık skorlar · Lig dağılımı</h3><div class="grid g2">
      <div>${scores.map(([s, c]) => `<div class="hb" style="grid-template-columns:44px 1fr 70px"><span class="mono">${s}</span><div class="tr"><i style="width:${100 * c / (scores[0]?.[1] || 1)}%;background:${HEX.gold}"></i></div><span class="v">${c} · %${P(c, st.ft)}</span></div>`).join('') || '<span class="muted">–</span>'}</div>
      <div>${lgs.map(([l, c]) => `<div style="font-size:12px;display:flex;justify-content:space-between;padding:3px 0;border-bottom:1px solid var(--line)"><span>${esc(DB.leagues[l].country)} ${esc(DB.leagues[l].name)}</span><span class="mono">${c}</span></div>`).join('')}</div></div></div>
  </div>
  <div class="card" style="margin-top:14px"><h3>Eşleşen maçlar <span class="tag">${NF(n)}</span><button class="btn sm" id="csv" style="margin-left:auto">CSV indir</button></h3><div id="mtab"></div></div>`;
  out.querySelector('#csv').onclick = () => exportCSV(R.idx);
  renderMatchTable(out.querySelector('#mtab'), R.idx);
}
function sortIdx(idx) {
  const C = DB.cols, a = Array.from(idx), k = sortKey;
  const val = k === 'similarity' ? i => lastResult.scores.get(i) : k === 'lg' ? i => DB.leagues[C.lg[i]].name : k === 'res' ? i => res(i) || '' : k === 'mv' ? i => mvPct(i, 'H') : i => C[k][i];
  a.sort((x, y) => { let p = val(x), q = val(y); if (typeof p === 'number' && isNaN(p)) return 1; if (typeof q === 'number' && isNaN(q)) return -1; return (p > q ? 1 : p < q ? -1 : 0) * sortDir; });
  return a;
}
function mvPct(i, o) { const C = DB.cols, a = C['o' + o][i], b = C['c' + o][i]; return a > 1 && b > 1 ? 100 * (b - a) / a : NaN; }
function mvHtml(i, o) { const p = mvPct(i, o); if (isNaN(p)) return ''; const cls = p < -0.5 ? 'dn' : p > 0.5 ? 'up' : 'eq'; return `<span class="mv ${cls}">${p < -0.5 ? '▼' : p > 0.5 ? '▲' : '•'}${Math.abs(p).toFixed(1)}%</span>`; }
function renderMatchTable(el, idx) {
  const PS = 50, sorted = sortIdx(idx), pages = Math.max(1, Math.ceil(sorted.length / PS)); if (page >= pages) page = 0;
  const C = DB.cols, rows = sorted.slice(page * PS, page * PS + PS);
  const th = (k, l, n) => `<th class="${n ? 'n' : ''}" data-s="${k}">${l}${sortKey === k ? (sortDir > 0 ? ' ▲' : ' ▼') : ''}</th>`;
  el.innerHTML = `<div class="tw"><table><thead><tr>${lastResult.scores ? th('similarity', 'Benzerlik', 1) : ''}${th('dt', 'Tarih')}${th('lg', 'Lig')}<th>Maç</th>${th('res', 'MS')}<th class="n">İY</th>
    ${th('oH', '1 Aç*', 1)}${th('cH', '1 Kap', 1)}${th('oD', 'X Aç*', 1)}${th('cD', 'X Kap', 1)}${th('oA', '2 Aç*', 1)}${th('cA', '2 Kap', 1)}${th('oO', '2.5Ü', 1)}<th>Güven</th></tr></thead><tbody>
    ${rows.map(i => { const r = res(i); return `<tr class="click" data-i="${i}">${lastResult.scores ? `<td class="n"><b>%${lastResult.scores.get(i).toFixed(2)}</b></td>` : ''}<td class="mono">${dateStr(C.dt[i])}</td><td>${esc(DB.leagues[C.lg[i]].name)}</td>
      <td>${esc(DB.teams[C.ht[i]])} – ${esc(DB.teams[C.at[i]])}</td><td>${r ? `<span class="res ${r}">${RK[r]}</span> <span class="mono">${C.fh[i]}-${C.fa[i]}</span>` : '–'}</td>
      <td class="n">${C.hh[i] >= 0 ? C.hh[i] + '-' + C.ha[i] : '–'}</td>
      <td class="n">${F2(C.oH[i])}</td><td class="n">${F2(C.cH[i])} ${mvHtml(i, 'H')}</td><td class="n">${F2(C.oD[i])}</td><td class="n">${F2(C.cD[i])} ${mvHtml(i, 'D')}</td>
      <td class="n">${F2(C.oA[i])}</td><td class="n">${F2(C.cA[i])} ${mvHtml(i, 'A')}</td><td class="n">${F2(isNaN(C.cO[i]) ? C.oO[i] : C.cO[i])}</td>
      <td><span class="tag ${REL[C.rel[i]][1]}">${C.rel[i] === 2 ? 'B365 ✓' : C.rel[i] === 1 ? 'beyan' : '?'}</span></td></tr>`; }).join('')}
    </tbody></table></div>
    <div class="pager"><span>${NF(sorted.length)} maç · sayfa ${page + 1}/${pages}</span><button class="btn sm" data-p="-1">‹</button><button class="btn sm" data-p="1">›</button></div>`;
  el.querySelectorAll('th[data-s]').forEach(t => t.onclick = () => { const k = t.dataset.s; if (sortKey === k) sortDir *= -1; else { sortKey = k; sortDir = ['dt','similarity'].includes(k) ? -1 : 1; } renderMatchTable(el, idx); });
  el.querySelectorAll('[data-p]').forEach(b => b.onclick = () => { page = Math.min(pages - 1, Math.max(0, page + +b.dataset.p)); renderMatchTable(el, idx); });
  el.querySelectorAll('tr[data-i]').forEach(tr => tr.onclick = () => matchModal(+tr.dataset.i));
}
function exportCSV(idx) {
  const C = DB.cols, head = ['tarih', 'sezon', 'ulke', 'lig', 'ev', 'deplasman', 'ms_ev', 'ms_dep', 'iy_ev', 'iy_dep', ...ODDS.map(k => 'b365_' + k), ...LINES.map(k => 'b365_' + k), 'kaynak', 'guvenilirlik'];
  const lines = [head.join(',')];
  for (const i of idx) { const L = DB.leagues[C.lg[i]]; lines.push([dateStr(C.dt[i]), DB.seasons[C.se[i]], L.country, L.name, DB.teams[C.ht[i]], DB.teams[C.at[i]], ...GOALS.map(k => C[k][i] >= 0 ? C[k][i] : ''), ...ODDS.map(k => isNaN(C[k][i]) ? '' : +C[k][i].toFixed(3)), ...LINES.map(k => isNaN(C[k][i]) ? '' : +C[k][i].toFixed(2)), DB.sources[C.src[i]]?.name || '', REL[C.rel[i]][0]].map(v => /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v).join(',')); }
  const b = new Blob(['﻿' + lines.join('\n')], { type: 'text/csv' }), a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'odds-intel-sonuclar.csv'; a.click();
}
function matchModal(i) {
  const C = DB.cols, r = res(i), L = DB.leagues[C.lg[i]], src = DB.sources[C.src[i]];
  const ob = (o, lbl, col) => { const a = C['o' + o][i], b = C['c' + o][i], mx = Math.max(a || 0, b || 0, 1);
    return `<div style="margin:8px 0"><div class="row" style="justify-content:space-between;font-size:12px"><span>${lbl}</span><span class="mono">${F2(a)} → ${F2(b)} ${mvHtml(i, o)}</span></div>
      <div class="hb" style="grid-template-columns:56px 1fr 44px;margin:3px 0"><span class="muted">${BOOK==='b365'&&C.src[i]===1?'Tek kayıt':BOOK==='b365r'||(BOOK==='b365'&&[2,3].includes(C.src[i]))?'İlk':'Erken'}</span><div class="tr"><i style="width:${100 * (a || 0) / mx}%;background:${col};opacity:.5"></i></div><span class="v">${F2(a)}</span></div>
      <div class="hb" style="grid-template-columns:56px 1fr 44px;margin:3px 0"><span class="muted">Kapanış</span><div class="tr"><i style="width:${100 * (b || 0) / mx}%;background:${col}"></i></div><span class="v">${F2(b)}</span></div></div>`; };
  $('#modalBody').innerHTML = `<h3>${esc(L.country)} ${esc(L.name)} · ${esc(DB.seasons[C.se[i]])}<button class="btn sm" id="mx" style="margin-left:auto">✕</button></h3>
    <div style="font-size:20px;font-weight:650">${esc(DB.teams[C.ht[i]])} <span class="mono" style="color:var(--acc)">${r ? C.fh[i] + ' - ' + C.fa[i] : 'vs'}</span> ${esc(DB.teams[C.at[i]])}</div>
    <div class="muted mono" style="margin:4px 0 12px">${dateStr(C.dt[i])} · İY ${C.hh[i] >= 0 ? C.hh[i] + '-' + C.ha[i] : '–'}</div>
    ${ob('H', 'MS 1', HEX.H)}${ob('D', 'MS X', HEX.D)}${ob('A', 'MS 2', HEX.A)}
    <div class="row" style="font-size:12px;margin-top:8px"><span>2.5 Üst: <b class="mono">${F2(C.oO[i])} → ${F2(C.cO[i])}</b></span><span>2.5 Alt: <b class="mono">${F2(C.oU[i])} → ${F2(C.cU[i])}</b></span>
      ${!isNaN(C.ahL[i]) || !isNaN(C.cahL[i]) ? `<span>Asya H. (ev): <b class="mono">${isNaN(C.ahL[i]) ? '–' : (C.ahL[i] > 0 ? '+' : '') + C.ahL[i]} @ ${F2(C.ahH[i])}/${F2(C.ahA[i])} → ${isNaN(C.cahL[i]) ? '–' : (C.cahL[i] > 0 ? '+' : '') + C.cahL[i]} @ ${F2(C.cahH[i])}/${F2(C.cahA[i])}</b></span>` : ''}
      ${['iH', 'iD', 'iA', 'kY', 'kN'].filter(k => !isNaN(C[k][i])).map(k => `<span>${FIELD[k]}: <b class="mono">${F2(C[k][i])}</b></span>`).join('')}</div>
    <div class="note info" style="margin-top:12px">Kaynak: <b>${esc(src?.name)}</b> ${src?.url ? `· <a href="${esc(src.url)}" target="_blank" rel="noopener">bağlantı</a>` : ''} · <span class="tag ${REL[C.rel[i]][1]}">${REL[C.rel[i]][0]}</span></div>
    <div class="row" style="margin-top:12px"><button class="btn pri" id="msim">Bu oranlara benzer maçları bul</button>${SIX.every(k => C[k][i] > 1) ? '<button class="btn" id="mrank">Önceki en benzer 50 maç</button>' : ''}</div>`;
  $('#modal').classList.add('on');
  $('#mx').onclick = () => $('#modal').classList.remove('on');
  $('#mrank')?.addEventListener('click', () => {
    const target = SIX.map(k => C[k][i]);
    Q.mode = 'tol'; Q.v = Object.fromEntries(SIX.map((k, j) => [k, target[j].toFixed(2)]));
    ls.set('Q', Q); $('#modal').classList.remove('on'); VIEW = 'search'; location.hash = 'search';
    lastResult = null; render(); nearestSearch(target, $('#sres'), C.dt[i]);
  });
  $('#msim').onclick = () => { Q.mode = 'tol'; Q.v = {}; for (const k of ['oH', 'oD', 'oA', 'cH', 'cD', 'cA']) if (!isNaN(C[k][i])) Q.v[k] = (+C[k][i].toFixed(2)).toString(); ls.set('Q', Q); $('#modal').classList.remove('on'); VIEW = 'search'; location.hash = 'search'; render(); runSearch(); renderResult($('#sres')); };
}
$('#modal').onclick = e => { if (e.target.id === 'modal') e.target.classList.remove('on'); };

/* ---------- ORAN HAREKETİ ---------- */
const BUCKETS = [[-Infinity, -15, '≤ -15%'], [-15, -7.5, '-15 / -7.5'], [-7.5, -2.5, '-7.5 / -2.5'], [-2.5, 2.5, '±2.5'], [2.5, 7.5, '+2.5 / +7.5'], [7.5, 15, '+7.5 / +15'], [15, Infinity, '≥ +15%']];
function vMove(root) {
  if (!DB.n) return emptyDB(root);
  const body = document.createElement('div');
  root.appendChild(filterBar(() => draw())); root.appendChild(body);
  const draw = () => {
    const C = DB.cols, base = baseIdx(), both = [];
    for (const i of base) if (C.oH[i] > 1 && C.cH[i] > 1 && C.oA[i] > 1 && C.cA[i] > 1 && res(i)) both.push(i);
    if (!both.length) { body.innerHTML = `<div class="empty">Seçili filtrede hem açılış* hem kapanış oranı olan maç yok. Kapanış oranları football-data.co.uk'ta yalnızca son sezonlarda bulunur — Veri Merkezi'ndeki kapsam tablosuna bakın.</div>`; return; }
    const tbl = o => BUCKETS.map(([lo, hi, l]) => { let n = 0, w = 0, imp = 0, roi = 0; for (const i of both) { const p = mvPct(i, o); if (!(p > lo && p <= hi) && !(lo === -Infinity && p <= hi)) continue; n++; const won = res(i) === o; if (won) w++; const im = implied(i, 'c'); if (im) imp += im[o]; roi += won ? C['c' + o][i] - 1 : -1; } return { l, n, w, imp: n ? imp / n : NaN, roi: n ? roi / n : NaN }; });
    const T = { H: tbl('H'), D: tbl('D'), A: tbl('A') };
    const hist = BUCKETS.map(([lo, hi]) => ['H', 'D', 'A'].map(o => both.filter(i => { const p = mvPct(i, o); return p > lo && p <= hi || (lo === -Infinity && p <= hi); }).length));
    const top = (o, dir) => both.slice().sort((a, b) => (mvPct(a, o) - mvPct(b, o)) * dir).slice(0, 8);
    let fav = { stay: [0, 0], flip: [0, 0] };
    for (const i of both) { const fo = C.oH[i] <= C.oA[i] ? 'H' : 'A', fc = C.cH[i] <= C.cA[i] ? 'H' : 'A', k = fo === fc ? 'stay' : 'flip'; fav[k][0]++; if (res(i) === fc) fav[k][1]++; }
    body.innerHTML = `
    <div class="grid g4">${kpi('Açılış*+kapanış olan maç', NF(both.length), 'seçili filtrede')}
      ${kpi('Ev oranı düştü', '%' + P(both.filter(i => mvPct(i, 'H') < -2.5).length, both.length), '2.5%+ düşüş')}
      ${kpi('Favori değişti', NF(fav.flip[0]), `kapanış favorisi kazandı: %${P(fav.flip[1], fav.flip[0])}`)}
      ${kpi('Favori korundu', NF(fav.stay[0]), `favori kazandı: %${P(fav.stay[1], fav.stay[0])}`)}</div>
    <div class="note info" style="margin-top:14px">Oran <b style="color:var(--down)">düşüşü ▼</b> piyasanın o sonuca yüklendiğini, <b style="color:var(--up)">yükselişi ▲</b> uzaklaştığını gösterir. Değişim = (kapanış − açılış*) / açılış*.</div>
    <div class="grid g2" style="margin-top:14px">
      <div class="card"><h3>Oran değişimi dağılımı (maç sayısı)</h3>${barChart({ labels: BUCKETS.map(b => b[2]), series: [{ name: '1', color: HEX.H, values: hist.map(h => h[0]) }, { name: 'X', color: HEX.D, values: hist.map(h => h[1]) }, { name: '2', color: HEX.A, values: hist.map(h => h[2]) }] })}</div>
      <div class="card"><h3>Oran değişimine göre kazanma yüzdesi</h3>${barChart({ labels: BUCKETS.map(b => b[2]), fmt: v => v.toFixed(0) + '%', series: ['H', 'D', 'A'].map(o => ({ name: RK[o] + ' kazandı', color: HEX[o], values: T[o].map(r => r.n >= 20 ? 100 * r.w / r.n : 0) })) })}<div class="muted" style="font-size:11px">20 maçtan az olan dilimler 0 gösterilir.</div></div>
    </div>
    ${['H', 'D', 'A'].map(o => `<div class="card" style="margin-top:14px"><h3>${RK[o]} oranı hareketi ve sonuç ilişkisi</h3><div class="tw"><table><thead><tr><th>Değişim</th><th class="n">Maç</th><th class="n">${RK[o]} gerçekleşti</th><th class="n">%95 GA</th><th class="n">İma (kapanış)</th><th class="n">Fark</th><th class="n">Kapanış getirisi</th></tr></thead><tbody>
      ${T[o].map(r => `<tr><td class="mono">${r.l}</td><td class="n">${NF(r.n)}</td><td class="n"><b>%${P(r.w, r.n)}</b></td><td class="n muted">${ciTxt(r.w, r.n).replace('%95 GA: ', '')}</td><td class="n">${isFinite(r.imp) ? '%' + (100 * r.imp).toFixed(1) : '–'}</td>
        <td class="n ${r.n && isFinite(r.imp) ? (r.w / r.n - r.imp >= 0 ? 'mv dn' : 'mv up') : ''}">${r.n && isFinite(r.imp) ? ((r.w / r.n - r.imp) * 100).toFixed(1) + ' puan' : '–'}</td><td class="n">${isFinite(r.roi) ? (100 * r.roi).toFixed(1) + '%' : '–'}</td></tr>`).join('')}</tbody></table></div></div>`).join('')}
    <div class="grid g2" style="margin-top:14px">
      <div class="card"><h3>Ev oranı en çok düşen maçlar</h3><div id="tdn"></div></div>
      <div class="card"><h3>Ev oranı en çok yükselen maçlar</h3><div id="tup"></div></div></div>
    <div class="note" style="margin-top:14px">Geçmiş oran hareketleri ile sonuç arasındaki ilişki istatistiksel bir gözlemdir; gelecekteki maçlar için garanti veya tahmin değildir.</div>`;
    const mini = (el, list) => { el.innerHTML = `<div class="tw" style="max-height:360px"><table><tbody>${list.map(i => { const r = res(i); return `<tr class="click" data-i="${i}"><td class="mono">${dateStr(C.dt[i])}</td><td>${esc(DB.teams[C.ht[i]])} – ${esc(DB.teams[C.at[i]])}</td><td class="n">${F2(C.oH[i])}→${F2(C.cH[i])} ${mvHtml(i, 'H')}</td><td>${r ? `<span class="res ${r}">${RK[r]}</span>` : ''}</td></tr>`; }).join('')}</tbody></table></div>`; el.querySelectorAll('tr[data-i]').forEach(t => t.onclick = () => matchModal(+t.dataset.i)); };
    mini(body.querySelector('#tdn'), top('H', 1)); mini(body.querySelector('#tup'), top('H', -1));
  };
  draw();
}

/* ---------- ANALİZ MERKEZİ ---------- */
const BANDS = [1.01, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 3, 3.5, 4, 5, 7, 10, 1000];
const AS = Object.assign({ out: 'H', basis: 'c' }, ls.get('AS', {}));
function vStats(root) {
  if (!DB.n) return emptyDB(root);
  const body = document.createElement('div');
  root.appendChild(filterBar(() => draw())); root.appendChild(body);
  const draw = () => {
    const C = DB.cols, base = baseIdx();
    // lig tablosu
    const byLg = new Map(), byYear = new Map(), byCal = new Map();
    for (const i of base) {
      const r = res(i); if (!r) continue;
      const g = C.fh[i] + C.fa[i], pfx = C.cH[i] > 1 ? 'c' : 'o', oh = C[pfx + 'H'][i], oa = C[pfx + 'A'][i], im = implied(i, pfx);
      const fav = oh > 1 && oa > 1 ? (oh <= oa ? 'H' : 'A') : null;
      for (const [map, key] of [[byLg, C.lg[i]], [byYear, seasonYear(DB.seasons[C.se[i]])], [byCal, Math.floor(C.dt[i] / 10000)]]) {
        let b = map.get(key); if (!b) map.set(key, b = { n: 0, H: 0, D: 0, A: 0, g: 0, o25: 0, btts: 0, fav: 0, favN: 0, m: 0, mN: 0 });
        b.n++; b[r]++; b.g += g; if (g > 2.5) b.o25++; if (C.fh[i] > 0 && C.fa[i] > 0) b.btts++; if (fav) { b.favN++; if (fav === r) b.fav++; } if (im) { b.m += im.m; b.mN++; }
      }
    }
    // oran bandı kalibrasyonu
    const o = AS.out, oa = C[AS.basis + o];
    const bands = []; for (let b = 0; b < BANDS.length - 1; b++) bands.push({ lo: BANDS[b], hi: BANDS[b + 1], n: 0, w: 0, imp: 0, roi: 0 });
    for (const i of base) { const od = oa[i], r = res(i); if (!(od > 1) || !r) continue; const b = bands.find(x => od >= x.lo && od < x.hi); if (!b) continue; const im = implied(i, AS.basis); b.n++; if (r === o) b.w++; b.imp += im ? im[o] : 1 / od; b.roi += r === o ? od - 1 : -1; }
    const yrs = [...byYear.keys()].filter(Boolean).sort((a, b) => a - b), cal = [...byCal.keys()].sort((a, b) => a - b);
    const lgRows = [...byLg.entries()].sort((a, b) => b[1].n - a[1].n);
    body.innerHTML = `
    <div class="card"><h3>Oran bandına göre başarı (kalibrasyon)
        <span class="tag" style="padding:0;border:0;margin-left:auto"><select class="sel" id="aso" style="width:auto;padding:5px"><option value="H">MS 1</option><option value="D">MS X</option><option value="A">MS 2</option></select>
        <select class="sel" id="asb" style="width:auto;padding:5px"><option value="c">Kapanış</option><option value="o">Açılış*</option></select></span></h3>
      <div class="grid g2"><div>${barChart({ labels: bands.filter(b => b.n).map(b => b.lo.toFixed(2)), fmt: v => v.toFixed(0) + '%', series: [{ name: 'Gerçekleşen', color: HEX[o], values: bands.filter(b => b.n).map(b => 100 * b.w / b.n) }, { name: 'İma edilen', color: '#4a5568', values: bands.filter(b => b.n).map(b => 100 * b.imp / b.n) }] })}</div>
      <div class="tw" style="max-height:300px"><table><thead><tr><th>Oran bandı</th><th class="n">Maç</th><th class="n">Gerçekleşen</th><th class="n">%95 GA</th><th class="n">İma</th><th class="n">Getiri</th></tr></thead><tbody>
        ${bands.filter(b => b.n).map(b => `<tr><td class="mono">${b.lo.toFixed(2)} – ${b.hi >= 1000 ? '∞' : b.hi.toFixed(2)}</td><td class="n">${NF(b.n)}</td><td class="n"><b>%${P(b.w, b.n)}</b></td><td class="n muted">${ciTxt(b.w, b.n).replace('%95 GA: ', '')}</td><td class="n">%${(100 * b.imp / b.n).toFixed(1)}</td><td class="n ${b.roi >= 0 ? 'mv dn' : 'mv up'}">${(100 * b.roi / b.n).toFixed(1)}%</td></tr>`).join('')}</tbody></table></div></div></div>
    <div class="grid g2" style="margin-top:14px">
      <div class="card"><h3>Sezonlara göre: ev / beraberlik / deplasman (%)</h3>${lineChart({ labels: yrs.map(y => "'" + String(y).slice(2)), ymin: 0, ymax: 60, series: ['H', 'D', 'A'].map(k => ({ name: RK[k], color: HEX[k], values: yrs.map(y => 100 * byYear.get(y)[k] / byYear.get(y).n) })) })}</div>
      <div class="card"><h3>Sezonlara göre: gol, 2.5 Üst, KG, favori</h3>${lineChart({ labels: yrs.map(y => "'" + String(y).slice(2)), ymin: 0, ymax: 80, series: [
        { name: '2.5 Üst %', color: HEX.acc, values: yrs.map(y => 100 * byYear.get(y).o25 / byYear.get(y).n) },
        { name: 'KG Var %', color: HEX.gold, values: yrs.map(y => 100 * byYear.get(y).btts / byYear.get(y).n) },
        { name: 'Favori kazandı %', color: '#3a6dff', values: yrs.map(y => { const b = byYear.get(y); return b.favN ? 100 * b.fav / b.favN : NaN; }) },
        { name: 'Ort. gol ×20', color: '#ef5a5a', values: yrs.map(y => 20 * byYear.get(y).g / byYear.get(y).n) }] })}</div>
    </div>
    <div class="card" style="margin-top:14px"><h3>Takvim yılına göre sonuç dağılımı</h3>${barChart({ labels: cal.map(String), stacked: true, fmt: v => v >= 1000 ? (v / 1000).toFixed(0) + 'b' : v.toFixed(0), series: ['H', 'D', 'A'].map(k => ({ name: RK[k], color: HEX[k], values: cal.map(y => byCal.get(y)[k]) })) })}</div>
    <div class="card" style="margin-top:14px"><h3>Liglere göre performans</h3><div class="tw"><table><thead><tr><th>Lig</th><th class="n">Maç</th><th class="n">Ev %</th><th class="n">X %</th><th class="n">Dep %</th><th class="n">Ort. gol</th><th class="n">2.5Ü %</th><th class="n">KG %</th><th class="n">Favori %</th><th class="n">Ort. marj</th></tr></thead><tbody>
      ${lgRows.map(([l, b]) => `<tr><td>${esc(DB.leagues[l].country)} <b>${esc(DB.leagues[l].name)}</b></td><td class="n">${NF(b.n)}</td><td class="n">${P(b.H, b.n)}</td><td class="n">${P(b.D, b.n)}</td><td class="n">${P(b.A, b.n)}</td><td class="n">${(b.g / b.n).toFixed(2)}</td><td class="n">${P(b.o25, b.n)}</td><td class="n">${P(b.btts, b.n)}</td><td class="n">${P(b.fav, b.favN)}</td><td class="n">${b.mN ? (100 * b.m / b.mN).toFixed(1) + '%' : '–'}</td></tr>`).join('')}</tbody></table></div></div>
    ${G.team ? teamBlock(base) : `<div class="note info" style="margin-top:14px">Takım bazlı ev/deplasman analizi için yukarıdaki filtrede <b>Takım</b> alanına bir isim yazın.</div>`}
    <div class="note" style="margin-top:14px">Tüm yüzdeler geçmiş maçların sayımıdır ve örneklem büyüklüğüyle birlikte okunmalıdır. Geçmiş performans gelecekteki sonucu garanti etmez.</div>`;
    const so = body.querySelector('#aso'), sb = body.querySelector('#asb'); so.value = AS.out; sb.value = AS.basis;
    so.onchange = () => { AS.out = so.value; ls.set('AS', AS); draw(); }; sb.onchange = () => { AS.basis = sb.value; ls.set('AS', AS); draw(); };
  };
  draw();
}
function teamBlock(base) {
  const C = DB.cols, q = fold(G.team), side = { home: { n: 0, W: 0, D: 0, L: 0, gf: 0, ga: 0 }, away: { n: 0, W: 0, D: 0, L: 0, gf: 0, ga: 0 }, fav: { n: 0, W: 0 }, dog: { n: 0, W: 0 } };
  const names = new Set();
  for (const i of base) {
    const r = res(i); if (!r) continue; const hn = DB.teams[C.ht[i]], an = DB.teams[C.at[i]], isH = fold(hn).includes(q);
    const b = side[isH ? 'home' : 'away']; names.add(isH ? hn : an);
    b.n++; const gf = isH ? C.fh[i] : C.fa[i], ga = isH ? C.fa[i] : C.fh[i]; b.gf += gf; b.ga += ga; b[gf > ga ? 'W' : gf < ga ? 'L' : 'D']++;
    const pfx = C.cH[i] > 1 ? 'c' : 'o', my = C[pfx + (isH ? 'H' : 'A')][i], op = C[pfx + (isH ? 'A' : 'H')][i];
    if (my > 1 && op > 1) { const f = side[my < op ? 'fav' : 'dog']; f.n++; if (gf > ga) f.W++; }
  }
  const t = (l, b) => `<tr><td>${l}</td><td class="n">${b.n}</td><td class="n">${b.W} (%${P(b.W, b.n)})</td><td class="n">${b.D} (%${P(b.D, b.n)})</td><td class="n">${b.L} (%${P(b.L, b.n)})</td><td class="n">${b.n ? (b.gf / b.n).toFixed(2) : '–'}</td><td class="n">${b.n ? (b.ga / b.n).toFixed(2) : '–'}</td></tr>`;
  return `<div class="card" style="margin-top:14px"><h3>Takım: ${esc([...names].slice(0, 3).join(', ') || G.team)}</h3><div class="tw"><table><thead><tr><th></th><th class="n">Maç</th><th class="n">G</th><th class="n">B</th><th class="n">M</th><th class="n">Attığı/maç</th><th class="n">Yediği/maç</th></tr></thead><tbody>${t('Evinde', side.home)}${t('Deplasmanda', side.away)}</tbody></table></div>
    <div class="row" style="margin-top:10px;font-size:12.5px"><span>Favori olduğu maçlar: <b>${side.fav.n}</b>, kazandı <b>%${P(side.fav.W, side.fav.n)}</b></span><span>Favori olmadığı maçlar: <b>${side.dog.n}</b>, kazandı <b>%${P(side.dog.W, side.dog.n)}</b></span></div></div>`;
}

/* ---------- VERİ MERKEZİ ---------- */
const ALIASES = {
  d: ['date', 'tarih', 'matchdate', 'maçtarihi', 'mactarihi'], t: ['time', 'saat'], s: ['season', 'sezon'],
  lg: ['div', 'league', 'lig', 'ligkodu', 'competition'], country: ['country', 'ulke', 'ülke'],
  h: ['hometeam', 'home', 'evsahibi', 'ev', 'homename'], a: ['awayteam', 'away', 'deplasman', 'dep', 'awayname', 'misafir'],
  fh: ['fthg', 'hg', 'msev', 'evgol', 'homegoals'], fa: ['ftag', 'ag', 'msdep', 'depgol', 'awaygoals'], hh: ['hthg', 'iyev'], ha: ['htag', 'iydep'],
  ftscore: ['msskor', 'skor', 'ftscore', 'score', 'sonuc', 'mssonuc', 'ft'], htscore: ['iyskor', 'htscore', 'ht', 'ilkyari'],
  oH: ['b365h', 'acms1', 'ms1acilis', 'acilis1', 'ms1ac', 'open1', 'openinghome'], oD: ['b365d', 'acmsx', 'msxacilis', 'acilisx', 'msxac', 'openx', 'openingdraw'], oA: ['b365a', 'acms2', 'ms2acilis', 'acilis2', 'ms2ac', 'open2', 'openingaway'],
  cH: ['b365ch', 'kpms1', 'kapms1', 'ms1kapanis', 'kapanis1', 'ms1', 'close1', 'closinghome'], cD: ['b365cd', 'kpmsx', 'kapmsx', 'msxkapanis', 'kapanisx', 'msx', 'closex', 'closingdraw'], cA: ['b365ca', 'kpms2', 'kapms2', 'ms2kapanis', 'kapanis2', 'ms2', 'close2', 'closingaway'],
  oO: ['b365>2.5', 'ust25acilis', 'acust25', 'over25'], oU: ['b365<2.5', 'alt25acilis', 'acalt25', 'under25'],
  cO: ['b365c>2.5', 'ust25', '2.5ust', 'kpust25', 'closeover25'], cU: ['b365c<2.5', 'alt25', '2.5alt', 'kpalt25', 'closeunder25'],
  iH: ['iy1', 'ht1', 'iyms1'], iD: ['iyx', 'htx', 'iymsx'], iA: ['iy2', 'ht2', 'iyms2'],
  kY: ['kgvar', 'bttsyes', 'kg_var', 'gg'], kN: ['kgyok', 'bttsno', 'ng'],
  ahL: ['b365ah', 'ahh', 'ahcizgi'], ahH: ['b365ahh', 'ahev'], ahA: ['b365aha', 'ahdep'], cahL: ['b365cah', 'ahch'], cahH: ['b365cahh'], cahA: ['b365caha'],
  i05O: ['iy05ust', 'iy0.5ust', 'ht05over'], i05U: ['iy05alt', 'iy0.5alt', 'ht05under'], i15O: ['iy15ust', 'iy1.5ust', 'ht15over'], i15U: ['iy15alt', 'iy1.5alt', 'ht15under'],
};
const TARGETS = ['d', 's', 'lg', 'country', 'h', 'a', 'fh', 'fa', 'hh', 'ha', 'ftscore', 'htscore', ...ODDS, ...LINES];
const TLABEL = { d: 'Tarih *', s: 'Sezon', lg: 'Lig', country: 'Ülke', h: 'Ev sahibi *', a: 'Deplasman *', fh: 'MS ev gol', fa: 'MS dep gol', hh: 'İY ev gol', ha: 'İY dep gol', ftscore: 'MS skor (2-1)', htscore: 'İY skor (1-0)', ...FIELD };
let IMP = null;
function vData(root) {
  const m = S.manifest;
  root.innerHTML = `
  <button class="btn sm" id="gopanel" style="margin-bottom:12px">Panel / genel özet ›</button>
  <div class="grid g4">${kpi('Veritabanı', NF(DB.n) + ' maç', `${NF(countRel(2))} doğrulanmış Bet365`)}
    ${kpi('Son otomatik güncelleme', m ? m.generated_at.replace('T', ' ').slice(0, 16) : '—', m ? 'GitHub Actions · günlük' : 'Henüz çalışmadı')}
    ${kpi('Son çalıştırma', m?.last_run ? '+' + NF(m.last_run.added) : '—', m?.last_run ? `${m.last_run.files} dosya · ${NF(m.last_run.dup)} mükerrer · ${NF(m.last_run.skipped_no_b365)} B365'siz satır atlandı` : '')}
    ${kpi('İçe aktarımlar', S.imports.length, 'tarayıcıda (IndexedDB) kalıcı')}</div>
  <div class="card" style="margin-top:14px"><h3>Lig bazında veri kapsamı <span class="tag real">gerçek veri</span></h3><div class="tw">${DB.n ? leagueCovTable() : '<div class="empty">Henüz veri yok</div>'}</div>
    <div class="muted" style="font-size:11.5px;margin-top:8px">Yüzdeler, ligdeki maçlardan ilgili alanı dolu olanların oranıdır. Eksik alanlar boş bırakılır; tahmin ile doldurulmaz. Parantez içi sezon: kapanış oranlarının %50'den fazla maçta bulunduğu ilk sezon.</div></div>
  ${m ? `<div class="card" style="margin-top:14px"><h3>Sezon × alan kapsam matrisi</h3><div class="row" style="margin-bottom:10px"><select class="sel" id="covlg" style="max-width:320px">${Object.entries(m.leagues).sort((a, b) => b[1].matches - a[1].matches).map(([c, l]) => `<option value="${c}">${esc(l.country)} ${esc(l.name)}</option>`).join('')}</select></div><div id="covm"></div></div>` : ''}
  <div class="card" style="margin-top:14px"><h3>Veri içe aktar · CSV / Excel / JSON</h3>
    <div class="drop" id="drop">Dosyayı buraya bırakın veya <b>seçmek için dokunun</b><br><span class="muted" style="font-size:12px">football-data.co.uk CSV'leri, Kaggle aynaları veya kendi tablolarınız. Sütunlar otomatik eşlenir, sonra kontrol edebilirsiniz.</span></div>
    <input type="file" id="file" accept=".csv,.txt,.json,.xlsx,.xls" multiple hidden>
    <div id="impui"></div></div>
  <div class="card" style="margin-top:14px"><h3>İçe aktarma geçmişi</h3>${S.imports.length ? `<div class="tw"><table><thead><tr><th>Tarih</th><th>Kaynak</th><th class="n">Kayıt</th><th>Güvenilirlik</th><th></th></tr></thead><tbody>${S.imports.map(im => `<tr><td class="mono">${esc(im.date.slice(0, 16).replace('T', ' '))}</td><td>${esc(im.name)}</td><td class="n">${NF(im.records.length)}</td><td><span class="tag ${REL[im.rel][1]}">${REL[im.rel][0]}</span></td><td><button class="btn sm" data-del="${im.id}">Kaldır</button></td></tr>`).join('')}</tbody></table></div>` : '<span class="muted">Henüz içe aktarım yok.</span>'}</div>
  <div class="card" style="margin-top:14px"><h3>Otomatik güncelleme sistemi</h3><div style="font-size:13px;color:var(--tx2)">
    <p><b>.github/workflows/update-data.yml</b> her gün çalışır ve <b>scripts/build_data.py</b> ile football-data.co.uk'tan son iki sezonu indirir. Elle çalıştırıp <i>full</i> seçeneğiyle 2000/01'den itibaren tüm arşivi yeniden tarayabilirsiniz (GitHub → Actions → "Bet365 veri güncelle" → Run workflow).</p>
    <p>Kurallar: yalnızca <span class="mono">B365*</span> sütunları Bet365 olarak kaydedilir · Bet365 oranı olmayan satırlar atlanır · mevcut kayıt silinmez, sadece boş alanlar doldurulur · mükerrerler (lig + tarih + ev + deplasman) birleştirilir · her dosyanın indirme kaydı <a href="data/fetch_log.json" target="_blank">data/fetch_log.json</a> dosyasında tutulur.</p></div>
    <div class="row"><button class="btn sm" id="dlall">Tüm veritabanını CSV indir</button></div></div>`;
  root.querySelector('#gopanel').onclick = () => { VIEW = 'dash'; location.hash = 'dash'; render(); };
  const drop = root.querySelector('#drop'), file = root.querySelector('#file');
  drop.onclick = () => file.click();
  drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); }; drop.ondragleave = () => drop.classList.remove('over');
  drop.ondrop = e => { e.preventDefault(); drop.classList.remove('over'); readFiles(e.dataTransfer.files); };
  file.onchange = () => readFiles(file.files);
  root.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { if (!confirm('Bu içe aktarımı kaldırmak istiyor musunuz? (football-data kayıtları etkilenmez)')) return; await IDB.del(b.dataset.del); location.reload(); });
  root.querySelector('#dlall').onclick = () => exportCSV(Array.from({ length: DB.n }, (_, i) => i));
  const covlg = root.querySelector('#covlg');
  if (covlg) { const dr = () => { const L = m.leagues[covlg.value]; root.querySelector('#covm').innerHTML = `<div class="tw" style="max-height:420px"><table><thead><tr><th>Sezon</th><th class="n">Maç</th><th class="n">Açılış* 1X2</th><th class="n">Kapanış 1X2</th><th class="n">İY skor</th><th class="n">2.5 Ü/A açılış*</th><th class="n">2.5 Ü/A kapanış</th><th class="n">AH açılış*</th><th class="n">AH kapanış</th></tr></thead><tbody>${Object.entries(L.seasons).reverse().map(([s, v]) => `<tr><td class="mono">${esc(s)}</td><td class="n">${v.n}</td>${['pre1x2', 'close1x2', 'ht', 'ou', 'closeOU', 'ah', 'closeAH'].map(k => `<td class="n" style="background:rgba(53,211,192,${((v[k] || 0) / 100 * 0.35).toFixed(2)})">${v[k] ?? '–'}%</td>`).join('')}</tr>`).join('')}</tbody></table></div>`; }; covlg.onchange = dr; dr(); }
  if (IMP) renderImport();
}
async function readFiles(files) {
  const all = [];
  for (const f of files) {
    try {
      let rows;
      if (/\.json$/i.test(f.name)) { const j = JSON.parse(await f.text()); rows = Array.isArray(j) ? j : j.rows && j.cols ? j.rows.map(r => Object.fromEntries(j.cols.map((c, i) => [c, r[i]]))) : j.matches || j.data || []; }
      else if (/\.xlsx?$/i.test(f.name)) { await loadXLSX(); const wb = XLSX.read(await f.arrayBuffer(), { cellDates: false }); rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' }); }
      else rows = parseCSV(await decodeText(await f.arrayBuffer()));
      all.push({ name: f.name, rows, guessLg: /^([A-Z]{1,3}\d?)\.csv$/i.exec(f.name)?.[1]?.toUpperCase() || '' });
    } catch (e) { alert(f.name + ' okunamadı: ' + e.message); }
  }
  if (!all.length) return;
  const rows = all.flatMap(x => x.rows.map(r => ({ ...r, __lg: x.guessLg })));
  const cols = [...new Set(rows.slice(0, 200).flatMap(r => Object.keys(r)))].filter(c => c !== '__lg');
  const map = {}; const fc = cols.map(c => [c, fold(c)]);
  for (const t of TARGETS) { const al = ALIASES[t] || [t]; const hit = fc.find(([, f]) => al.map(fold).includes(f)); if (hit) map[t] = hit[0]; }
  const isFD = cols.includes('B365H') || cols.includes('B365CH');
  IMP = { files: all.map(x => x.name), rows, cols, map, isFD, rel: isFD ? 1 : 0, name: all.map(x => x.name).join(', '), url: '', league: all[0].guessLg || '' };
  renderImport();
}
function decodeText(buf) { try { return new TextDecoder('utf-8', { fatal: true }).decode(buf).replace(/^﻿/, ''); } catch { return new TextDecoder('windows-1252').decode(buf); } }
function parseCSV(txt) {
  const first = txt.split(/\r?\n/, 1)[0], dl = [',', ';', '\t'].sort((a, b) => first.split(b).length - first.split(a).length)[0];
  const out = [], row = []; let f = '', q = false, rows = [];
  for (let i = 0; i < txt.length; i++) {
    const ch = txt[i];
    if (q) { if (ch === '"') { if (txt[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += ch; }
    else if (ch === '"') q = true; else if (ch === dl) { row.push(f); f = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && txt[i + 1] === '\n') i++; row.push(f); rows.push(row.splice(0)); f = ''; }
    else f += ch;
  }
  if (f || row.length) { row.push(f); rows.push(row.splice(0)); }
  const head = rows.shift()?.map(h => h.trim()) || [];
  for (const r of rows) { if (!r.some(c => c.trim())) continue; const o = {}; head.forEach((h, i) => { if (h) o[h] = r[i] ?? ''; }); out.push(o); }
  return out;
}
function loadXLSX() { return window.XLSX ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js'; s.onload = ok; s.onerror = () => no(new Error('Excel kütüphanesi yüklenemedi')); document.head.appendChild(s); }); }
function convertRows() {
  const { rows, map } = IMP, out = [], miss = { d: 0, h: 0, a: 0, ft: 0, odds: 0 };
  const sc = v => { const m = /(\d+)\s*[-:]\s*(\d+)/.exec(String(v || '')); return m ? [+m[1], +m[2]] : null; };
  for (const r of rows) {
    const g = t => map[t] ? r[map[t]] : undefined, rec = {};
    rec.d = parseDateAny(g('d')); rec.h = String(g('h') ?? '').trim(); rec.a = String(g('a') ?? '').trim();
    rec.s = String(g('s') ?? '').trim() || null; rec.lg = String(g('lg') ?? '').trim() || r.__lg || IMP.league || 'USER';
    const ip = v => { const x = parseInt(v); return isFinite(x) ? x : null; };
    rec.fh = ip(g('fh')); rec.fa = ip(g('fa')); rec.hh = ip(g('hh')); rec.ha = ip(g('ha'));
    if (rec.fh == null && map.ftscore) { const s = sc(g('ftscore')); if (s) [rec.fh, rec.fa] = s; }
    if (rec.hh == null && map.htscore) { const s = sc(g('htscore')); if (s) [rec.hh, rec.ha] = s; }
    let anyOdd = false; for (const k of ODDS) { const v = pf(g(k)); rec[k] = v > 1 ? v : null; if (v > 1) anyOdd = true; }
    for (const k of LINES) { const v = pf(g(k)); rec[k] = isFinite(v) ? v : null; }
    if (!rec.d) miss.d++; if (!rec.h) miss.h++; if (!rec.a) miss.a++; if (rec.fh == null) miss.ft++; if (!anyOdd) miss.odds++;
    if (rec.d && rec.h && rec.a) out.push(rec);
  }
  return { out, miss };
}
function renderImport() {
  const el = $('#impui'); if (!el || !IMP) return;
  const { out, miss } = convertRows();
  const seen = new Set(); let dupIn = 0; for (const r of out) { const k = r.lg + r.d + normTeam(r.h) + normTeam(r.a); if (seen.has(k)) dupIn++; seen.add(k); }
  let dupDb = 0; for (const r of out) { const li = DB.lgIdx.get(r.lg); if (li != null && DB.keys.has(li + '|' + dateInt(r.d) + '|' + normTeam(r.h) + '|' + normTeam(r.a))) dupDb++; }
  el.innerHTML = `<div class="sec-title">${esc(IMP.files.join(', '))} · ${NF(IMP.rows.length)} satır</div>
    <div class="grid g2"><div class="grp"><div class="gh">Sütun eşleme (otomatik — kontrol edin)</div><div class="fgrid">${TARGETS.map(t => `<div class="fld"><label>${TLABEL[t]}</label><select class="sel" data-t="${t}" style="font-size:12px;padding:6px"><option value="">—</option>${IMP.cols.map(c => `<option ${IMP.map[t] === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>`).join('')}</div></div>
    <div><div class="grp"><div class="gh">Kaynak ve güvenilirlik</div>
      <div class="fld"><label>Kaynak adı</label><input id="iname" value="${esc(IMP.name)}"></div>
      <div class="fld" style="margin-top:8px"><label>Kaynak bağlantısı</label><input id="iurl" placeholder="https://…" value="${esc(IMP.url)}"></div>
      <div class="fld" style="margin-top:8px"><label>Lig kodu (dosyada lig yoksa)</label><input id="ilg" value="${esc(IMP.league)}" placeholder="ör. T1"></div>
      <div class="fld" style="margin-top:8px"><label>Oranların bahisçisi</label><select class="sel" id="irel"><option value="1">Bet365 — kaynağını ben doğruladım</option><option value="0">Belirsiz / başka bahisçi (Bet365 olarak sayılmaz)</option></select></div>
      ${IMP.isFD ? '<div class="note info" style="margin-top:8px">Dosyada B365 sütunları bulundu (football-data biçimi).</div>' : '<div class="note" style="margin-top:8px">Dosyada B365 sütun adı yok. Bet365 olduğunu doğrulayamıyorsanız "Belirsiz" seçin.</div>'}</div>
      <div class="grp" style="margin-top:12px"><div class="gh">Kontrol raporu</div><div style="font-size:12.5px;line-height:1.9">
        Geçerli kayıt: <b>${NF(out.length)}</b> / ${NF(IMP.rows.length)}<br>Tarihi okunamayan: <b>${miss.d}</b> · takım eksik: <b>${miss.h + miss.a}</b><br>
        Skoru eksik: <b>${miss.ft}</b> · hiç oranı olmayan: <b>${miss.odds}</b><br>Dosya içi mükerrer: <b>${dupIn}</b> · veritabanında zaten var: <b>${dupDb}</b> (birleştirilir, silinmez)</div></div>
      <div class="row" style="margin-top:12px"><button class="btn pri" id="idoit">İçe aktar</button><button class="btn" id="icancel">Vazgeç</button></div></div></div>
    <div class="tw" style="margin-top:12px;max-height:260px"><table><thead><tr><th>Tarih</th><th>Lig</th><th>Maç</th><th>MS</th><th>İY</th>${ODDS.filter(k => IMP.map[k]).map(k => `<th class="n">${FIELD[k]}</th>`).join('')}</tr></thead><tbody>${out.slice(0, 15).map(r => `<tr><td class="mono">${r.d}</td><td>${esc(r.lg)}</td><td>${esc(r.h)} – ${esc(r.a)}</td><td class="mono">${r.fh ?? '–'}-${r.fa ?? '–'}</td><td class="mono">${r.hh ?? '–'}-${r.ha ?? '–'}</td>${ODDS.filter(k => IMP.map[k]).map(k => `<td class="n">${F2(r[k])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  el.querySelector('#irel').value = IMP.rel;
  el.querySelectorAll('select[data-t]').forEach(s => s.onchange = () => { IMP.map[s.dataset.t] = s.value; renderImport(); });
  el.querySelector('#iname').onchange = e => IMP.name = e.target.value; el.querySelector('#iurl').onchange = e => IMP.url = e.target.value;
  el.querySelector('#ilg').onchange = e => { IMP.league = e.target.value.trim().toUpperCase(); renderImport(); };
  el.querySelector('#irel').onchange = e => IMP.rel = +e.target.value;
  el.querySelector('#icancel').onclick = () => { IMP = null; el.innerHTML = ''; };
  el.querySelector('#idoit').onclick = async () => {
    const im = { id: 'imp_' + Date.now(), name: IMP.name || 'İçe aktarım', url: IMP.url, rel: IMP.rel, league: IMP.league, date: new Date().toISOString(), records: out };
    const st = { add: 0, dup: 0, filled: 0, bad: 0 }; applyImport(im, st);
    const ok = await IDB.put(im); S.imports.push(im); DB.ver++; IMP = null;
    alert(`İçe aktarıldı: ${st.add} yeni maç, ${st.dup} mükerrer birleştirildi (${st.filled} boş alan dolduruldu), ${st.bad} geçersiz.${ok ? '' : '\nUyarı: tarayıcı depolaması kullanılamadı; aktarım sayfa yenilenince kaybolur.'}`);
    render();
  };
}

/* ---------- KAYNAK ARAŞTIRMASI ---------- */
function vSrc(root) {
  root.setAttribute('data-keep', '1'); setTimeout(() => root.removeAttribute('data-keep'), 0);
  const R = [
    ['football-data.co.uk — ana ligler', 'CSV (doğrudan indirme)', 'Ücretsiz', 'Yok', 'B365 1X2 erken oran, B365 2.5 Ü/A erken oran, B365 kapanış 1X2 ve 2.5 Ü/A (son sezonlar), MS ve İY skorları', '22 lig (Süper Lig dahil), 2000/01 → bugün', 'real', 'KULLANILIYOR'],
    ['football-data.co.uk — ek ligler (new/*.csv)', 'CSV', 'Ücretsiz', 'Yok', 'Dosyada bulunan B365 sütunları (çoğunlukla kapanış); İY skoru yok', '16 lig (Brezilya, Arjantin, ABD, Japonya, İskandinavya…)', 'real', 'KULLANILIYOR (B365 sütunu olmayan satırlar atlanır)'],
    ['Kaggle veri setleri', 'CSV indirme', 'Ücretsiz (hesap gerekir)', 'Kaggle hesabı', 'Çoğu football-data.co.uk arşivinin kopyası', 'Değişken', 'user', 'İçe aktarma ile desteklenir — mükerrer kontrolü yapılır'],
    ['GitHub açık veri setleri / soccerdata kütüphanesi', 'CSV / Python', 'Ücretsiz', 'Yok', 'Oran verisi olanlar football-data.co.uk\'u kaynak alıyor', 'Aynı', 'user', 'Ayrı kaynak değil; içe aktarılabilir'],
    ['OddsPortal / BetExplorer', 'Web sayfası', 'Ücretsiz görüntüleme', 'Yok', 'Maç başına açılış ve kapanış oranı, oran geçmişi', 'Geniş', 'unk', 'KULLANILMADI — toplu indirme sunmuyor; otomatik kazıma kullanım koşulları açısından uygun değil'],
    ['Bet365 (resmi)', '—', '—', '—', 'Tarihsel oran arşivi veya dışa aktarma sunmuyor', '—', 'unk', 'Kaynak yok'],
    ['Ücretli oran API\'leri (ör. The Odds API, Sportmonks, TheStatsAPI)', 'REST API', 'Ücretli / abonelik', 'API anahtarı', 'Bazıları Bet365 açılış/kapanış ve geniş pazar geçmişi sunduğunu belirtiyor', 'Geniş', 'unk', 'KULLANILMADI — ücretsiz değil; anahtar istemedik'],
    ['Apify football-data kazıyıcıları', 'Bulut servisi', 'Ücretli kullanım', 'Hesap', 'football-data.co.uk ile aynı veri', 'Aynı', 'unk', 'Gereksiz — veri zaten ücretsiz alınıyor'],
  ];
  root.innerHTML = `
  <div class="note info"><b>Sonuç:</b> API anahtarı ve ücret gerektirmeyen, toplu indirilebilir ve sütunları açıkça Bet365 olarak etiketlenmiş tek kapsamlı kaynak <b>football-data.co.uk</b>. Platformdaki tüm "doğrulanmış Bet365" kayıtları buradan gelir.</div>
  <div class="card" style="margin-top:14px"><h3>İncelenen kaynaklar</h3><div class="tw"><table><thead><tr><th>Kaynak</th><th>Biçim</th><th>Ücret</th><th>Gereken</th><th>Bet365 alanları</th><th>Kapsam</th><th>Durum</th></tr></thead><tbody>
    ${R.map(r => `<tr><td><b>${esc(r[0])}</b></td><td>${esc(r[1])}</td><td>${esc(r[2])}</td><td>${esc(r[3])}</td><td style="white-space:normal;min-width:240px">${esc(r[4])}</td><td style="white-space:normal;min-width:160px">${esc(r[5])}</td><td style="white-space:normal;min-width:200px"><span class="tag ${r[6]}">${esc(r[7])}</span></td></tr>`).join('')}</tbody></table></div></div>
  <div class="grid g2" style="margin-top:14px">
    <div class="card"><h3>Ücretsiz olarak bulunamayan Bet365 verileri</h3><ul style="margin:0;padding-left:18px;color:var(--tx2);font-size:13px;line-height:1.8">
      <li><b>Gerçek açılış oranı:</b> toplu ücretsiz kaynak yok. Yerine football-data'nın erken (Cuma/Salı) <span class="mono">B365H/D/A</span> oranı "Açılış*" olarak gösterilir.</li>
      <li><b>İlk yarı 1X2 oranları</b></li><li><b>Karşılıklı gol (KG) oranları</b></li><li><b>İY 0.5 / 1.5 Üst/Alt oranları</b></li>
      <li><b>Dakika dakika oran değişim geçmişi</b> (yalnızca erken → kapanış farkı mevcut)</li></ul>
      <div class="note" style="margin-top:10px">Bu alanlar platformda hazır; elinizde doğrulanmış bir dosya olursa Veri Merkezi'nden içe aktarabilirsiniz. Tahminle doldurulmaz.</div></div>
    <div class="card"><h3>Alan sözlüğü (football-data.co.uk)</h3><table><tbody>
      ${[['B365H / D / A', 'Açılış* (erken) 1X2', 'oH oD oA'], ['B365CH / CD / CA', 'Kapanış 1X2', 'cH cD cA'], ['B365>2.5 / <2.5', 'Açılış* 2.5 Ü/A', 'oO oU'], ['B365C>2.5 / C<2.5', 'Kapanış 2.5 Ü/A', 'cO cU'], ['FTHG / FTAG', 'MS gol', 'fh fa'], ['HTHG / HTAG', 'İY gol', 'hh ha']].map(r => `<tr><td class="mono">${r[0]}</td><td>${r[1]}</td><td class="mono muted">${r[2]}</td></tr>`).join('')}</tbody></table>
      <div class="muted" style="font-size:11.5px;margin-top:8px">Kaynak: <a href="https://www.football-data.co.uk/notes.txt" target="_blank" rel="noopener">football-data.co.uk/notes.txt</a></div></div></div>
  <div class="note" style="margin-top:14px">Bu platform bir araştırma aracıdır; bahis tavsiyesi vermez. Geçmiş performans gelecekteki sonucu garanti etmez.</div>`;
}

/* ============================ BAŞLAT ============================ */
window.addEventListener('hashchange', () => { const v = location.hash.slice(1); if (v !== VIEW && VIEWS.find(x => x.id === v)) { VIEW = v; render(); } });
render(); loadAll();

let checkingLive=false;
async function checkLive(){
  if(document.hidden||checkingLive||!['b365','b365r'].includes(BOOK))return;
  const tab=VIEW, el=document.querySelector('#surprises');
  if(!(tab==='surprise'&&el?.refreshLive || tab==='today'&&FIX&&document.querySelector('#fxback,#fxview')))return;
  checkingLive=true;
  try{
    const res=await fetch('data/live/fixtures.json',{cache:'no-cache'});
    if(!res.ok)return;
    const live=await res.json();
    if(tab!==VIEW||!Array.isArray(live.rows)||!live.generated_at)return;
    if(tab==='surprise'){
      if(el.isConnected&&(!el.version||live.generated_at>el.version)){
        el.version=live.generated_at;
        el.refreshLive(live);
      }
      return;
    }
    if(!FIX||live.generated_at<=(FIX.live?.generated_at||''))return;
    if(FXSEL!=null){
      // Keep the selected fixture's index stable until the user returns.
      const updates=new Map(live.rows.map(r=>[r.id,r]));
      for(const row of FIX.live.rows){
        const next=updates.get(row.id);
        if(next&&!row.trueOdds&&next.start===row.start&&!!row.cH===!!next.cH)Object.assign(row,next);
      }
    }else{
      for(const row of live.rows){
        const truth=FIX.liveTrue?.[row.id];
        if(truth?.oH)Object.assign(row,truth,{trueOdds:true});
      }
      FIX.live=live;
    }
    await vToday($('#view'));
  }catch{/* Keep the last successful snapshot offline. */}
  finally{checkingLive=false}
}
if(typeof document!=='undefined'){
  setInterval(checkLive,60000);
  document.addEventListener('visibilitychange',checkLive);
}
