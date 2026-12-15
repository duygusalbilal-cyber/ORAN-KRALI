"""Split Bet365 1X2 histories by competition. Requires duckdb, plus supplement.py outputs."""
from pathlib import Path
import sys,json,collections,datetime as dt
folder=Path(sys.argv[1])
sys.path.insert(0,str(folder/'modules'))
import duckdb
matches=json.loads((folder/'timeline.json').read_text())
dest=Path(__file__).resolve().parents[1]/'data'/'tracks'
dest.mkdir(exist_ok=True)
path=str(folder/'timeline.bin')
query=duckdb.connect().execute("""SELECT match_id, epoch(ts_utc::timestamp)::bigint,home,draw,away
FROM read_parquet(?) WHERE bookmaker='Bet365' AND least(home,draw,away)>1
AND home IS NOT NULL AND draw IS NOT NULL AND away IS NOT NULL ORDER BY match_id,ts_utc,seq""",[path])
tracks=collections.defaultdict(dict)
count=0
while batch:=query.fetchmany(25000):
 for mid,sec,h,x,a in batch:
  k=str(mid)
  if k not in matches:continue
  comp,title,kick,home,away,fh,fa=matches[k]
  row=tracks[comp].setdefault(k,[kick,home,away,fh,fa,[]])
  if sec>=int(dt.datetime.fromisoformat(kick).timestamp()):continue
  row[5].append([sec,h,x,a]);count+=1
index=[]
for code,group in sorted(tracks.items()):
 rows=sorted((r for r in group.values() if r[5]),reverse=True)
 index.append([code,matches[next(iter(group))][1],len(rows)])
 (dest/(code+'.json')).write_text(json.dumps(rows,ensure_ascii=False,separators=(',',':')),encoding='utf8')
(dest/'index.json').write_text(json.dumps(index),encoding='utf8')
print(count,sum(x[2] for x in index))
