'use strict';
function oddsMarket(values) {
  const raw = values.map(x=>1/x), sum=raw.reduce((a,b)=>a+b,0);
  return { margin:sum-1, fair:raw.map(x=>x/sum) };
}
function scoreModel(home,away) {
  function distribution(mu) {
    const p=[Math.exp(-mu)];
    for(let i=1;i<=40;i++) p.push(p[i-1]*mu/i);
    return p;
  }
  const h=distribution(home), a=distribution(away), result=[0,0,0,0,0], cells=[];
  h.forEach((x,i)=>a.forEach((y,j)=>{
    const p=x*y;
    result[i>j?0:i===j?1:2]+=p;
    if(i+j>=3)result[3]+=p;
    if(i*j>0)result[4]+=p;
    if(i<=5&&j<=5)cells.push(p);
  }));
  return {result,cells};
}
const royalPct = v => '%'+(100*v).toFixed(1).replace('.',',');
function oddsLab(root) {
  root.innerHTML=`<div class="grid g2 royal"><div class="card"><h3>1X2 · Piyasa marjı</h3>
    <p>Ondalık oranları gir. Örnek değerler bir maça ait değildir.</p>
    <div class="r-fields">${['Ev sahibi','Beraberlik','Deplasman','İlk oran','Son oran'].map((s,i)=>`<label>${s}<input type="number" min="1.01" step="any" value="${[2,3.4,4,2,1.9][i]}"></label>`).join('')}</div><div id="market"></div></div>
    <div class="card"><h3>Poisson · Skor dağılımı</h3><p>Bağımsız gol sayıları varsayılır. Beklenen golleri 0–8 arasında gir.</p>
    <div class="r-fields"><label>Ev sahibi<input type="number" min="0" max="8" step="any" value="1.5"></label><label>Deplasman<input type="number" min="0" max="8" step="any" value="1.1"></label></div><div id="scores"></div></div></div>`;
  function calc(){
    const v=[...root.querySelectorAll('input')].map(x=>x.validity.valid?x.valueAsNumber:NaN);
    const line=(s,x)=>`<div class="r-line">${s}<b>${royalPct(x)}</b></div>`;
    const {fair,margin}=oddsMarket(v.slice(0,3));
    $('#market').innerHTML=v.slice(0,5).every(Number.isFinite)?
      line('Piyasa marjı',margin)+fair.map((x,i)=>line(['Ev sahibi','Beraberlik','Deplasman'][i]+' · marjsız',x)).join('')+
      line('İlk orandan son orana değişim',v[4]/v[3]-1)+line('İma edilen olasılık farkı (puan)',1/v[4]-1/v[3])+'<p>Marjı çıkarmak için her ters oran, ters oranların toplamına bölünür. Bu değerler piyasanın ima ettiği olasılıklardır.</p>':'Tüm oranlar en az 1,01 olmalı.';
    if(!v.slice(5).every(Number.isFinite)){ $('#scores').textContent='İki geçerli gol beklentisi gir.';return; }
    const {result,cells}=scoreModel(v[5],v[6]);
    $('#scores').innerHTML=result.map((x,i)=>line(['1','X','2','2,5 üst','Karşılıklı gol'][i],x)).join('')+
      '<p>Ev sahibi ↓ · Deplasman →<br>0–5 gol tablosu. Toplamlara daha yüksek skorlar da dahildir.</p><div class="heat"><b></b>'+[0,1,2,3,4,5].map(x=>'<b>'+x+'</b>').join('')+
      cells.map((p,i)=>(i%6?'':'<b>'+i/6+'</b>')+`<span style="background:rgba(32,190,159,${Math.min(.72,p*5)})">${royalPct(p)}</span>`).join('')+'</div>';
  }
  root.querySelector('.royal').oninput=calc;calc();appendMath(root);
}
function oddsDesk(root){
  if(!DB.n)return emptyDB(root);
  const C=DB.cols, first=BOOK==='b365r'?'İlk kayıt':'Referans', keys=['oH','oD','oA','cH','cD','cA'];
  const pair=i=>keys.every(k=>C[k][i]>1);
  const all=[];let archiveSize=0;
  for(let i=0;i<DB.n;i++)if(C.src[i]===0 || BOOK==='b365'&&C.src[i]<=3){archiveSize++;if(C.fh[i]>=0 && C.fa[i]>=0)all.push(i);}
  all.sort((a,b)=>C.dt[b]-C.dt[a]);
  const league=i=>DB.leagues[C.lg[i]];
  const teams=i=>DB.teams[C.ht[i]]+' – '+DB.teams[C.at[i]];
  const source=BOOK==='b365r'?'OddsPapi arşivindeki ilk gözlem ile maç öncesi son gözlem.':BOOK==='b365'?'Erken, ilk ve zamanı bilinmeyen tek kayıtlar ayrı etiketlidir.':'Erken fiyat ilk açılış anını garanti etmez.';
  root.innerHTML=`<div class="royal"><div class="r-hero"><div><small>${esc(BK.name)}　/　1X2 ARŞİVİ</small><h2>Oran karşılaştırması</h2>
    <p>${source} Yalnızca sonuçlanmış arşiv maçları.</p><a href="#today">Günlük bülten →</a>　<a href="#lab">Skor hesapla →</a></div>
    <div><strong>${NF(archiveSize)}</strong>arşiv kaydı · ${new Set(all.map(i=>C.lg[i])).size} grup<br>${NF(all.length)} sonuçlanmış maç<br>Son maç ${all.length?dateStr(C.dt[all[0]]):'—'}</div></div>
    <div class="hubLinks"><a href="#surprise">Sürpriz İY/MS</a><a href="#form">Takım formu</a><a href="#tracks">Bet365 fiyat geçmişi</a><a href="#multi">Çoklu analiz</a><a href="#toto">15 maç</a><a href="#guide">Veri rehberi</a></div>
    <div class="card"><div class="r-fields">
    <label>Takım<input id="rq" type="search" placeholder="Takım adı"></label>
    <label>Lig<select id="rl"><option value="">Tüm ligler</option>${DB.leagues.map((l,i)=>`<option value="${i}">${esc(l.country+' · '+l.name)}</option>`).join('')}</select></label>
    <label>Başlangıç<input type="date" id="rstart"></label><label>Bitiş (dahil)<input type="date" id="rend"></label><label>Sezon<select id="rs"><option value="">Tüm sezonlar</option>${DB.seasons.map((s,i)=>[s,i]).sort((a,b)=>String(b[0]).localeCompare(String(a[0]))).map(([s,i])=>`<option value="${i}">${esc(s)}</option>`).join('')}</select></label>
    ${BOOK==='b365'?'<label>Kayıt<select id="rsrc"><option value="">Tüm kaynaklar</option><option value="0">Erken</option><option value="1">Tek kayıt</option><option value="2">İlk / son</option></select></label>':''}
    <label>Karşılaştır<select id="rk"><option value="0">1 · Ev sahibi</option><option value="1">X · Beraberlik</option><option value="2">2 · Deplasman</option></select></label>
    <label>Hareket<select id="rd"><option value="">Tümü</option><option value="both">İki kayıt var</option><option value="down">Düşen</option><option value="up">Yükselen</option><option value="same">Sabit</option></select></label>
    <button class="btn" id="clearDesk">Sıfırla</button></div>
    <div id="rsummary"></div><div id="rGoals" class="hubLinks"></div><div class="tw"><table><thead><tr><th>Tarih / Lig</th><th>Karşılaşma</th><th>MS</th><th colspan="3">${first} · 1 / X / 2</th><th colspan="3">Kapanış · 1 / X / 2</th><th>Fark</th></tr></thead><tbody id="rrows"></tbody></table></div>
    <div class="r-line"><button class="btn" id="prevDesk">← Önceki</button><span id="rpage"></span><button class="btn" id="nextDesk">Sonraki →</button></div></div>
    <p>Fark, seçilen sonuç için göreli fiyat değişimidir. Eksik oranlar çizgiyle gösterilir. Yüzdeler geçmiş sonuçları ve %95 Wilson aralığını gösterir. Gelecek maçlar için tahmin değildir.</p></div>`;
  let list=[],page=0,key=0;
  const delta=i=>pair(i)?C[keys[key+3]][i]/C[keys[key]][i]-1:NaN;
  function draw(){
    const end=Math.ceil(list.length/25);
    $('#rrows').innerHTML=list.slice(page*25,page*25+25).map(i=>{
      const d=delta(i);
      return `<tr class="click" data-match="${i}"><td>${dateStr(C.dt[i])}<br><small>${esc(league(i).name)} · ${BOOK==='b365'?['Erken','Tek kayıt','İlk','İlk'][C.src[i]]:first}</small></td>
      <td><button class="r-team">${esc(teams(i))}</button></td><td>${C.fh[i]} – ${C.fa[i]}</td>
      ${keys.map((k,j)=>`<td class="mono ${j%3===key?'r-lit':''}">${C[k][i]>1?C[k][i].toFixed(2):'—'}</td>`).join('')}
      <td style="color:${d<0?'#5ee7c0':d>0?'#ff997c':'inherit'}">${Number.isFinite(d)?(d>0?'+':'')+royalPct(d):'—'}</td></tr>`;
    }).join('')||'<tr><td colspan="10">Eşleşme yok. Lig veya sezon filtresini değiştir.</td></tr>';
    $('#prevDesk').disabled=!page;$('#nextDesk').disabled=page+1>=end;
    $('#rpage').textContent=end?(page+1)+' / '+NF(end):'0 / 0';
  }
  function filter(){
    page=0;key=+$('#rk').value;
    const q=$('#rq').value.trim().toLowerCase(),l=$('#rl').value,s=$('#rs').value,d=$('#rd').value;
    const start=+$('#rstart').value.replaceAll('-',''),end=+$('#rend').value.replaceAll('-','')||99999999;
    let goals=0,btts=0,over=0;
    let counts=[0,0,0],paired=0;const sourceFilter=$('#rsrc')?.value||'';
    list=all.filter(i=>{
      if(C.dt[i]<start||C.dt[i]>end)return false;
      if(sourceFilter!==''&&Math.min(C.src[i],2)!==+sourceFilter)return false;
      if((l!==''&&C.lg[i]!==+l)||(s!==''&&C.se[i]!==+s)||(q&&!teams(i).toLowerCase().includes(q)))return false;
      const x=delta(i);
      if(d&&(!Number.isFinite(x)||(d==='up'&&x<=0)||(d==='down'&&x>=0)||(d==='same'&&x!==0)))return false;
      if(Number.isFinite(x))paired++;
      const g=C.fh[i]+C.fa[i];goals+=g;over+=Number(g>2);btts+=Number(C.fh[i]*C.fa[i]>0);
      counts[C.fh[i]>C.fa[i]?0:C.fh[i]===C.fa[i]?1:2]++;
      return true;
    });
    const n=list.length;
    $('#rsummary').innerHTML=`<div><small>FİLTRELENEN MAÇ</small><strong>${NF(n)}</strong>${NF(paired)} çift kayıt</div>`+counts.map((c,j)=>`<div><small>${['EV SAHİBİ','BERABERLİK','DEPLASMAN'][j]} · ${NF(c)}</small><strong>${n?royalPct(c/n):'—'}</strong>${n?wilson(c,n).map(royalPct).join(' – '):''}</div>`).join('');
    $('#rGoals').textContent=n?'Ortalama gol '+(goals/n).toFixed(2)+'　 ·　2,5 üst '+royalPct(over/n)+'　 ·　KG var '+royalPct(btts/n):'';
    draw();
  }
  let delay;
  $('#rq').oninput=()=>{clearTimeout(delay);delay=setTimeout(()=>{if(root.contains(input))filter()},180)};
  const input=$('#rq');
  root.querySelectorAll('select,input[type=date]').forEach(e=>e.onchange=filter);
  $('#rrows').onclick=e=>{const row=e.target.closest('[data-match]');if(row)matchModal(+row.dataset.match)};
  $('#prevDesk').onclick=()=>{page--;draw()};$('#nextDesk').onclick=()=>{page++;draw()};
  $('#clearDesk').onclick=()=>oddsDesk(root);
  filter();
}
