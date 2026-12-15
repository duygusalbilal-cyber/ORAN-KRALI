'use strict';
const htCodes=['2/1','1/2','2/0','1/0','0/1','0/2','0/0','1/1','2/2'];
const trDay=ms=>new Date(ms+10800000).toISOString().slice(0,10);
const halfResult=(a,b)=>a>b?'1':a===b?'0':'2';
function validOdds(v){return v.every(x=>Number.isFinite(x)&&x>1)}
function oddsVector(v){
 const sum=1/v[0]+1/v[1]+1/v[2];
 return v.map(x=>1/x/sum);
}
function htPool(c,n,cut,closing='best'){
 const codes=[],indices=[],prices=[],raw=[],counts=Array(9).fill(0);
 for(let i=0;i<n;i++){
  if(c.src[i]>3||c.rel[i]!==2||c.dt[i]>=cut||c.hh[i]<0||c.ha[i]<0||c.fh[i]<c.hh[i]||c.fa[i]<c.ha[i])continue;
  let v=[c.cH[i],c.cD[i],c.cA[i]];
  if(closing===false||(closing==='best'&&!validOdds(v)))v=[c.oH[i],c.oD[i],c.oA[i]];
  if(!validOdds(v))continue;
  const k=htCodes.indexOf(halfResult(c.hh[i],c.ha[i])+'/'+halfResult(c.fh[i],c.fa[i]));
  counts[k]++;codes.push(k);indices.push(i);prices.push(...oddsVector(v));raw.push(...v.map(x=>Math.round(x*100)));
 }
 return {counts,codes,indices,prices,raw};
}
function htCompare(pool,odds,tol,keep=false){
 const [h,d,a]=tol===0?odds.map(x=>Math.round(x*100)):oddsVector(odds),counts=Array(9).fill(0),rows=[];
 let n=0;
 for(let i=0,j=0;i<pool.codes.length;i++,j+=3){
  const v=tol===0?pool.raw:pool.prices;
  if(Math.abs(v[j]-h)>tol||Math.abs(v[j+1]-d)>tol||Math.abs(v[j+2]-a)>tol)continue;
  counts[pool.codes[i]]++;n++;if(keep)rows.push(pool.indices[i]);
 }
 return {counts,n,rows};
}
function htFixtures(fx,now){
 const days=[trDay(now),trDay(now+86400000)],map=new Map();
 for(const r of [...fx.live.rows,...fx.rows]){
  const live=!!r.start;
  const tr=live?null:ukToTr(r.d,r.t);
  const start=Date.parse(live?r.start:tr.d+'T'+tr.t+':00+03:00');
  if(!Number.isFinite(start)||!days.includes(trDay(start)))continue;
  const truth=live&&start<=now?fx.truth?.[r.id]:null;
  const q=truth||r,opening=[q.oH,q.oD,q.oA],close=[q.cH,q.cD,q.cA],use=validOdds(close);
  const odds=use?close:opening;
  if(!validOdds(odds))continue;
  const name=x=>normTeam(x.replace(/\b(FC|CF|AFC|SC)\b/gi,''));
  const key=[trDay(start),name(r.h),name(r.a)].join('|');
  const row={opening,close,confirmed:!!truth&&use,h:r.h,a:r.a,start,day:days.indexOf(trDay(start)),odds,source:live?'OddsPapi':'Football-Data',league:live?r.tour:lgName(r.lg)||r.lg,stamp:live?(use?r.lastAt:r.openAt):fx.generated_at,early:!use};
  if(!map.has(key)||row.confirmed||(!map.get(key).confirmed&&(Number(use)>Number(!map.get(key).early)||(use===!map.get(key).early&&Date.parse(row.stamp)>Date.parse(map.get(key).stamp)))))map.set(key,row);
 }
 return [...map.values()];
}
async function surpriseView(root){
 if(BOOK!=='b365'){
  root.innerHTML='<div class="card">Bu ekran Bet365 ana arşivini kullanır. <a href="?b=b365#surprise">Bet365 arşiviyle aç →</a></div>';return;
 }
 root.innerHTML='<div id="surprises" class="royal"><div class="card">Bültenler kontrol ediliyor…</div></div>';
 const el=$('#surprises');
 const read=async url=>{const r=await fetch(url,{cache:'no-store'});if(!r.ok)throw Error();return r.json()};
 const [live,files,truth]=await Promise.allSettled([read('data/live/fixtures.json'),read('data/fixtures.json'),read('data/live/true_odds.json')]);
 if(!el.isConnected)return;
 const fx={truth:truth.value?.rows,...(files.value||{rows:[]}),live:live.value||{rows:[]}};
 let fixtures=htFixtures(fx,Date.now());
 const now=Date.now(),days=[trDay(now),trDay(now+86400000)];
 const stamp=t=>t&&Number.isFinite(Date.parse(t))?new Date(t).toLocaleString('tr-TR',{timeZone:'Europe/Istanbul',dateStyle:'short',timeStyle:'short'}):'—';
 const pct=(k,n)=>n?'%'+(100*k/n).toFixed(2).replace('.',','):'—';
 const top=(arr,len)=>arr.slice(0,len).reduce((best,v,k)=>v>arr[best]?k:best,0);
 const pools=new Map();
 el.innerHTML=`<div class="r-hero"><div><small>BET365　/　İLK YARI → MAÇ SONU</small><h2>Sürpriz İY/MS</h2><p>1 ev sahibi, 0 beraberlik, 2 deplasman. Örneğin 2/1, deplasmanın önde kapattığı ilk yarıdan sonra ev sahibinin maçı kazanmasıdır.</p></div><div><strong>${NF(DB.n)}</strong>arşiv kaydı</div></div>
 <div class="card"><div class="hubLinks" id="htDays">${days.map((d,i)=>`<button class="btn" data-day="${i}">${i?'Yarın':'Bugün'} · ${d.slice(8)}.${d.slice(5,7)} (${fixtures.filter(f=>f.day===i).length})</button>`).join('')}<button class="btn" data-day="2">İki gün</button><button class="btn" id="htRefresh">↻ Yenile</button></div>
 <div class="r-fields"><label>Sonuç<select id="htPick"><option value="-1">En sık sürpriz</option>${htCodes.map((v,i)=>`<option value="${i}">${v}</option>`).join('')}</select></label>
 <label>Fark<select id="htTol"><option value="0" selected>Birebir oranlar</option>${[1,2,3,5,8].map(t=>`<option value="${t}">±${t} yüzde puan</option>`).join('')}</select></label>
 <label>Durum<select id="htState"><option value="next">Başlamamış</option><option value="all">Tüm bülten</option></select></label>
 <label>Örneklem<select id="htMin"><option value="0">Hepsi</option><option>50</option><option>100</option><option>500</option></select></label></div>
 <p>Türkiye saati · Bülten güncellemeleri　OddsPapi <span id="htStamp">${stamp(fx.live.generated_at)}</span>　/　Football-Data ${stamp(fx.generated_at)}. Bülten dakikada bir kontrol edilir. Oran saatleri maç bazındadır.</p>
 ${live.status==='rejected'||files.status==='rejected'?'<p role="alert">Bir veya daha fazla bülten yüklenemedi. Liste eksik olabilir.</p>':''}
 <div id="htResults"></div></div>`;
 let day=2;
 function draw(){
  const cut=+days[0].replaceAll('-','');
  const pair=[false,true].map(closing=>{
   if(!pools.has(closing))pools.set(closing,htPool(DB.cols,DB.n,cut,closing));
   return pools.get(closing);
  });
  const chosen=+$('#htPick').value,tol=+$('#htTol').value/100,min=+$('#htMin').value;
  el.querySelectorAll('[data-day]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.day===day));
  const ranked=[];
  for(const f of fixtures){
   if((day!==2&&day!==f.day)||($('#htState').value==='next'&&f.start<=Date.now()))continue;
   const sides=[f.opening,f.close].map((odds,i)=>{
    const label=i?(f.confirmed?'Kapanış':'Son görülen → Kapanış'):'Açılış';
    if(!validOdds(odds))return {label:i?'Kapanış':label,n:0,share:-1};
    const {n,counts}=htCompare(pair[i],odds,tol);
    const k=chosen<0?top(counts,4):chosen;
    return {label,odds,n,counts,k,share:n?counts[k]/n:-1};
   });
   if(!sides.some(x=>x.n>=min))continue;
   const score=Math.max(...sides.map(x=>x.n&&x.n>=min?x.share+(x.n>=50?2:0):-1));
   ranked.push({...f,sides,score});
  }
  ranked.sort((a,b)=>b.score-a.score||a.start-b.start);
  function preview(x){
   const {label,odds,n,k,counts}=x;
   return `<div class="htSide"><b>${label}</b>${!odds?'<p>Oran yok</p>':`<p class="mono">${odds.map(v=>v.toFixed(2)).join(' / ')}</p>
    <strong>${!n?'Eşleşme yok':chosen<0&&!counts[k]?'Sürpriz yok':htCodes[k]+' · '+pct(counts[k],n)}</strong>
    <br>${NF(counts[k])} / ${NF(n)} maç ${n&&n<50?'· Az örnek':''}
    ${n?`<br>En sık İY/MS · ${htCodes[top(counts,9)]} ${pct(Math.max(...counts),n)}`:''}`}</div>`;
  }
  function matrix({label,n,counts,k},i){
   if(!n)return '';
   return `<h4>${label} · ${htCodes[k]} · %95 Wilson aralığı ${wilson(counts[k],n).map(v=>pct(v,1)).join(' – ')}</h4>
    <div class="htMatrix">${counts.map((v,j)=>`<div><b>${htCodes[j]}</b>　${pct(v,n)}<br><small>${NF(v)} / ${NF(n)}</small></div>`).join('')}</div>
    <div class="htExamples" data-side="${i}"></div>`;
  }
  function detail(r){
   return `<details class="htCard"><summary><div><small>${stamp(new Date(r.start).toISOString())} · ${esc(r.league)}</small><h3>${esc(r.h)} – ${esc(r.a)}</h3>${r.source} · ${stamp(r.stamp)} ▾</div>
   ${r.sides.map(preview).join('')}</summary>${r.sides.map(matrix).join('')}</details>`;
  }
  $('#htResults').innerHTML=`<p>${ranked.length} bülten maçı · Arşivde ${NF(pair[0].codes.length)} açılış ve ${NF(pair[1].codes.length)} kapanış kaydı</p>
  <div class="htMatrix">${htCodes.slice(0,4).map((v,i)=>`<button class="btn" data-focus="${i}">${v}<br>Açılış ${pct(pair[0].counts[i],pair[0].codes.length)}<br>Kapanış ${pct(pair[1].counts[i],pair[1].codes.length)}</button>`).join('')}</div>
  <p>Açılış için ilk kaydedilen oran, kapanış için doğrulanana kadar son görülen oran kullanılır. Her sütun kendi arşiviyle karşılaştırılır. ${tol===0?'Birebir eşleşmede 1, X ve 2 oranlarının üçü de iki ondalıkta aynı olmalıdır.':'Fark, marjı çıkarılmış üç olasılığa ayrı ayrı uygulanır.'} Örneklem sınırını bir sütunun geçmesi yeterlidir. Yüzdeler geçmiş sıklıklardır.</p>
  ${ranked.map(detail).join('')||'<div class="empty">Bu filtrede maç yok.</div>'}`;
  el.querySelectorAll('[data-focus]').forEach(b=>b.onclick=()=>{$('#htPick').value=b.dataset.focus;draw()});
  el.querySelectorAll('.htCard').forEach((card,i)=>card.ontoggle=()=>{
   for(const box of card.querySelectorAll('.htExamples')){
   if(!card.open||box.childElementCount)return;
   const side=+box.dataset.side,r=ranked[i].sides[side],pool=pair[side],c=DB.cols;
   const hits=htCompare(pool,r.odds,tol,true).rows.filter(j=>halfResult(c.hh[j],c.ha[j])+'/'+halfResult(c.fh[j],c.fa[j])===htCodes[r.k]).sort((a,b)=>c.dt[b]-c.dt[a]).slice(0,10);
   box.innerHTML=hits.map(j=>`<button class="fixtureLink" data-past="${j}">${dateStr(c.dt[j])} · ${esc(DB.teams[c.ht[j]])} – ${esc(DB.teams[c.at[j]])} · İY ${c.hh[j]}–${c.ha[j]} · MS ${c.fh[j]}–${c.fa[j]}</button>`).join('');
   box.onclick=e=>{const b=e.target.closest('[data-past]');if(b)matchModal(+b.dataset.past)};
   }
  });
 }
 el.querySelectorAll('[data-day]').forEach(b=>b.onclick=()=>{day=+b.dataset.day;draw()});
 el.querySelectorAll('select').forEach(s=>s.onchange=draw);
 el.refreshLive=live=>{
  if(trDay(Date.now())!==days[0])return surpriseView(root);
  const open=new Set([...el.querySelectorAll('details[open] h3')].map(h=>h.textContent));
  fx.live=live;
  fixtures=htFixtures(fx,Date.now());
  $('#htStamp').textContent=stamp(live.generated_at);
  el.querySelectorAll('[data-day]').forEach(b=>{
   const d=+b.dataset.day;
   if(d<2)b.textContent=b.textContent.split(' (')[0]+' ('+fixtures.filter(f=>f.day===d).length+')';
  });
  draw();
  el.querySelectorAll('details h3').forEach(h=>{if(open.has(h.textContent))h.closest('details').open=true});
 };
 el.version=fx.live.generated_at;
 $('#htRefresh').onclick=()=>surpriseView(root);
 draw();
}
