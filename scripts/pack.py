"""Create compressed optional transport for the static supplementary leagues."""
from pathlib import Path
import json,gzip,hashlib
root=Path(__file__).resolve().parents[1]/'data'
dest=root/'packs'
dest.mkdir(exist_ok=True)
m=json.loads((root/'manifest.json').read_text(encoding='utf8'))
groups=[{} for i in range(8)]
sizes=[0]*8
for k,l in sorted(m['leagues'].items(),key=lambda p:-p[1]['bytes']):
 if l.get('type')!='supplement':continue
 i=sizes.index(min(sizes))
 groups[i][k]=json.loads((root/'leagues'/(k+'.json')).read_text(encoding='utf8'))
 sizes[i]+=l['bytes']
for i,group in enumerate(groups):
 buf=gzip.compress(json.dumps(group,ensure_ascii=False,separators=(',',':')).encode(),compresslevel=6,mtime=0)
 name=str(i)+'-'+hashlib.sha256(buf).hexdigest()[:10]+'.bin'
 (dest/name).write_bytes(buf)
 for code in group:m['leagues'][code]['pack']=name
(root/'manifest.json').write_text(json.dumps(m,ensure_ascii=False,indent=1),encoding='utf8')
