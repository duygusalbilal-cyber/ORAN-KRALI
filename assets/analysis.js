'use strict';
function archiveOptions(){
 return DB.leagues.map((l,i)=>[l,i]).filter(([l])=>l.n).sort(([a],[b])=>(a.country+a.name).localeCompare(b.country+b.name,'tr'))
 .map(([l,i])=>`<option value="${i}" ${l.code==='T1'?'selected':''}>${esc(l.country+' · '+l.name)}${l.type==='supplement'?' · arşiv':''}</option>`).join('');
}
const metric=(name,value)=>`<div class="r-line"><span>${name}</span><b>${value}</b></div>`;
function teamForm(root){
 if(!DB.n)return emptyDB(root);
 const c=DB.cols;
 root.innerHTML=`<div class="royal"><div class="card"><div class="r-fields">
 <label>Lig<select id="fl">${archiveOptions()}</select></label><label>Sezon<select id="fs"></select></label>
 <label>Saha<select id="side"><option value="">Tümü</option><option value="h">İç saha</option><option value="a">Deplasman</option></select></label>
 <label>Form<select id="limit"><option value="5">Son 5</option><option value="10">Son 10</option><option value="0">Tüm dönem</option></select></label>
 <label>Bu tarihten önce<input type="date" id="until"></label></div>
 <div class="r-fields"><label>Birinci takım<select id="teamA"></select></label><label>İkinci takım<select id="teamB"></select></label></div></div>
 <div id="pairStats" class="grid g2"></div><div class="card"><h3>Lig formu</h3><p>Galibiyet 3, beraberlik 1 puan. En yeni maç solda. Gol eşikleri toplam skoru gösterir.</p><div id="ftable" class="tw"></div></div>
 <div class="card"><h3>İkili geçmiş</h3><p>Seçilen ligde, kesim tarihinden önceki son 10 karşılaşma. İki saha ve tüm sezonlar dahil.</p><div id="fhist"></div></div></div>`;
 let leagueRows=[],table=[];
 const team=id=>esc(DB.teams[id]);
 function league(){
  const lg=+$('#fl').value; leagueRows=[];
  for(let i=0;i<DB.n;i++)if(c.lg[i]===lg&&c.fh[i]>=0&&c.fa[i]>=0)leagueRows.push(i);
  leagueRows.sort((a,b)=>c.dt[b]-c.dt[a]);
  $('#fs').innerHTML=[...new Set(leagueRows.map(i=>c.se[i]))].map(id=>`<option value="${id}">${esc(DB.seasons[id])}</option>`).join('')+'<option value="">Bütün sezonlar</option>';
  draw();
 }
 function draw(){
  const season=$('#fs').value,side=$('#side').value,n=+$('#limit').value,by=new Map();
  for(const i of leagueRows){
   if((season!==''&&+season!==c.se[i])||!prior(i))continue;
   for(const home of [true,false]){
    if(side&&home!==(side==='h'))continue;
    const t=home?c.ht[i]:c.at[i],f=home?c.fh[i]:c.fa[i],a=home?c.fa[i]:c.fh[i];
    if(!by.has(t))by.set(t,{t,form:'',p:0,gf:0,ga:0,over:[0,0,0],kg:0,shut:0,blank:0,matches:[]});
    const b=by.get(t);if(n&&b.form.length>=n)continue;
    b.matches.push(i);b.form+=f>a?'G':f===a?'B':'M';b.p+=f>a?3:f===a?1:0;
    b.gf+=f;b.ga+=a;b.kg+=Number(f*a>0);b.shut+=Number(!a);b.blank+=Number(!f);
    for(let k=0;k<3;k++)b.over[k]+=Number(f+a>=k+2);
   }
  }
  table=[...by.values()].sort((a,b)=>b.p-a.p||(b.gf-b.ga)-(a.gf-a.ga)||b.gf-a.gf);
  const opts=table.map(b=>`<option value="${b.t}">${team(b.t)}</option>`).join('');
  for(const [idx,id] of ['#teamA','#teamB'].entries()){
   const el=$(id),old=el.value;el.innerHTML=opts;
   if(old!==''&&by.has(+old))el.value=old;else el.selectedIndex=Math.min(idx,table.length-1);
  }
  $('#ftable').innerHTML=!table.length?'Bu dönemde sonuç yok.':`<table><thead><tr>${['Takım','O','P','Form','Gol','1,5 üst','2,5 üst','3,5 üst','KG var','Gol yemedi','Gol atamadı'].map(x=>'<th>'+x+'</th>').join('')}</tr></thead><tbody>${table.map(b=>`<tr><td>${team(b.t)}</td><td>${b.form.length}</td><td>${b.p}</td><td>${b.form.slice(0,10)}</td><td>${b.gf} – ${b.ga}</td>${[...b.over,b.kg].map(x=>'<td>'+royalPct(x/b.form.length)+'</td>').join('')}<td>${b.shut}</td><td>${b.blank}</td></tr>`).join('')}</tbody></table>`;
  compare();
 }
 function prior(i){return !$('#until').value||dateStr(c.dt[i])<$('#until').value}
 function compare(){
  const ids=[$('#teamA').value,$('#teamB').value].filter(Boolean).map(Number);
  $('#pairStats').innerHTML=ids.map(t=>{
   const b=table.find(v=>v.t===t),n=b.form.length;
   return `<div class="card"><h3>${team(t)}</h3><p>${n} maç · ${b.form.slice(0,10)}</p>${metric('Maç başı puan',(b.p/n).toFixed(2))}${metric('Atılan / yenilen gol',(b.gf/n).toFixed(2)+' / '+(b.ga/n).toFixed(2))}${metric('2,5 üst / alt',royalPct(b.over[1]/n)+' / '+royalPct(1-b.over[1]/n))}${metric('KG var / yok',royalPct(b.kg/n)+' / '+royalPct(1-b.kg/n))}</div>`;
  }).join('');
  $('#fhist').innerHTML=leagueRows.filter(i=>prior(i)&&ids.includes(c.ht[i])&&ids.includes(c.at[i])).slice(0,10).map(i=>`<button class="fixtureLink" data-game="${i}">${dateStr(c.dt[i])}　${team(c.ht[i])}　<b>${c.fh[i]} – ${c.fa[i]}</b>　${team(c.at[i])}</button>`).join('')||'Karşılaşma bulunamadı.';
 }
 $('#fhist').onclick=e=>{const b=e.target.closest('[data-game]');if(b)matchModal(+b.dataset.game)};
 $('#fl').onchange=league;
 for(const id of ['#fs','#side','#limit','#until'])$(id).onchange=draw;
 $('#teamA').onchange=$('#teamB').onchange=compare;
 league();
}
async function trackView(root){
 root.innerHTML='<div class="royal card" id="tracks">Fiyat kayıtları yükleniyor…</div>';
 const el=$('#tracks');
 async function read(name){
  const r=await fetch('data/tracks/'+name+'.json');if(!r.ok)throw Error('Dosya açılamadı');return r.json();
 }
 try{
  const index=await read('index');
  if(!el.isConnected)return;
  el.innerHTML=`<h3>Bet365 · ${NF(index.reduce((n,l)=>n+l[2],0))} maç</h3><p>VigArchive • UTC • 2018–2026. Bu bölüm ana arşivle örtüşür, kayıtlar toplam maç sayısına tekrar eklenmez. Yatay eksen fiyat güncellemelerinin sırasıdır.</p>
  <div class="r-fields"><label>Organizasyon<select id="tl">${index.map(([code,t,n])=>`<option value="${code}" ${code==='UEFA-CL'?'selected':''}>${esc(t)} (${n})</option>`).join('')}</select></label><label>Takım veya tarih<input type="search" id="tq"></label></div>
  <div class="r-fields"><label>Karşılaşma<select id="tm"></select></label></div><div id="tgraph"></div>`;
  const select=$('#tl'),match=$('#tm'),out=$('#tgraph'),input=$('#tq');
  let rows=[],revision=0;
  async function load(){
   const token=++revision;rows=[];match.innerHTML='';out.textContent='Yükleniyor…';
   try{const result=await read(select.value);if(token!==revision)return;rows=result;filter()}
   catch{if(token===revision)out.textContent='Fiyatlar yüklenemedi. Başka lig seçip yeniden dene.'}
  }
  function filter(){
   const q=input.value.toLowerCase().trim();
   match.innerHTML=rows.map(([date,h,a],i)=>{const name=date.slice(0,10)+' · '+h+' – '+a;return name.toLowerCase().includes(q)?`<option value="${i}">${esc(name)}</option>`:''}).join('');
   draw();
  }
  function draw(){
   if(match.value===''){out.textContent='Eşleşme yok.';return}
   const [date,h,a,f,g,points]=rows[+match.value],first=points[0],last=points.at(-1);
   const fmt=t=>new Date(t*1000).toISOString().slice(0,16).replace('T',' ');
   const series=['1','X','2'].map((name,k)=>({name,color:['#7ab6ff','#d4a2ff','#ffa86b'][k],values:points.map(p=>p[k+1])}));
   out.innerHTML=`<h3>${esc(h)}　${f} – ${g}　${esc(a)}</h3><p>Başlama ${esc(date)} · ${points.length} gözlem</p>${lineChart({labels:points.map((_,i)=>i+1),series,fmt:v=>v.toFixed(2)})}
   <div class="grid g3">${series.map(({name,values},k)=>metric(name+' · '+first[k+1]+' → '+last[k+1],royalPct(last[k+1]/first[k+1]-1))).join('')}</div>
   <div class="tw"><table><thead><tr><th>UTC</th><th>1</th><th>X</th><th>2</th><th>Marj</th></tr></thead><tbody>${points.map(([t,...v])=>'<tr><td>'+fmt(t)+'</td>'+v.map(x=>'<td>'+x.toFixed(2)+'</td>').join('')+'<td>'+royalPct(oddsMarket(v).margin)+'</td></tr>').join('')}</tbody></table></div>`;
  }
  select.onchange=()=>{input.value='';load()};match.onchange=draw;input.oninput=filter;await load();
 }catch{el.textContent='Zaman çizgisi arşivi yüklenemedi.'}
}
function multiView(root){
 const c=DB.cols;
 root.innerHTML=`<div class="royal card"><h3>Oran gruplarını karşılaştır</h3><p>Her satır ayrı bir araştırma örneklemidir. Aralık uçları dahildir. Örtüşen gruplar toplanmaz. Oran aralıklarında örnek değerler vardır.</p>
 <div class="r-fields"><label>Lig<select id="ml"><option value="">Bütün ligler</option>${archiveOptions().replace('selected','')}</select></label>
 <label>Başlangıç<input type="date" id="from"></label><label>Bu tarihten önce<input type="date" id="cut"></label>
 <label>Kayıt<select id="mb"><option value="c">Kapanış</option><option value="o">Referans (tek kayıt dahil)</option></select></label></div>
 <details><summary>Ortak koşullar · 1X2 ve gol oranı</summary><p>Boş bıraktığın alanlar aranmaz. Koşullar tüm gruplara birlikte uygulanır.</p><div class="r-fields">${['1','X','2','2,5 üst','2,5 alt'].map((v,i)=>`<label>${v}<input data-exact="${'HDAOU'[i]}" type="number" min="1.01" step="any" placeholder="Oran"></label>`).join('')}<label>Tolerans ±<input id="band" type="number" min="0" step="any" value="0.05"></label></div></details>
 <div id="groups"></div><div class="hubLinks"><button class="btn" id="plus">+ Grup ekle</button><button class="btn" id="compute">Karşılaştır</button></div><div id="compared"></div></div>`;
 function add(){
  $('#groups').insertAdjacentHTML('beforeend',`<div class="r-fields groupLine"><label>Pazar<select><option value="H">Ev sahibi</option><option value="D">Beraberlik</option><option value="A">Deplasman</option><option value="O">2,5 üst</option><option value="U">2,5 alt</option></select></label><label>En az<input type="number" min="1.01" step="any" value="1.50"></label><label>En fazla<input type="number" min="1.01" step="any" value="2.00"></label><button class="btn">Sil</button></div>`);
  const row=$('#groups').lastElementChild;
  row.querySelector('button').onclick=()=>{row.remove();$('#compared').innerHTML=''};
 }
 function compute(){
  const l=$('#ml').value,start=+$('#from').value.replaceAll('-',''),end=+$('#cut').value.replaceAll('-','')||99999999;
  if(start>=end){$('#compared').textContent='Tarih sırasını kontrol et.';return}
  const band=$('#band').valueAsNumber;
  const limits=[...root.querySelectorAll('[data-exact]')].filter(x=>x.value).map(x=>[c[$('#mb').value+x.dataset.exact],x.valueAsNumber]);
  if(!(band>=0)||limits.some(([,x])=>!(x>1))){$('#compared').textContent='Oran ve tolerans değerlerini kontrol et.';return}
  let rows='';
  for(const row of root.querySelectorAll('.groupLine')){
   const [pick,low,high]=row.querySelectorAll('select,input'),k=pick.value,col=c[$('#mb').value+k],a=+low.value,b=+high.value;
   if(!(a>1&&b>=a)){ $('#compared').textContent='Oranlar 1’den büyük ve sıralı olmalı.';return }
   const hits=[0,0,0,0,0];let n=0,goals=0;
   for(let i=0;i<DB.n;i++){
    const f=c.fh[i],g=c.fa[i],v=col[i];
    if(!(v>=a-1e-5&&v<=b+1e-5)||f<0||g<0||c.dt[i]<start||c.dt[i]>=end||(l!==''&&c.lg[i]!==+l)||c.rel[i]<2)continue;
    if(limits.some(([col,target])=>!(Math.abs(col[i]-target)<=band+1e-5)))continue;
    n++;goals+=f+g;hits[f>g?0:f===g?1:2]++;hits[3]+=Number(f+g>2);hits[4]+=Number(f*g>0);
   }
   const h=k==='U'?n-hits[3]:hits['HDAO'.indexOf(k)];
   rows+='<tr><td>'+pick.selectedOptions[0].text+' '+a+'–'+b+'</td><td>'+NF(n)+'</td>'+hits.map(x=>'<td>'+(n?royalPct(x/n):'—')+'</td>').join('')+'<td>'+(n?(goals/n).toFixed(2):'—')+'</td><td>'+(n?wilson(h,n).map(royalPct).join(' – '):'—')+'</td></tr>';
  }
  $('#compared').innerHTML=rows?'<div class="tw"><table><thead><tr><th>Grup</th><th>Maç</th><th>1</th><th>X</th><th>2</th><th>2,5 üst</th><th>KG var</th><th>Ort. gol</th><th>Seçilen pazar · %95 Wilson</th></tr></thead><tbody>'+rows+'</tbody></table></div>':'Önce grup ekle.';
 }
 add();add();$('#groups').lastElementChild.querySelector('select').value='A';
 $('#plus').onclick=add;$('#compute').onclick=compute;
 root.firstElementChild.oninput=()=>$('#compared').innerHTML='';
 compute();
}
function appendMath(root){
 root.insertAdjacentHTML('beforeend',`<div class="royal grid g2"><div class="card"><h3>Oran ↔ olasılık</h3><div class="r-fields"><label>Oran<input id="decimal" type="number" step="any" value="2"></label><label>Olasılık (%)<input id="prob" type="number" step="any" value="50"></label></div><p>Tek oran için 100 / oran. Piyasa marjı çıkarılmamıştır.</p></div>
 <div class="card"><h3>Örneklem aralığı</h3><div class="r-fields"><label>Gerçekleşen<input id="wins" type="number" value="55"></label><label>Toplam<input id="trials" type="number" value="100"></label></div><div id="interval"></div></div></div>`);
 const d=$('#decimal'),p=$('#prob');
 d.oninput=()=>p.value=+d.value>=1?+(100/d.value).toFixed(5):'';
 p.oninput=()=>d.value=+p.value>0&&+p.value<=100?+(100/p.value).toFixed(5):'';
 function calc(){
  const k=$('#wins').valueAsNumber,n=$('#trials').valueAsNumber;
  $('#interval').innerHTML=Number.isSafeInteger(k)&&Number.isSafeInteger(n)&&n>0&&k>=0&&k<=n?metric('Gözlem '+royalPct(k/n),'%95 Wilson '+wilson(k,n).map(royalPct).join(' – ')):'Geçerli tam sayılar gir.';
 }
 $('#trials').oninput=$('#wins').oninput=calc;calc();
}
function systemCounts(picks,outcomes){
 let counts=[1];
 picks.forEach((set,i)=>{
  const yes=Number(set.includes(outcomes[i])),no=set.length-yes;
  const next=Array(counts.length+1).fill(0);
  counts.forEach((v,j)=>{next[j]+=v*no;next[j+1]+=v*yes});
  counts=next;
 });
 return counts;
}
function totoView(root){
 const storage='ok_system15';
 const values=ls.get(storage,[]);
 root.innerHTML=`<div class="royal card"><h3>15 karşılaşma · Tam sistem</h3><p>Maç adlarını ve sonuçları elle gir. Her satırda bir veya daha çok sonuç seç. Bu hesaplayıcı resmî bülten bağlantısı içermez. Bilgiler bu tarayıcıda saklanır.</p>
 <details><summary>Listeyi toplu gir</summary><p>Her satıra bir maç yaz. Sonuç biliniyorsa sona | 1, | X veya | 2 ekle. Yeni liste önceki seçimleri sıfırlar.</p><textarea id="paste15" rows="6" style="width:100%" aria-label="15 maçlık liste"></textarea><button class="btn" id="import15">15 satırı aktar</button><p id="msg15"></p><a href="https://www.sportoto.gov.tr/spor-toto-listeler" target="_blank" rel="noopener">Resmî listeleri aç ↗</a></details>
 <div id="systems">${Array.from({length:15},(_,i)=>{
  const [name='',pick='',answer='']=values[i]||[];
  return `<div class="sys"><b>${i+1}</b><input aria-label="Maç ${i+1}" placeholder="Karşılaşma" value="${esc(name)}">${['1','X','2'].map(v=>`<button class="btn" aria-pressed="${pick.includes(v)}">${v}</button>`).join('')}<select aria-label="Sonuç ${i+1}">${['','1','X','2'].map(v=>`<option value="${v}" ${answer===v?'selected':''}>${v||'Sonuç'}</option>`).join('')}</select></div>`;
 }).join('')}</div><div id="totals"></div><button class="btn" id="reset15">Formu temizle</button></div>`;
 function calc(){
  const rows=[...root.querySelectorAll('.sys')].map(row=>[row.querySelector('input').value,[...row.querySelectorAll('[aria-pressed=true]')].map(b=>b.textContent).join(''),row.querySelector('select').value]);
  ls.set(storage,rows);
  const n=rows.reduce((r,v)=>r*v[1].length,1);
  $('#totals').innerHTML=metric('Kolon sayısı',NF(n))+(n&&rows.every(r=>r[2])?systemCounts(rows.map(r=>r[1]),rows.map(r=>r[2])).map((v,i)=>v?metric(i+' doğru',NF(v)):'').reverse().join(''):'<p>Derece dağılımı için tüm seçimleri ve 15 sonucu tamamla.</p>');
 }
 $('#import15').onclick=()=>{
  const entries=$('#paste15').value.trim().split(/\r?\n/).filter(x=>x.trim()).map(x=>x.split('|').map(v=>v.trim()));
  if(entries.length!==15||entries.some(([name,r,...tail])=>!name||tail.length||(r&&!/^[1X2]$/i.test(r)))){
   $('#msg15').textContent='15 satır ve 1, X veya 2 sonuçlarını kontrol et.';return;
  }
  if(confirm('Mevcut form yeni listeyle değiştirilsin mi?')){
   ls.set(storage,entries.map(([n,r])=>[n,'',r?.toUpperCase()||'']));totoView(root);
  }
 };
 $('#systems').onclick=e=>{if(e.target.matches('button')){const b=e.target;b.setAttribute('aria-pressed',b.getAttribute('aria-pressed')!=='true');calc()}};
 $('#systems').oninput=calc;$('#reset15').onclick=()=>{if(confirm('15 satır temizlensin mi?')){ls.set(storage,[]);totoView(root)}};calc();
}
function guideView(root){
 root.innerHTML=`<div class="royal card"><h3>Oranı nasıl okumalı?</h3>
 <p>1 ev sahibi, X beraberlik, 2 deplasman galibiyetidir. MS normal sürenin, İY ilk yarının skorudur. KG var iki takımın da gol attığı, 2,5 üst ise toplam en az üç gol olan maçtır.</p>
 <h3>Kayıt türleri</h3><p>Erken fiyat Football-Data tarafından kapanıştan önce derlenir. İlk kayıt veri sağlayıcının ilk gözlemidir. Tek kayıt için gözlem saati bilinmez. Kapanış son fiyatı gösterir. İlk sütun aynı anda alınmış fiyatlardan oluşmaz.</p>
 <p>Maç öncesi karşılaştırmada bilgi sızıntısını önlemek için tarih sınırı kullan ve karar anında bilinmeyen kapanış fiyatını kullanma. İki arşivde yer alan aynı maçı iki gözlem olarak sayma. Arşivdeki tek kayıtların fiyat zamanı bilinmediği için bu kayıtlarla geçmişe dönük bir karar anı belirlenemez.</p>
 <h3>İstatistiksel belirsizlik</h3><p>Marj ters oranların toplamından 1 çıkarılarak bulunur. Wilson aralığı örneklem büyüklüğünü dikkate alır, veri seçimi yanlılığını gidermez. Poisson modeli gol sayılarını bağımsız kabul eder.</p>
 <div class="hubLinks"><a href="#lab">Hesaplayıcılar</a><a href="#form">Takım formu</a><a href="#multi">Grup karşılaştırma</a><a href="https://github.com/duygusalbilal-cyber/ORAN-KRALI/blob/main/ARCHIVE.md">Veri kaynakları ↗</a></div></div>`;
}
