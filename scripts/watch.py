from pathlib import Path
import json
import time
from archive_odds import L, LIVE, hist_get, now, ts, open_close

base = Path(LIVE)
target = base / "watch.json"


def run():
    if not L.KEY:
        raise RuntimeError("ODDSPAPI_KEY eksik")
    L.MK.update(json.loads((base / "markets.json").read_text()))
    rows = json.loads((base / "fixtures.json").read_text(encoding="utf8"))["rows"]
    old = json.loads(target.read_text()) if target.exists() else {}
    data = {}
    queue = []
    for r in rows:
        fid = str(r["id"])
        start = ts(r["start"])
        if not start or not start.tzinfo:
            continue
        remaining = (start - now()).total_seconds()
        p = old.get(fid, {})
        if p.get("start") == r["start"]:
            data[fid] = p
        else:
            p = {}
        age = (now() - ts(p.get("checked", r.get("lastAt")) or "2000-01-01T00:00:00Z")).total_seconds()
        interval = 240 if remaining < 3600 else 1200 if remaining < 21600 else 10800
        if -10800 < remaining <= 172800 and not p.get("closed") and (age >= interval or remaining < -60):
            queue.append((0 if 0 < remaining <= 3600 else 1 if remaining < -60 else 2, -age / interval, fid, r["start"]))
    deadline = time.monotonic() + 210
    count = 0
    for _, _, fid, start in sorted(queue)[:36]:
        if time.monotonic() >= deadline:
            break
        at = now()
        if -60 <= (ts(start) - at).total_seconds() <= 0:
            continue
        j, code = hist_get(fid)
        if code in (401, 403, 429):
            print("API", code)
            break
        if code != 200:
            print(fid, code)
            continue
        _, last = open_close(j, start)
        if not last or not all(last.get(k, 0) > 1 for k in ("oH","oD","oA")):
            print(fid, "no prices")
            continue
        point = {c:last[o] for o,c in zip(("oH","oD","oA","oO","oU","kY","kN"),("cH","cD","cA","cO","cU","ckY","ckN")) if o in last}
        stamp = at.strftime("%Y-%m-%dT%H:%M:%SZ")
        history = data.get(fid, {}).get("hist", [])
        prices = [point[k] for k in ("cH","cD","cA")]
        if not history or history[-1][1:] != prices:
            history.append([stamp[5:16], *prices])
        data[fid] = dict(point, start=start, checked=stamp, closed=at > ts(start), hist=history[-24:])
        count += 1
    print("queued", len(queue), "updated", count)
    if data != old:
        target.write_text(json.dumps(data, separators=(",", ":")))


if __name__ == "__main__":
    run()
