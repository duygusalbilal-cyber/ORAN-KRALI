import json,collections,pathlib,datetime,hashlib,gzip
from pathlib import Path
data=Path('data')
manifest=json.loads((data/'manifest.json').read_text(encoding='utf8'))
seen={}
duplicate=collections.Counter()
count=0
new=0
for code,l in manifest['leagues'].items():
 p=data/'leagues'/(code+'.json')
 blob=p.read_bytes()
 rows=json.loads(blob)['rows']
 assert l['matches']==len(rows)
 if l.get('type')=='supplement':
  assert hashlib.sha1(blob).hexdigest()[:10]==l['sha']
  assert all(all(v and v>1 for v in row[9:12]) and row[5]!=None and row[6]!=None for row in rows)
  new+=len(rows)
 count+=len(rows)
 for row in rows:
  k=(row[0],row[3].lower(),row[4].lower())
  if k in seen:duplicate[(seen[k],code)]+=1
  seen[k]=code
print('overlap',sum(duplicate.values()),duplicate.most_common(8))
assert count==manifest['total_matches']
print(count,new)
for p in (data/'packs').glob('*.bin'):
 for k,v in json.loads(gzip.decompress(p.read_bytes())).items():
  assert manifest['leagues'][k]['pack']==p.name
  assert json.loads((data/'leagues'/(k+'.json')).read_bytes())==v
matches=points=0
for k,title,n in json.loads((data/'tracks/index.json').read_bytes()):
 rows=json.loads((data/'tracks'/(k+'.json')).read_bytes())
 assert len(rows)==n
 for kick,h,a,fh,fa,seq in rows:
  assert seq and seq[-1][0]<datetime.datetime.fromisoformat(kick).timestamp()
  assert all(x[0]<=y[0] for x,y in zip(seq,seq[1:]))
  matches+=1;points+=len(seq)
print(matches,points)
