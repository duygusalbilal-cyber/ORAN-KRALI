#!/usr/bin/env python3
"""
ORAN KRALI - Gerçek Bet365 açılış + kapanış arşivi (OddsPapi oran geçmişi)

- /historical-odds: biten maçın tüm Bet365 oran geçmişi. Kotadan istek harcamaz (5 sn bekleme kuralı).
  Açılış = geçmişteki ilk oran, kapanış = maç başlamadan önceki son oran.
- Geriye dönük doldurma (bir kez): eşlenen liglerin Ocak 2026'dan beri biten maç listesi /fixtures ile alınır
  (lig başına 1 istek, toplam ~9 istek kotadan düşer).
- Sonuçlar: football-data.co.uk lig verisinden tarih + takım adı eşleşmesiyle (kupalarda sonuç yok, arşive alınmaz).
- Çıktı: data/books/b365r/ (sitede "Bet365 Gerçek" sekmesi), data/live/archive.json (ham arşiv)
"""
import json, os, re, sys, time, datetime, hashlib, unicodedata

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.argv = [sys.argv[0]]  # live_odds modülü --evening bayrağını görmesin
import live_odds as L  # noqa: E402

ROOT = L.ROOT
LIVE = os.path.join(ROOT, "data", "live")
OUT = os.path.join(ROOT, "data", "books", "b365r")
BACKFILL_FROM = "2026-01-01T00:00:00Z"
TIME_BUDGET = 50 * 60       # bir çalıştırmada en fazla 50 dk oran geçmişi çek
HIST_SLEEP = 5.3            # uç nokta kuralı: 5 sn
# OddsPapi turnuvası -> football-data lig kodu (sonuçlar buradan)
LEAGUE_MAP = {"37": "N1", "238": "P1", "7": "CL", "18": "E1", "52": "T1", "17": "E0", "8": "SP1", "54": "SP2", "23": "I1", "35": "D1", "44": "D2", "34": "F1"}
NAMES = {"N1": ("Hollanda", "Eredivisie"), "P1": ("Portekiz", "Liga Portugal"), "CL": ("Avrupa", "UEFA Şampiyonlar Ligi"), "E1": ("İngiltere", "Championship"), "T1": ("Türkiye", "Süper Lig"), "E0": ("İngiltere", "Premier League"), "SP1": ("İspanya", "La Liga"),
         "SP2": ("İspanya", "Segunda"), "I1": ("İtalya", "Serie A"), "D1": ("Almanya", "Bundesliga"),
         "D2": ("Almanya", "2. Bundesliga"), "F1": ("Fransa", "Ligue 1")}
COLS = ["d", "t", "s", "h", "a", "fh", "fa", "hh", "ha", "oH", "oD", "oA", "cH", "cD", "cA", "oO", "oU", "cO", "cU"]


def now():
    return datetime.datetime.now(datetime.timezone.utc)


def ts(s):
    try:
        return datetime.datetime.fromisoformat(str(s).replace("Z", "+00:00"))
    except Exception:
        return None


def hist_get(fid):
    """Oran geçmişi - kota harcamaz."""
    import urllib.request, urllib.error, urllib.parse
    url = f"{L.API}/historical-odds?" + urllib.parse.urlencode({"fixtureId": fid, "bookmakers": L.BOOKMAKER, "apiKey": L.KEY})
    for attempt in range(3):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "oran-krali/1.0", "Accept": "application/json"})
            with urllib.request.urlopen(req, timeout=60) as r:
                body = r.read()
            time.sleep(HIST_SLEEP)
            return json.loads(body), 200
        except urllib.error.HTTPError as e:
            txt = e.read()[:300].decode("utf-8", "replace").replace(L.KEY, "***")
            if e.code == 429 and attempt < 2:
                try:
                    wait = json.loads(txt).get("retryMs", 5000) / 1000
                except Exception:
                    wait = 6
                time.sleep(min(30, wait + 1))
                continue
            time.sleep(HIST_SLEEP)
            return {"error": txt}, e.code
        except Exception as e:
            time.sleep(HIST_SLEEP)
            return {"error": str(e).replace(L.KEY, "***")[:200]}, 0
    return {"error": "retry"}, 429


def open_close(j, start):
    """Yanıttan açılış ve kapanış: {oH..}, {cH..}"""
    books = (j or {}).get("bookmakers") or {}
    if not books and isinstance(j, dict):
        for v in j.values():  # {fixtureId: {...}} biçimi
            if isinstance(v, dict) and v.get("bookmakers"):
                books = v["bookmakers"]
                break
    bo = next((v for k, v in books.items() if k.split("+")[0] == L.BOOKMAKER), None)
    if not bo:
        return None, None
    st = ts(start)
    op, cl = {}, {}
    for mid, m in (bo.get("markets") or {}).items():
        f = L.MK.get(str(mid))
        if not f:
            continue
        for oid, o in (m.get("outcomes") or {}).items():
            k = f.get(str(oid))
            if not k or k in op:
                continue
            snaps = (o.get("players") or {}).get("0")
            if isinstance(snaps, dict):
                snaps = [snaps]
            if not isinstance(snaps, list):
                continue
            pre = []
            for x in snaps:
                if not isinstance(x, dict) or x.get("active") is False or not x.get("price"):
                    continue
                at = ts(x.get("createdAt"))
                if st and at and st.tzinfo and at.tzinfo and at <= st:
                    pre.append((at, x))
            if not pre:
                continue
            pre = [x for _, x in sorted(pre, key=lambda pair: pair[0])]
            try:
                op[k] = round(float(pre[0]["price"]), 2)
                cl[k] = round(float(pre[-1]["price"]), 2)
            except (TypeError, ValueError):
                pass
    return op, cl


STOP = {"fc", "sk", "afc", "cf", "ac", "sc", "ssc", "as", "us", "calcio", "club", "de", "cd", "rcd", "ud", "sd", "the",
        "istanbul", "1907", "1905", "1903", "fk", "jk", "as", "sv", "vfl", "vfb", "tsg", "1899", "1846", "04", "05", "bc", "rc",
        "ogc", "stade", "olympique", "hotspur", "albion", "and", "town", "athletic", "hove", "wanderers", "a.s.", "spor", "kulubu"}
ALIAS = {"nottm": "nottingham", "nott'm": "nottingham", "wolves": "wolverhampton", "man": "manchester", "utd": "united",
         "qpr": "queens", "sheffield": "sheffield", "ath": "athletic", "sociedad": "sociedad", "m'gladbach": "monchengladbach",
         "gladbach": "monchengladbach", "fenerbahce": "fenerbahce", "besiktas": "besiktas", "inter": "inter", "milan": "milan"}


def toks(name):
    s = unicodedata.normalize("NFKD", str(name).lower().replace("ı", "i")).encode("ascii", "ignore").decode()
    out = []
    for t in re.split(r"[^a-z0-9']+", s):
        t = ALIAS.get(t, t).replace("'", "")
        if t and t not in STOP and len(t) >= 2:
            out.append(t)
    return out or [re.sub(r"[^a-z0-9]", "", s)]


TEAM_NAMES = {
    "Istanbul Basaksehir": "Buyuksehyr", "Sheffield Wednesday": "Sheffield Weds",
    "RC Deportivo de A Coruna": "La Coruna", "Sporting Gijon": "Sp Gijon",
    "1. FC Cologne": "FC Koln", "1 FC Nuremberg": "Nurnberg",
    "SC Preussen 06 Munster": "Preußen Münster",
    "FC St. Pauli": "St Pauli", "Paris Saint-Germain": "Paris SG",
    "Stade Rennais FC": "Rennes", "Le Havre AC": "Le Havre", "Le Mans FC": "Le Mans",
    "Fortuna Sittard": "For Sittard", "SC Braga": "Sp Braga",
    "Sporting Lisbon": "Sp Lisbon", "Sporting CP": "Sp Lisbon",
    "RC Celta Fortuna": "Celta B",
}


def same_team(a, b):
    if not a or not b:
        return False
    if a in TEAM_NAMES:
        return TEAM_NAMES[a] == b or a == b
    if a == b:
        return True
    A, B = toks(a), toks(b)
    short, long_ = (A, B) if len(A) <= len(B) else (B, A)
    hit = sum(1 for t in short if any(u.startswith(t[:5]) or t.startswith(u[:5]) for u in long_ if min(len(t), len(u)) >= 3))
    return hit >= max(1, len(short) - (1 if len(short) >= 3 else 0))


FDO_KEY = os.environ.get("FOOTBALL_DATA_ORG_KEY", "").strip()


def load_results_fdo(comp="CL"):
    """football-data.org (ücretsiz plan) - Şampiyonlar Ligi skorları. Anahtar yoksa boş döner."""
    import urllib.request
    by = {}
    if not FDO_KEY:
        return by
    for season in (now().year - 1, now().year):
        try:
            req = urllib.request.Request(f"https://api.football-data.org/v4/competitions/{comp}/matches?season={season}&status=FINISHED",
                                         headers={"X-Auth-Token": FDO_KEY, "User-Agent": "oran-krali/1.0"})
            with urllib.request.urlopen(req, timeout=60) as r:
                j = json.loads(r.read())
        except Exception as e:
            print("football-data.org hata:", str(e).replace(FDO_KEY, "***")[:120])
            continue
        for m in j.get("matches", []):
            sc = m.get("score") or {}
            ft, ht = sc.get("fullTime") or {}, sc.get("halfTime") or {}
            if ft.get("home") is None:
                continue
            d = (m.get("utcDate") or "")[:10]
            ht_, at_ = m.get("homeTeam") or {}, m.get("awayTeam") or {}
            by.setdefault(d, []).append({"d": d, "h": ht_.get("name") or ht_.get("shortName"), "a": at_.get("name") or at_.get("shortName"),
                                         "h2": ht_.get("shortName") or "", "a2": at_.get("shortName") or "",
                                         "fh": ft.get("home"), "fa": ft.get("away"), "hh": ht.get("home"), "ha": ht.get("away")})
        time.sleep(7)  # ücretsiz plan: dakikada 10 istek
    return by


def load_results(code):
    if code == "CL":
        return load_results_fdo("CL")
    p = os.path.join(ROOT, "data", "leagues", f"{code}.json")
    if not os.path.exists(p):
        return {}
    j = json.load(open(p, encoding="utf-8"))
    ci = {c: i for i, c in enumerate(j["cols"])}
    by = {}
    for r in j["rows"]:
        d = r[ci["d"]]
        if d and d >= "2025-12-01":
            by.setdefault(d, []).append({k: r[ci[k]] for k in ("d", "h", "a", "fh", "fa", "hh", "ha") if k in ci})
    return by


def find_result(rec, res_by_date):
    st = ts(rec["start"])
    if not st:
        return None
    for dd in (0, -1, 1):
        d = (st + datetime.timedelta(days=dd)).strftime("%Y-%m-%d")
        for r in res_by_date.get(d, []):
            if (same_team(rec["h"], r["h"]) or (r.get("h2") and same_team(rec["h"], r["h2"]))) and \
                    (same_team(rec["a"], r["a"]) or (r.get("a2") and same_team(rec["a"], r["a2"]))):
                return r
    return None


def season_of(d):
    y, m = int(d[:4]), int(d[5:7])
    y0 = y if m >= 7 else y - 1
    return f"{y0}/{(y0 + 1) % 100:02d}"


# Only accept unambiguous country + competition pairs from the football catalog.
COMPETITIONS = {
    "B1": ("belgium", "pro league", "first division a", "jupiler pro league"),
    "G1": ("greece", "super league", "super league 1"),
    "I2": ("italy", "serie b"), "F2": ("france", "ligue 2"),
    "E2": ("england", "league one"), "E3": ("england", "league two"),
    "SC0": ("scotland", "premiership"), "AUT": ("austria", "bundesliga"),
    "POL": ("poland", "ekstraklasa"), "DNK": ("denmark", "superliga", "superligaen"),
    "SWZ": ("switzerland", "super league"), "ROU": ("romania", "superliga", "liga i", "liga 1"),
}


def discover(tours):
    found = {}
    for code, (country, *names) in COMPETITIONS.items():
        ids = {str(t["tournamentId"]) for t in tours if isinstance(t, dict)
               and t.get("tournamentId") and (t.get("categoryName") or "").strip().lower() == country
               and (t.get("tournamentName") or "").strip().lower() in names}
        if len(ids) == 1:
            tid = ids.pop()
            if tid not in LEAGUE_MAP:
                found[tid] = code
    return found


def main():
    os.makedirs(OUT, exist_ok=True)
    # Kota: canlı işin sayacı (state.json) okunur ama YAZILMAZ; bu işin harcadığı istekler archive.json'da tutulur
    sp = os.path.join(LIVE, "state.json")
    st_live = json.load(open(sp, encoding="utf-8")) if os.path.exists(sp) else {}
    month = now().strftime("%Y-%m")
    ap = os.path.join(LIVE, "archive.json")
    arc = json.load(open(ap, encoding="utf-8")) if os.path.exists(ap) else {"queue": {}, "done": {}, "backfilled": []}
    arc.setdefault("calls", {})
    used = lambda: (st_live.get("calls_month", 0) if st_live.get("month") == month else 0) + arc["calls"].get(month, 0)
    if os.path.exists(os.path.join(LIVE, "markets.json")):
        L.MK.update(json.load(open(os.path.join(LIVE, "markets.json"), encoding="utf-8")))
    msgs = []
    if not L.KEY:
        print("ODDSPAPI_KEY yok - atlandı")
        return
    if not L.MK:
        print("markets.json yok (önce live_odds.py çalışmalı) - atlandı")
        return

    catalog = arc.setdefault("catalog", {})
    sport = st_live.get("sportId")
    if sport and arc.get("catalog_month") != month and used() + 10 <= L.MONTHLY_CAP:
        L.calls = 0
        tours, status = L.get("tournaments", sportId=sport)
        arc["calls"][month] = arc["calls"].get(month, 0) + L.calls
        if status == 200 and L.as_list(tours):
            for tid, code in discover(L.as_list(tours)).items():
                if code not in catalog.values():
                    catalog.setdefault(tid, code)
            arc["catalog_month"] = month
        msgs.append(f"Turnuva listesi {status}: {catalog}")
    with open(os.path.join(ROOT, "data", "manifest.json"), encoding="utf-8") as source:
        leagues = json.load(source)["leagues"]
    for tid, code in catalog.items():
        if code in COMPETITIONS and code in leagues and tid not in LEAGUE_MAP:
            LEAGUE_MAP[tid] = code
            NAMES[code] = (leagues[code]["country"], leagues[code]["name"])

    # 1) Geriye dönük: eşlenen liglerin biten maçları (lig başına 1 istek, bir kez)
    for tid, code in LEAGUE_MAP.items():
        if code == "CL" and not FDO_KEY:
            continue  # skor kaynağı yokken CL maçlarını kuyruğa alma
        if tid in arc["backfilled"] or used() + 10 > L.MONTHLY_CAP:
            continue
        if len(arc["queue"]) >= 500:
            break
        L.calls = 0
        j, codeh = L.get("fixtures", tournamentId=tid, statusId=2, **{"from": BACKFILL_FROM})
        arc["calls"][month] = arc["calls"].get(month, 0) + L.calls
        n = 0
        for fx in L.as_list(j):
            if not isinstance(fx, dict) or fx.get("statusId", 2) != 2:
                continue
            fid = fx.get("fixtureId")
            if fid and fid not in arc["done"] and fid not in arc["queue"]:
                arc["queue"][fid] = {"start": fx.get("startTime"), "h": fx.get("participant1Name"), "a": fx.get("participant2Name"), "tid": tid}
                n += 1
        if codeh == 200:
            arc["backfilled"].append(tid)
        msgs.append(f"geri doldurma {code}: {codeh}, {n} maç kuyruğa")

    # 2) Takip edilen maçlardan bitenler (eşlenen liglerde)
    fp = os.path.join(LIVE, "fixtures.json")
    if os.path.exists(fp):
        for r in json.load(open(fp, encoding="utf-8")).get("rows", []):
            t0 = ts(r.get("start"))
            if t0 and t0 < now() - datetime.timedelta(hours=3) and r["id"] not in arc["done"] and r["id"] not in arc["queue"]:
                arc["queue"][r["id"]] = {"start": r["start"], "h": r["h"], "a": r["a"], "tid": r.get("tid"), "live": True}

    # 3) Kuyruk: oran geçmişi (kota harcamaz), zaman bütçesi kadar
    t_end = time.time() + TIME_BUDGET
    got = fail = 0
    for fid in sorted(arc["queue"], key=lambda k: (0 if arc["queue"][k].get("live") else 1, arc["queue"][k].get("start") or "")):
        if time.time() > t_end:
            break
        q = arc["queue"][fid]
        t0 = ts(q.get("start"))
        if not t0 or t0 > now() - datetime.timedelta(hours=3):
            continue
        j, code = hist_get(fid)
        if code != 200:
            q["err"] = q.get("err", 0) + 1
            fail += 1
            if q["err"] >= 3:
                arc["done"][fid] = {**q, "skip": str(code)}
                del arc["queue"][fid]
            continue
        op, cl = open_close(j, q["start"])
        rec = {**q}
        if op and op.get("oH") and op.get("oD") and op.get("oA"):
            rec.update({k: op.get(k) for k in ("oH", "oD", "oA", "oO", "oU")})
            rec.update({"c" + k[1:]: cl.get(k) for k in ("oH", "oD", "oA", "oO", "oU")})
            got += 1
        else:
            rec["skip"] = "bet365 yok"
        arc["done"][fid] = rec
        del arc["queue"][fid]
    msgs.append(f"oran geçmişi: {got} maç, {fail} hata, kuyrukta {len(arc['queue'])}")
    json.dump(arc, open(ap, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))

    # 3b) Listede takip edilen (canlı) maçlar için gerçek açılış/kapanış: sitede kartlardaki oranların yerine geçer
    tracked = set()
    if os.path.exists(fp):
        tracked = {r["id"] for r in json.load(open(fp, encoding="utf-8")).get("rows", []) if r.get("id")}
    true = {fid: {k: r.get(k) for k in ("oH", "oD", "oA", "oO", "oU", "cH", "cD", "cA", "cO", "cU")}
            for fid, r in arc["done"].items() if fid in tracked and r.get("oH")}
    json.dump({"generated_at": now().strftime("%Y-%m-%dT%H:%M:%SZ"), "rows": true},
              open(os.path.join(LIVE, "true_odds.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    msgs.append(f"listedeki {len(true)} biten maçın gerçek açılış/kapanışı yazıldı")

    rebuild(arc, got, msgs)


def coverage(rows):
    def pct(*keys):
        return round(100 * sum(all(r.get(k) is not None for k in keys) for r in rows) / len(rows), 1)
    return {"n": len(rows), "pre1x2": pct("oH", "oD", "oA"), "close1x2": pct("cH", "cD", "cA"),
            "ht": pct("hh", "ha"), "ft": pct("fh", "fa"), "ou": pct("oO", "oU"), "closeOU": pct("cO", "cU")}


def rebuild(arc, got, msgs):
    ap = os.path.join(LIVE, "archive.json")
    # 4) Sonuçları eşle ve "Bet365 Gerçek" veri setini yaz
    res = {code: load_results(code) for code in set(LEAGUE_MAP.values())}
    by_lg, matched, unmatched = {}, 0, 0
    for fid, r in arc["done"].items():
        if r.get("skip") or not all(r.get(k) for k in ("oH", "oD", "oA", "cH", "cD", "cA")):
            continue
        code = LEAGUE_MAP.get(str(r.get("tid")))
        if not code:
            continue
        fr = find_result(r, res.get(code, {}))
        if not fr or fr.get("fh") is None or fr.get("fa") is None:
            unmatched += 1
            continue
        matched += 1
        d = fr["d"]
        row = {"d": d, "t": (r["start"] or "")[11:16], "s": season_of(d), "h": fr["h"], "a": fr["a"],
               "fh": fr.get("fh"), "fa": fr.get("fa"), "hh": fr.get("hh"), "ha": fr.get("ha")}
        row.update({k: r.get(k) for k in ("oH", "oD", "oA", "cH", "cD", "cA", "oO", "oU", "cO", "cU")})
        by_lg.setdefault(code, []).append(row)
    os.makedirs(os.path.join(OUT, "leagues"), exist_ok=True)
    man = {"leagues": {}, "book": "b365r", "book_name": "Bet365 Gerçek (OddsPapi)", "cols": COLS, "schema": 3}
    for code, rows in by_lg.items():
        rows.sort(key=lambda x: (x["d"], x["h"]))
        p = os.path.join(OUT, "leagues", f"{code}.json")
        json.dump({"code": code, "cols": COLS, "rows": [[x[c] for c in COLS] for x in rows]}, open(p, "w", encoding="utf-8"),
                  ensure_ascii=False, separators=(",", ":"))
        n = len(rows)
        cov = coverage(rows)
        seasons = {}
        for x in rows:
            seasons.setdefault(x["s"], []).append(x)
        country, name = NAMES.get(code, ("", code))
        man["leagues"][code] = {"matches": n, "first": rows[0]["d"], "last": rows[-1]["d"], "coverage": cov,
                                "seasons": {s: coverage(v) for s, v in sorted(seasons.items())},
                                "country": country, "name": name, "source": "OddsPapi oran geçmişi + football-data sonuçları",
                                "source_url": "https://oddspapi.io", "type": "main", "bytes": os.path.getsize(p),
                                "sha": hashlib.sha1(open(p, "rb").read()).hexdigest()[:10]}
    stamp = now().strftime("%Y-%m-%dT%H:%M:%SZ")
    man.update(generated_at=stamp, total_matches=sum(v["matches"] for v in man["leagues"].values()),
               last_run={"added": got, "dup": 0, "files": len(by_lg), "skipped_no_b365": unmatched, "queue": len(arc["queue"])},
               field_notes={"oH/oD/oA": "Bet365 GERÇEK açılış: OddsPapi oran geçmişindeki ilk oran.",
                            "cH/cD/cA": "Bet365 kapanış: maç başlamadan önceki son oran.",
                            "fh/fa/hh/ha": "Skorlar football-data.co.uk'tan tarih + takım adı eşleşmesiyle."})
    json.dump(man, open(os.path.join(OUT, "manifest.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    msgs.append(f"arşiv: {matched} maç sonuçla eşleşti, {unmatched} eşleşmedi")
    arc["status"] = {"at": stamp, "msg": " | ".join(msgs), "queue": len(arc["queue"]), "done": len(arc["done"]), "dataset": man["total_matches"]}
    json.dump(arc, open(ap, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(" | ".join(msgs))


if __name__ == "__main__":
    main()
