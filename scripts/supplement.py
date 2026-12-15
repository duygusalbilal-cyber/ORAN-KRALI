"""Rebuild historical supplements from explicitly Bet365-labelled fields. See ARCHIVE.md."""
import csv, io, json, sys, zipfile, re, datetime as dt, collections, hashlib
from pathlib import Path
import build_data as bd
folder=Path(sys.argv[1])
data=Path(bd.DATA)
manifest=json.loads((data/'manifest.json').read_text(encoding='utf8'))
def table(file,name):
 p=folder/file
 stream=zipfile.ZipFile(p).open(name) if zipfile.is_zipfile(p) else p.open('rb')
 return csv.DictReader(io.TextIOWrapper(stream,encoding='utf-8-sig'))
def price(v):
 try:
  x=float(v)
  if 1<x<10000:return x
 except (TypeError,ValueError):pass
def result(x):
 return int(x) if x.isdigit() and int(x)<100 else None
def season(s):
 return s[:4]+'/'+s[-2:] if len(s)==9 else s
groups=collections.defaultdict(dict)
meta={}
stats=collections.Counter()
def add(code,country,league,source,date,s,h,a,ft,op,cl=(None,)*3,ht=('',''),ou=(None,)*4,time=''):
 r=dict.fromkeys(bd.COLS)
 r.update(d=date,s=season(s),t=time,h=h.strip(),a=a.strip(),fh=result(ft[0]),fa=result(ft[1]),hh=result(ht[0]),ha=result(ht[1]))
 for k,v in zip(bd.COLS[9:19],(*op,*cl,*ou)):r[k]=price(v)
 if r['fh'] is None or r['fa'] is None or not r['h'] or not r['a'] or not all(r[k] for k in ('oH','oD','oA')):
  stats['invalid']+=1
  return
 k=bd.key(r)
 if k in groups[code]:
  stats['dup']+=1
  return
 groups[code][k]=r
 meta[code]=(country,league,source)
countries=dict(zip('ARG AUS BRA CON ENG ESP FRA GER INT ITA JPN KOR MEX NED POR SCO UEFA USA WCQ EGY'.split(),'Arjantin Avustralya Brezilya CONMEBOL İngiltere İspanya Fransa Almanya Uluslararası İtalya Japonya Kore Meksika Hollanda Portekiz İskoçya UEFA ABD FIFA Mısır'.split()))
skip=set('ENG-PL ENG-CH ESP-LL GER-BL NED-ED ITA-SA POR-LP SCO-PR FRA-L1'.split())
map_extra={'ARG-PD':'ARG','USA-MLS':'USA','JPN-J1':'JPN','MEX-LMX':'MEX','BRA-SA':'BRA'}
book={r['match_id']:r for r in table('closing.bin','match_closing.csv') if r['bookmaker']=='Bet365'}
first={}
timeline={}
for r in table('matches.bin','matches.csv'):
 mid=r['match_id'];o=book.get(mid)
 if not o:continue
 key=r['comp_key'];day=r['kickoff_utc'][:10]
 first[key]=min(first.get(key,day),day)
 timeline[int(mid)]=[key,r['league_name'],r['kickoff_utc'],r['home_team'],r['away_team'],r['ft_home'],r['ft_away']]
 if key in skip or key in map_extra and day>=(dt.date.fromisoformat(manifest['leagues'][map_extra[key]]['first'])-dt.timedelta(days=2)).isoformat():continue
 def get(prefix):return [o[prefix+'_1x2_'+x] for x in ('home','draw','away')]
 def ou(prefix):return [o[prefix+'_ou_'+x] for x in ('over','under')] if o[prefix+'_ou_line'] and float(o[prefix+'_ou_line'])==2.5 else [None,None]
 add('V-'+key,countries[key.split('-')[0]],r['league_name'],'vig',day,r['season'],r['home_team'],r['away_team'],[r['ft_home'],r['ft_away']],get('open'),get('close'),[r['ht_home'],r['ht_away']],ou('open')+ou('close'),r['kickoff_utc'][11:16])
egypt={r['match_id']:r for r in table('archangel0x01.zip','matches.csv')}
prices=collections.defaultdict(list)
for o in table('archangel0x01.zip','odds_1x2.csv'):
 if o['bookmaker']=='Bet365' and o['quote_time_utc']<egypt[o['match_id']]['kickoff_utc']:
  prices[o['match_id']].append((o['quote_time_utc'],[o[x+'_odds'] for x in ('home','draw','away')]))
for mid,seq in prices.items():
 seq.sort();r=egypt[mid]
 add('V-EGY','Mısır',r['competition'],'egy',r['kickoff_utc'][:10],r['season'],r['home_team'],r['away_team'],[r['home_ft'],r['away_ft']],seq[0][1],seq[-1][1],[r['home_ht'],r['away_ht']],time=r['kickoff_utc'][11:16])
# Restrict overlapping divisions to seasons strictly before either archive.
excluded={'england':'*','scotland':'*','belgium':'*','france':'ligue-1 ligue-2','germany':'bundesliga 2-bundesliga','italy':'serie-a serie-b','greece':'super-league','spain':'laliga laliga2 primera-division segunda-division','portugal':'liga-portugal primeira-liga','turkey':'super-lig','netherlands':'eredivisie'}
bounds={'australia':'AUS-AL','usa':'USA-MLS','argentina':'ARG-PD','mexico':'MEX-LMX','brazil':'BRA-SA','south-korea':'KOR-K1','japan':'JPN-J2'}
lower=set('primera-b primera-b-metropolitana primera-b-nacional primera-c primera-c-metropolitana primera-nacional serie-b serie-c ascenso-mx liga-de-ascenso liga-de-expansion-mx k-league-2 k-league-challenge'.split())
leagues={r['id']:r for r in table('ronaldoaf.zip','leagues.csv')}
for r in table('ronaldoaf.zip','matches.csv'):
 l=leagues[r['liga_id']];country=l['country']
 name,yr=re.split(r'-(?=\d{4}(?:-\d{4})?$)',l['name'],maxsplit=1)
 excl=excluded.get(country,'')
 if excl=='*' or name in excl.split():continue
 d=dt.datetime.fromtimestamp(int(r['timestamp']),dt.timezone.utc)
 if country in bounds and name not in lower and d.date()>=dt.date.fromisoformat(first[bounds[country]])-dt.timedelta(days=2):continue
 if country=='turkey':name='1-lig'
 code='R-'+hashlib.sha1((country+'/'+name).encode()).hexdigest()[:9]
 add(code,{'turkey':'Türkiye','germany':'Almanya','spain':'İspanya','italy':'İtalya','france':'Fransa'}.get(country,country.replace('-',' ').title()),name.replace('-',' ').title(),'snapshot',d.date().isoformat(),yr,r['home'],r['away'],[r['score_h'],r['score_a']],[r[k] for k in ('b_o1','b_oX','b_o2')],time=d.strftime('%H:%M'))
urls={'vig':'archangel0x01/football-odds-movements-2018-2026','egy':'archangel0x01/football-odds-africa-sample','snapshot':'ronaldoaf/football-matches-with-odds-from-oddsportal'}
for code,recs in sorted(groups.items()):
 country,name,src=meta[code]
 info=bd.write_league(code,recs)
 info.update(country=country,name=name,source=src,source_url='https://www.kaggle.com/datasets/'+urls[src],type='supplement')
 manifest['leagues'][code]=info
 stats[src]+=len(recs)
manifest['total_matches']=sum(l['matches'] for l in manifest['leagues'].values())
(data/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=1),encoding='utf8')
print(stats,manifest['total_matches'],len(manifest['leagues']))
(folder/'timeline.json').write_text(json.dumps(timeline),encoding='utf8')
