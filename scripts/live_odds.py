#!/usr/bin/env python3
"""
ORAN KRALI - OddsPapi'den yaklaşan maçlar + güncel Bet365 oranları (kupalar dahil)

- API anahtarı yalnızca GitHub secret'tan (ODDSPAPI_KEY ortam değişkeni) okunur; hiçbir dosyaya/loga yazılmaz.
- Ücretsiz plan: ayda 250 istek. Bu script günde ~6 istek harcar ve aylık sayaçla 235'te durur.
- Çıktı: data/live/fixtures.json (frontend bunu "güncel" maçlar olarak gösterir), data/live/state.json (sayaç, önbellek, durum)
- Sadece standart kütüphane.
"""
import json, os, re, sys, time, datetime, urllib.request, urllib.error, urllib.parse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "data", "live")
API = "https://api.oddspapi.io/v4"
KEY = os.environ.get("ODDSPAPI_KEY", "").strip()
BOOKMAKER = "bet365"
MONTHLY_CAP = 235          # 250'lik ücretsiz kotadan güvenlik payı
MAX_TOURNAMENTS = 25       # sabah: 5 istek x 5 turnuva
EVENING_MAX_CALLS = 1      # akşam: 1 istek (en yakın 5 turnuvanın kapanışa yakın oranı)
NEAR = "--near" in sys.argv
EVENING = NEAR or "--evening" in sys.argv
PER_CALL = 5

# Öncelik: (kategori, turnuva adı) için anahtar kelimeler. İlk eşleşen daha önce alınır.
PRIORITY = [
    ("turk", "super lig"), ("turk", "süper lig"), ("turk", "cup"), ("turk", "kupa"), ("turk", "1. lig"), ("turk", "1.lig"),
    ("international clubs", "uefa champions league"), ("international clubs", "uefa europa league"), ("international clubs", "uefa conference league"),
    ("england", "premier league"), ("spain", "laliga"), ("spain", "la liga"), ("italy", "serie a"), ("germany", "bundesliga"),
    ("france", "ligue 1"), ("england", "fa cup"), ("england", "efl cup"), ("spain", "copa del rey"), ("germany", "dfb pokal"),
    ("italy", "coppa italia"), ("france", "coupe de france"), ("netherlands", "eredivisie"), ("netherlands", "knvb"),
    ("portugal", "liga portugal"), ("portugal", "primeira"), ("england", "championship"), ("belgium", "pro league"),
    ("scotland", "premiership"), ("germany", "2. bundesliga"), ("italy", "serie b"), ("spain", "laliga 2"), ("france", "ligue 2"),
    ("greece", "super league"), ("brazil", "serie a"), ("argentina", "liga profesional"), ("usa", "mls"),
]

calls = 0


def now():
    return datetime.datetime.now(datetime.timezone.utc)


def get(path, **params):
    """Tek API çağrısı. Anahtar asla dönmez/loglanmaz."""
    global calls
    params["apiKey"] = KEY
    url = f"{API}/{path}?{urllib.parse.urlencode(params)}"
    for attempt in range(3):
        calls += 1
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "oran-krali/1.0", "Accept": "application/json"})
            with urllib.request.urlopen(req, timeout=60) as r:
                body = r.read()
            time.sleep(1.2)  # uç nokta başına 1 sn bekleme kuralı
            return json.loads(body), 200
        except urllib.error.HTTPError as e:
            txt = e.read()[:400].decode("utf-8", "replace").replace(KEY, "***")
            if e.code == 429 and attempt < 2:
                try:
                    wait = json.loads(txt).get("retryMs", 2000) / 1000
                except Exception:
                    wait = 2
                time.sleep(min(10, wait + 0.5))
                continue
            return {"error": txt}, e.code
        except Exception as e:
            return {"error": str(e).replace(KEY, "***")[:200]}, 0
    return {"error": "retry"}, 429


def as_list(j):
    if isinstance(j, list):
        return j
    if isinstance(j, dict):
        for k in ("data", "fixtures", "tournaments", "participants", "sports", "items"):
            if isinstance(j.get(k), list):
                return j[k]
        if "fixtureId" in j:
            return [j]
        vals = list(j.values())
        if vals and all(isinstance(v, dict) for v in vals):
            return vals
    return []


def name_of(p):
    for k in ("participantName", "name", "shortName", "participantShortName"):
        if isinstance(p.get(k), str) and p[k]:
            return p[k]
    for k, v in p.items():
        if "name" in k.lower() and isinstance(v, str) and v:
            return v
    return None


def price(players):
    if not isinstance(players, dict):
        return None
    p = players.get("0") or next(iter(players.values()), None)
    if isinstance(p, list):
        p = p[-1] if p else None
    if not isinstance(p, dict) or p.get("active") is False:
        return None
    try:
        x = float(p.get("price"))
        return round(x, 2) if 1.0 < x < 1000 else None
    except (TypeError, ValueError):
        return None


MK = {}  # marketId -> (alan_adı, {outcomeId: alan})


def build_market_map(markets):
    """/v4/markets yanıtından ihtiyacımız olan pazarları seç: MS 1X2, 2.5 Ü/A, KG, İY 1X2, İY 0.5/1.5 Ü/A."""
    out = {}
    for m in markets:
        if not isinstance(m, dict) or m.get("sportId", 10) != 10:
            continue
        name, mtype = str(m.get("marketName", "")).lower(), str(m.get("marketType", "")).lower()
        per, hc = str(m.get("period", "")).lower().replace(" ", ""), m.get("handicap")
        try:
            hc = float(hc)
        except (TypeError, ValueError):
            hc = None
        oc = {}
        for o in m.get("outcomes") or []:
            if isinstance(o, dict):
                oc[str(o.get("outcomeId"))] = str(o.get("outcomeName", "")).lower()
        full = per in ("fulltime", "ft", "regulartime", "")
        half = "1st" in per or "first" in per or per in ("1h", "ht", "halftime")
        tgt = None
        if mtype == "1x2" and full and ("result" in name or "1x2" in name):
            tgt = {"1": "oH", "x": "oD", "2": "oA"}
        elif mtype == "1x2" and half:
            tgt = {"1": "iH", "x": "iD", "2": "iA"}
        elif "both teams to score" in name and full:
            tgt = {"yes": "kY", "no": "kN"}
        elif "over under" in name or mtype == "totals":
            if "team" in name or "corner" in name or "card" in name:
                continue
            if full and hc == 2.5:
                tgt = {"over": "oO", "under": "oU"}
            elif half and hc == 0.5:
                tgt = {"over": "i05O", "under": "i05U"}
            elif half and hc == 1.5:
                tgt = {"over": "i15O", "under": "i15U"}
        if tgt:
            fields = {oid: tgt[n] for oid, n in oc.items() if n in tgt}
            if fields:
                out[str(m.get("marketId"))] = fields
    return out


def extract(bo):
    if MK:
        out = {}
        for mid, m in ((bo or {}).get("markets") or {}).items():
            f = MK.get(str(mid))
            if not f:
                continue
            for oid, o in (m.get("outcomes") or {}).items():
                k = f.get(str(oid))
                if k and k not in out:
                    out[k] = price(o.get("players"))
        return out
    return extract_fallback(bo)


def extract_fallback(bo):
    """bookmakerOdds[bet365] -> {oH,oD,oA,oO,oU}"""
    out = {}
    mk = (bo or {}).get("markets") or {}
    m101 = mk.get("101") or {}
    oc = m101.get("outcomes") or {}
    for oid, k in (("101", "oH"), ("102", "oD"), ("103", "oA")):
        out[k] = price((oc.get(oid) or {}).get("players"))
    for mid, m in mk.items():
        mlab = str(m.get("bookmakerMarketId", "")).lower()
        for o in (m.get("outcomes") or {}).values():
            for pl in (o.get("players") or {}).values():
                pl = pl[-1] if isinstance(pl, list) and pl else pl
                lab = str((pl or {}).get("bookmakerOutcomeId", "")).lower().replace(" ", "")
                if "2.5" not in lab and not ("2.5" in mlab and ("total" in mlab or "goal" in mlab)):
                    continue
                if any(x in lab for x in ("corner", "card", "1st", "half", "team")):
                    continue
                if "over" in lab or lab.startswith("o"):
                    out.setdefault("oO", price(o.get("players")))
                elif "under" in lab or lab.startswith("u"):
                    out.setdefault("oU", price(o.get("players")))
    return out


def market_sample(bo, limit=60):
    """İnceleme için: pazar/sonuç kimlikleri ve etiketleri (oran değil)."""
    res = []
    for mid, m in ((bo or {}).get("markets") or {}).items():
        for oid, o in (m.get("outcomes") or {}).items():
            pl = next(iter((o.get("players") or {}).values()), {})
            pl = pl[-1] if isinstance(pl, list) and pl else pl
            res.append(f"{mid}/{oid}: {(pl or {}).get('bookmakerOutcomeId')} | {str(m.get('bookmakerMarketId', ''))[:40]}")
            if len(res) >= limit:
                return res
    return res


def main():
    os.makedirs(OUT, exist_ok=True)
    sp = os.path.join(OUT, "state.json")
    st = json.load(open(sp, encoding="utf-8")) if os.path.exists(sp) else {}
    month = now().strftime("%Y-%m")
    if st.get("month") != month:
        st["month"], st["calls_month"] = month, 0
    st["last_run"] = now().strftime("%Y-%m-%dT%H:%M:%SZ")
    st.setdefault("log", [])

    def save(status):
        st["status"] = status
        st["calls_month"] = st.get("calls_month", 0) + calls
        st["log"] = (st["log"] + [{"at": st["last_run"], "status": status, "calls": calls}])[-40:]
        json.dump(st, open(sp, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        print(status, "| bu çalıştırma:", calls, "istek | bu ay:", st["calls_month"])

    if not KEY:
        save("ODDSPAPI_KEY secret'ı tanımlı değil - atlandı")
        return
    ap = os.path.join(OUT, "archive.json")   # arşiv işinin harcadığı istekler de kotaya sayılır
    arc_calls = (json.load(open(ap, encoding="utf-8")).get("calls", {}).get(month, 0)) if os.path.exists(ap) else 0
    import calendar
    today = now().date()
    days = calendar.monthrange(today.year, today.month)[1] - today.day
    available = MONTHLY_CAP - st.get("calls_month", 0) - arc_calls
    if NEAR:
        if not st.get("sportId") or available <= 4 * days + (4 if now().hour < 15 else 0):
            return
        if st.get("near_day") != str(today):
            st.update(near_day=str(today), near_count=0)
        if st["near_count"] >= min(3, max(1, available // (days + 1) - 4)):
            return
    elif available < (1 if EVENING else 7):
        print("Kota koruması")
        return

    # 1) Futbol sportId (bir kez)
    if not st.get("sportId"):
        j, code = get("sports")
        sid = None
        for s in as_list(j):
            n = (s.get("sportName") or s.get("slug") or "").lower()
            if n in ("soccer", "football") or "soccer" in n:
                sid = s.get("sportId")
                break
        st["sportId"] = sid or 10
    sport = st["sportId"]

    # 2) Takım adları (haftada bir, sadece sabah)
    pcache = os.path.join(OUT, "participants.json")
    names = json.load(open(pcache, encoding="utf-8")) if os.path.exists(pcache) else {}
    if not EVENING and (not names or (now() - datetime.datetime.fromisoformat(st.get("participants_at", "2000-01-01T00:00:00+00:00"))).days >= 7):
        j, code = get("participants", sportId=sport)
        got = {}
        if isinstance(j, dict) and not as_list(j):
            for k, v in j.items():   # {id: name} biçimi
                if isinstance(v, str):
                    got[str(k)] = v
                elif isinstance(v, dict) and name_of(v):
                    got[str(v.get("participantId", k))] = name_of(v)
        for p in as_list(j):
            if isinstance(p, dict) and p.get("participantId") is not None and name_of(p):
                got[str(p["participantId"])] = name_of(p)
        if got:
            names = got
            json.dump(names, open(pcache, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
            st["participants_at"] = now().isoformat()
        st["participants_status"] = f"{code}: {len(got)} takım"

    # 2b) Pazar kimlikleri (bir kez, önbellekte)
    mcache = os.path.join(OUT, "markets.json")
    if os.path.exists(mcache):
        MK.update(json.load(open(mcache, encoding="utf-8")))
    else:
        j, code = get("markets")
        got = build_market_map(as_list(j))
        if got:
            MK.update(got)
            json.dump(got, open(mcache, "w", encoding="utf-8"), ensure_ascii=False, indent=0)
        st["markets_status"] = f"{code}: {len(got)} pazar eşlendi"

    # 3) Turnuvalar (sabah çalışmasında yenilenir, akşam önbellekten)
    fpath = os.path.join(OUT, "fixtures.json")
    prev = json.load(open(fpath, encoding="utf-8")) if os.path.exists(fpath) else {"rows": []}
    prev_rows = {r["id"]: r for r in prev.get("rows", []) if r.get("id")}
    if EVENING:
        # Sadece önümüzdeki 8 saatte maçı olan turnuvalar: kapanışa yakın son oranı yakalamak için
        soon = now() + datetime.timedelta(minutes=25 if NEAR else 480)
        tids = []
        for r in prev_rows.values():
            try:
                t0 = datetime.datetime.fromisoformat(r["start"].replace("Z", "+00:00"))
            except Exception:
                continue
            if now() < t0 <= soon and r.get("tid") and r["tid"] not in tids:
                if NEAR and r.get("lastAt") and (now() - datetime.datetime.fromisoformat(r["lastAt"].replace("Z","+00:00"))).total_seconds() < 480:
                    continue
                tids.append(r["tid"])
        tinfo = {str(t["tournamentId"]): t for t in st.get("chosen", []) if str(t["tournamentId"]) in tids}
        ids = [k for k in tids if k in tinfo][:EVENING_MAX_CALLS * PER_CALL]
        if NEAR:
            if not ids:
                return
            st["near_count"] += 1
        if not ids:
            save("Akşam: önümüzdeki 8 saatte maç yok - istek harcanmadı")
            return
    elif st.get("chosen") and today.weekday() != 0:
        tinfo = {str(t["tournamentId"]): t for t in st["chosen"]}
        ids = list(tinfo)
    else:
        j, code = get("tournaments", sportId=sport)
        tours = [t for t in as_list(j) if isinstance(t, dict)]
        if not tours:
            save(f"Turnuva listesi alınamadı ({code}): {str(j)[:200]}")
            return
        BAD = re.compile(r"amateur|women|kadın|u1\d|u2\d|youth|reserve|premier league cup|premier league 2|primavera|serie c|serie d|futsal|esoccer|virtual|friendly|afc |caf |concacaf|copa libertadores|copa sudamericana", re.I)
        active = [t for t in tours if (t.get("upcomingFixtures") or 0) + (t.get("futureFixtures") or 0) > 0
                  and not BAD.search(f"{t.get('categoryName', '')} {t.get('tournamentName', '')}")]

        def rank(t):
            c, n = (t.get("categoryName") or "").lower(), (t.get("tournamentName") or "").lower()
            for i, (pc, pn) in enumerate(PRIORITY):
                if pc in c and pn in n:
                    return (i, -(t.get("upcomingFixtures") or 0))
            return (999, -(t.get("upcomingFixtures") or 0) * 3 - (t.get("futureFixtures") or 0))
        active.sort(key=rank)
        chosen = active[:MAX_TOURNAMENTS]
        st["chosen"] = [{"tournamentId": t["tournamentId"], "categoryName": t.get("categoryName", ""), "tournamentName": t.get("tournamentName", "")} for t in chosen]
        tinfo = {str(t["tournamentId"]): t for t in chosen}
        ids = list(tinfo)

    if not EVENING and ids:
        # Rotate batches across days while reserving evening and kickoff requests.
        limit = min(5, max(1, available // (days + 1) - 2 - calls))
        offset = today.toordinal() * PER_CALL % len(ids)
        ids = (ids[offset:] + ids[:offset])[:limit * PER_CALL]
    # 4) Oranlar: 5'er turnuva → anlık görüntü
    snap, errors = {}, []
    stamp = now().strftime("%Y-%m-%dT%H:%M:%SZ")
    for i in range(0, len(ids), PER_CALL):
        batch = ids[i:i + PER_CALL]
        j, code = get("odds-by-tournaments", tournamentIds=",".join(batch), bookmaker=BOOKMAKER)
        if code != 200:
            errors.append(f"{code}: {str(j)[:160]}")
            continue
        for fx in as_list(j):
            if not isinstance(fx, dict):
                continue
            bo = (fx.get("bookmakerOdds") or {}).get(BOOKMAKER)
            if not bo or bo.get("suspended"):
                continue
            od = extract(bo)
            if not (od.get("oH") and od.get("oD") and od.get("oA")):
                continue
            t = tinfo.get(str(fx.get("tournamentId")), {})
            h = fx.get("participant1Name") or names.get(str(fx.get("participant1Id"))) or f"Takım #{fx.get('participant1Id')}"
            a = fx.get("participant2Name") or names.get(str(fx.get("participant2Id"))) or f"Takım #{fx.get('participant2Id')}"
            snap[fx.get("fixtureId")] = {"start": fx.get("startTime") or "", "h": h, "a": a, "tid": str(fx.get("tournamentId")),
                                         "cat": t.get("categoryName", ""), "tour": t.get("tournamentName", ""), "od": od}

    # 5) Birleştir: açılış = ilk görülen oran (asla değişmez), kapanış = maç başlamadan önceki son oran
    OPEN = ("oH", "oD", "oA", "oO", "oU", "kY", "kN", "iH", "iD", "iA", "i05O", "i05U", "i15O", "i15U")
    rows = dict(prev_rows)
    new_n = upd_n = 0
    for fid, x in snap.items():
        try:
            started = datetime.datetime.fromisoformat(x["start"].replace("Z", "+00:00")) <= now()
        except Exception:
            continue
        if started:
            continue
        od = x["od"]
        latest = {"cH": od.get("oH"), "cD": od.get("oD"), "cA": od.get("oA"), "cO": od.get("oO"), "cU": od.get("oU"), "ckY": od.get("kY"), "ckN": od.get("kN")}
        r = rows.get(fid)
        if r is None:
            r = {"id": fid, **{k: od.get(k) for k in OPEN}, "openAt": stamp, "hist": []}
            rows[fid] = r
            new_n += 1
        else:
            upd_n += 1
            r.setdefault("openAt", prev.get("generated_at"))
            for k in OPEN:               # açılışta boş kalan pazar sonradan açıldıysa ilk görüldüğü değeri yaz
                if r.get(k) is None and od.get(k) is not None:
                    r[k] = od.get(k)
        r.update(start=x["start"], h=x["h"], a=x["a"], tid=x["tid"], cat=x["cat"], tour=x["tour"])
        if not started:                  # başlamış maçın oranı canlı orandır; kapanış olarak kullanılmaz
            r.update(latest, lastAt=stamp)
            hist = r.setdefault("hist", [])
            pt = [stamp[5:16], od.get("oH"), od.get("oD"), od.get("oA")]
            if not hist or hist[-1][1:] != pt[1:]:
                hist.append(pt)
            r["hist"] = hist[-12:]
    # Başlamış maçlar 2 gün daha tutulur (kapanış görünsün), sonra silinir
    cutoff = now() - datetime.timedelta(days=2)
    def keep(r):
        try:
            return datetime.datetime.fromisoformat(r["start"].replace("Z", "+00:00")) >= cutoff
        except Exception:
            return False
    out = sorted((r for r in rows.values() if keep(r)), key=lambda r: r.get("start", ""))
    json.dump({"generated_at": stamp, "source": "OddsPapi", "bookmaker": BOOKMAKER, "mode": "near" if NEAR else "evening" if EVENING else "morning",
               "tournaments": [f"{t.get('categoryName')} - {t.get('tournamentName')}" for t in st.get("chosen", [])], "rows": out},
              open(fpath, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    if errors:
        st["errors"] = errors[-5:]
    save(f"OK ({'akşam' if EVENING else 'sabah'}): {len(snap)} maç alındı, {new_n} yeni, {upd_n} güncellendi, listede {len(out)}"
         + (f", {len(errors)} hata" if errors else ""))


if __name__ == "__main__":
    main()
