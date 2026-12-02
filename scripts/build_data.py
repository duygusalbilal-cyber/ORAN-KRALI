#!/usr/bin/env python3
"""
ODDS INTELLIGENCE - Tarihsel Bet365 veri toplayıcı
==================================================
Kaynak: football-data.co.uk (ücretsiz, API anahtarı gerektirmez)

- Sadece kaynakta açıkça Bet365 olarak etiketlenmiş sütunlar (B365*) Bet365 olarak kaydedilir.
- B365H/D/A  : "pre-closing" oran (hafta sonu maçları için Cuma, hafta içi için Salı öğleden sonra
               toplanır). Ücretsiz kaynaklarda gerçek açılış oranı yok; bu değer "erken / açılış vekili" olarak gösterilir.
- B365CH/CD/CA: kapanış oranı (maç başlamadan önceki son oran).
- Mevcut kayıtlar asla silinmez; yeni veri boş alanları doldurur, aynı kaynaktan gelen düzeltmeler uygulanır.
- Sadece Python standart kütüphanesi kullanılır (pip gerekmez).

Kullanım:
  python3 scripts/build_data.py                 # artımlı: son 2 sezon (veri yoksa tamamı)
  python3 scripts/build_data.py --full          # 2000/01'den bugüne tüm sezonlar
  python3 scripts/build_data.py --local DIR     # internet yerine DIR içindeki CSV'leri oku (test)
"""
import argparse, csv, io, json, os, re, sys, time, datetime, urllib.request, urllib.error, hashlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
LEAGUE_DIR = os.path.join(DATA, "leagues")
BASE = "https://www.football-data.co.uk"
UA = "Mozilla/5.0 (OddsIntelligence research bot; +https://github.com)"

MAIN_LEAGUES = {
    # kod: (ülke, lig adı)
    "E0": ("İngiltere", "Premier League"), "E1": ("İngiltere", "Championship"),
    "E2": ("İngiltere", "League One"), "E3": ("İngiltere", "League Two"),
    "EC": ("İngiltere", "Conference"),
    "SC0": ("İskoçya", "Premiership"), "SC1": ("İskoçya", "Championship"),
    "SC2": ("İskoçya", "League One"), "SC3": ("İskoçya", "League Two"),
    "D1": ("Almanya", "Bundesliga"), "D2": ("Almanya", "2. Bundesliga"),
    "I1": ("İtalya", "Serie A"), "I2": ("İtalya", "Serie B"),
    "SP1": ("İspanya", "La Liga"), "SP2": ("İspanya", "Segunda"),
    "F1": ("Fransa", "Ligue 1"), "F2": ("Fransa", "Ligue 2"),
    "N1": ("Hollanda", "Eredivisie"), "B1": ("Belçika", "Pro League"),
    "P1": ("Portekiz", "Primeira Liga"), "T1": ("Türkiye", "Süper Lig"),
    "G1": ("Yunanistan", "Super League"),
}
EXTRA_LEAGUES = {
    "ARG": ("Arjantin", "Liga Profesional"), "AUT": ("Avusturya", "Bundesliga"),
    "BRA": ("Brezilya", "Serie A"), "CHN": ("Çin", "Super League"),
    "DNK": ("Danimarka", "Superliga"), "FIN": ("Finlandiya", "Veikkausliiga"),
    "IRL": ("İrlanda", "Premier Division"), "JPN": ("Japonya", "J1 League"),
    "MEX": ("Meksika", "Liga MX"), "NOR": ("Norveç", "Eliteserien"),
    "POL": ("Polonya", "Ekstraklasa"), "ROU": ("Romanya", "Liga 1"),
    "RUS": ("Rusya", "Premier League"), "SWE": ("İsveç", "Allsvenskan"),
    "SWZ": ("İsviçre", "Super League"), "USA": ("ABD", "MLS"),
}

# Depolanan sütunlar (sıra önemli - frontend aynı sırayı manifest'ten okur)
COLS = ["d", "t", "s", "h", "a", "fh", "fa", "hh", "ha",
        "oH", "oD", "oA", "cH", "cD", "cA", "oO", "oU", "cO", "cU",
        "ahL", "ahH", "ahA", "cahL", "cahH", "cahA"]
SCHEMA = 3  # 2: Bet365 Asya handikap · 3: bwin ve BetVictor ayrı veri setleri
# Kaynak sütun adı -> bizim alan
ODDS_MAP = {
    "B365H": "oH", "B365D": "oD", "B365A": "oA",
    "B365CH": "cH", "B365CD": "cD", "B365CA": "cA",
    "B365>2.5": "oO", "B365<2.5": "oU",
    "B365C>2.5": "cO", "B365C<2.5": "cU",
    "B365AHH": "ahH", "B365AHA": "ahA",
    "B365CAHH": "cahH", "B365CAHA": "cahA",
}
# Handikap çizgisi: önce Bet365'in kendi çizgisi (B365AH), yoksa oranların verildiği piyasa çizgisi (AHh, 2019/20+)
LINE_MAP = {"ahL": ("B365AH", "AHh"), "cahL": ("B365CAH", "AHCh")}


def season_codes(full, existing):
    today = datetime.date.today()
    start_year = today.year if today.month >= 7 else today.year - 1
    if full or not existing:
        years = range(2000, start_year + 1)
    else:
        years = range(start_year - 1, start_year + 1)
    return [(f"{y % 100:02d}{(y + 1) % 100:02d}", f"{y}/{str(y + 1)[-2:]}") for y in years]


def fetch(url, local_dir=None, local_name=None):
    if local_dir:
        p = os.path.join(local_dir, local_name)
        if not os.path.exists(p):
            return None, "yerel dosya yok"
        with open(p, "rb") as f:
            return f.read(), "ok"
    for attempt in range(3):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=40) as r:
                return r.read(), "ok"
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None, "404"
            err = f"HTTP {e.code}"
        except Exception as e:  # ağ hatası
            err = str(e)[:80]
        time.sleep(2 + attempt * 3)
    return None, err


def decode(raw):
    for enc in ("utf-8-sig", "cp1252", "latin-1"):
        try:
            return raw.decode(enc)
        except UnicodeDecodeError:
            continue
    return raw.decode("latin-1", errors="replace")


def fnum(v):
    if v is None:
        return None
    v = str(v).strip().replace(",", ".")
    if not v:
        return None
    try:
        x = float(v)
    except ValueError:
        return None
    if x <= 1.0 or x > 1000:  # geçersiz oran
        return None
    return round(x, 3)


def fline(v):
    if v is None:
        return None
    v = str(v).strip().replace(",", ".")
    if not v:
        return None
    try:
        x = float(v)
    except ValueError:
        return None
    return round(x, 2) if -10 <= x <= 10 else None


def inum(v):
    if v is None:
        return None
    v = str(v).strip()
    if v == "":
        return None
    try:
        x = int(float(v))
    except ValueError:
        return None
    return x if 0 <= x <= 30 else None


def pdate(v):
    v = (v or "").strip()
    for fmt in ("%d/%m/%Y", "%d/%m/%y", "%Y-%m-%d"):
        try:
            return datetime.datetime.strptime(v, fmt).strftime("%Y-%m-%d")
        except ValueError:
            pass
    return None


def norm_team(n):
    return re.sub(r"[^a-z0-9]", "", (n or "").lower())


BASIC = ["d", "t", "s", "h", "a", "fh", "fa", "hh", "ha", "oH", "oD", "oA", "cH", "cD", "cA"]
# Her bahisçi ayrı veri seti. Sadece kaynakta o bahisçinin adıyla etiketli sütunlar kullanılır.
BOOKS = {
    "b365": {"name": "Bet365", "dir": DATA, "cols": COLS, "map": ODDS_MAP, "alt": {}, "lines": LINE_MAP},
    "bw": {"name": "bwin (Bet&Win)", "dir": os.path.join(DATA, "books", "bw"), "cols": BASIC,
           "map": {"BWH": "oH", "BWD": "oD", "BWA": "oA", "BWCH": "cH", "BWCD": "cD", "BWCA": "cA"},
           "alt": {}, "lines": {}},
    # VC Bet = BetVictor'un eski adı (football-data notları: "VC Bet ... now BetVictor"); BV sütunu yoksa VC kullanılır
    "bv": {"name": "BetVictor", "dir": os.path.join(DATA, "books", "bv"), "cols": BASIC,
           "map": {"BVH": "oH", "BVD": "oD", "BVA": "oA", "BVCH": "cH", "BVCD": "cD", "BVCA": "cA"},
           "alt": {"VCH": "oH", "VCD": "oD", "VCA": "oA", "VCCH": "cH", "VCCD": "cD", "VCCA": "cA"}, "lines": {}},
}
FIELD_NOTES = {
    "b365": {
        "oH/oD/oA": "Bet365 B365H/D/A - erken (pre-closing) oran; Cuma/Salı öğleden sonra toplanır. Gerçek açılış oranı değildir.",
        "cH/cD/cA": "Bet365 B365CH/CD/CA - kapanış oranı.",
        "oO/oU": "Bet365 B365>2.5 / B365<2.5 - erken 2.5 üst/alt.",
        "cO/cU": "Bet365 B365C>2.5 / B365C<2.5 - kapanış 2.5 üst/alt.",
        "hh/ha": "İlk yarı golleri (HTHG/HTAG).",
        "ahL/ahH/ahA": "Bet365 Asya handikap: çizgi (B365AH, yoksa AHh) ve ev/deplasman oranı (B365AHH/B365AHA) - erken.",
        "cahL/cahH/cahA": "Bet365 Asya handikap kapanış: çizgi (B365CAH, yoksa AHCh) ve oranlar (B365CAHH/B365CAHA).",
    },
    "bw": {"oH/oD/oA": "Bet&Win (bwin) BWH/BWD/BWA - erken (pre-closing) oran.", "cH/cD/cA": "bwin BWCH/BWCD/BWCA - kapanış."},
    "bv": {"oH/oD/oA": "BetVictor BVH/BVD/BVA - erken oran; eski sezonlarda VC Bet (BetVictor'un eski adı) VCH/VCD/VCA.",
           "cH/cD/cA": "BetVictor BVCH/BVCD/BVCA (eski: VCCH/VCCD/VCCA) - kapanış."},
}


def parse_csv(text, season_label=None, book="b365"):
    """football-data biçimindeki CSV'yi seçili bahisçi için standart kayıtlara çevirir."""
    B = BOOKS[book]
    rows = []
    reader = csv.reader(io.StringIO(text))
    try:
        header = next(reader)
    except StopIteration:
        return rows, {}
    header = [h.strip().lstrip("﻿") for h in header]
    idx = {h: i for i, h in enumerate(header) if h}

    def g(r, *names):
        for n in names:
            i = idx.get(n)
            if i is not None and i < len(r):
                return r[i]
        return None

    present = {k: (k in idx) for k in list(B["map"]) + list(B["alt"])}
    for r in reader:
        if not r or all(not c.strip() for c in r):
            continue
        d = pdate(g(r, "Date"))
        h = (g(r, "HomeTeam", "Home", "HT") or "").strip()
        a = (g(r, "AwayTeam", "Away", "AT") or "").strip()
        if not d or not h or not a:
            continue
        rec = {c: None for c in B["cols"]}
        rec.update(d=d, h=h, a=a, t=(g(r, "Time") or "").strip() or None)
        rec["s"] = season_label or (g(r, "Season") or "").strip() or None
        rec["fh"] = inum(g(r, "FTHG", "HG"))
        rec["fa"] = inum(g(r, "FTAG", "AG"))
        rec["hh"] = inum(g(r, "HTHG"))
        rec["ha"] = inum(g(r, "HTAG"))
        for src, dst in B["map"].items():
            if present[src]:
                rec[dst] = fnum(g(r, src))
        for src, dst in B["alt"].items():
            if present[src] and rec[dst] is None:
                rec[dst] = fnum(g(r, src))
        for dst, names in B["lines"].items():
            for n in names:
                x = fline(g(r, n))
                if x is not None:
                    rec[dst] = x
                    break
        if B["lines"]:
            for L, H, A in (("ahL", "ahH", "ahA"), ("cahL", "cahH", "cahA")):
                if rec[L] is None or (rec[H] is None and rec[A] is None):
                    rec[L] = rec[H] = rec[A] = None
        rows.append(rec)
    return rows, present


def norm_extra_season(s, d):
    """Ek liglerde sezon '2023' veya '2023/2024' olabilir."""
    if s:
        m = re.match(r"^(\d{4})\s*/\s*(\d{2,4})$", s)
        if m:
            return f"{m.group(1)}/{m.group(2)[-2:]}"
        if re.match(r"^\d{4}$", s):
            return s
    return d[:4] if d else None


def has_odds(rec):
    return any(rec[k] is not None for k in ("oH", "oD", "oA", "cH", "cD", "cA"))


def key(rec):
    return f"{rec['d']}|{norm_team(rec['h'])}|{norm_team(rec['a'])}"


def league_dir(book):
    return os.path.join(BOOKS[book]["dir"], "leagues")


def load_existing(code, book="b365"):
    p = os.path.join(league_dir(book), f"{code}.json")
    if not os.path.exists(p):
        return {}
    with open(p, encoding="utf-8") as f:
        j = json.load(f)
    out = {}
    for row in j["rows"]:
        rec = {c: None for c in BOOKS[book]["cols"]}
        for c, v in zip(j["cols"], row):
            if c in rec:
                rec[c] = v
        out[key(rec)] = rec
    return out


def merge(existing, new_rows, stats, cols):
    for rec in new_rows:
        k = key(rec)
        old = existing.get(k)
        if old is None:
            existing[k] = rec
            stats["added"] += 1
            continue
        stats["dup"] += 1
        for c in cols:
            nv = rec[c]
            if nv is None:
                continue
            if old[c] is None:
                old[c] = nv
                stats["filled"] += 1
            elif old[c] != nv:
                old[c] = nv  # aynı kaynaktan gelen düzeltme
                stats["corrected"] += 1


def coverage(recs):
    n = len(recs)
    def pct(f):
        return round(100 * sum(1 for r in recs if f(r)) / n, 1) if n else 0
    out = {
        "n": n,
        "pre1x2": pct(lambda r: r["oH"] is not None),
        "close1x2": pct(lambda r: r["cH"] is not None),
        "ht": pct(lambda r: r["hh"] is not None),
        "ft": pct(lambda r: r["fh"] is not None),
    }
    if recs and "oO" in recs[0]:
        out.update(ou=pct(lambda r: r["oO"] is not None), closeOU=pct(lambda r: r["cO"] is not None),
                   ah=pct(lambda r: r["ahH"] is not None), closeAH=pct(lambda r: r["cahH"] is not None))
    return out


def write_league(code, recs, book="b365"):
    cols = BOOKS[book]["cols"]
    recs = sorted(recs.values(), key=lambda r: (r["d"], r["h"]))
    os.makedirs(league_dir(book), exist_ok=True)
    body = {"code": code, "cols": cols, "rows": [[r[c] for c in cols] for r in recs]}
    p = os.path.join(league_dir(book), f"{code}.json")
    with open(p, "w", encoding="utf-8") as f:
        json.dump(body, f, ensure_ascii=False, separators=(",", ":"))
    seasons = {}
    for r in recs:
        seasons.setdefault(r["s"] or "?", []).append(r)
    return {
        "matches": len(recs),
        "first": recs[0]["d"] if recs else None,
        "last": recs[-1]["d"] if recs else None,
        "coverage": coverage(recs),
        "seasons": {s: coverage(v) for s, v in sorted(seasons.items())},
        "bytes": os.path.getsize(p),
        "sha": hashlib.sha1(open(p, "rb").read()).hexdigest()[:10],
    }


def build_fixtures(local=None):
    """football-data.co.uk/fixtures.csv -> her bahisçi için fixtures.json (yaklaşan maçlar + oranlar)."""
    url = f"{BASE}/fixtures.csv"
    raw, status = fetch(url, local, "fixtures.csv")
    if raw is None:
        return {b: {"status": status, "url": url, "matches": 0} for b in BOOKS}
    text = decode(raw)
    now = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    out = {}
    for book, B in BOOKS.items():
        rows = []
        for r in csv.DictReader(io.StringIO(text)):
            r = {(k or "").strip().lstrip("﻿"): (v if isinstance(v, str) else "") for k, v in r.items()}
            d = pdate(r.get("Date"))
            h, a = (r.get("HomeTeam") or "").strip(), (r.get("AwayTeam") or "").strip()
            if not d or not h or not a:
                continue
            rec = {"lg": (r.get("Div") or "").strip(), "d": d, "t": (r.get("Time") or "").strip(), "h": h, "a": a}
            for src, dst in B["map"].items():
                rec[dst] = fnum(r.get(src))
            for src, dst in B["alt"].items():
                if rec.get(dst) is None:
                    rec[dst] = fnum(r.get(src))
            if B["lines"]:
                for dst, names in B["lines"].items():
                    rec[dst] = next((x for x in (fline(r.get(n)) for n in names) if x is not None), None)
                if rec["ahL"] is None or rec["ahH"] is None:
                    rec["ahL"] = rec["ahH"] = rec["ahA"] = None
            rows.append(rec)
        rows.sort(key=lambda x: (x["d"], x["t"], x["lg"]))
        os.makedirs(B["dir"], exist_ok=True)
        with open(os.path.join(B["dir"], "fixtures.json"), "w", encoding="utf-8") as f:
            json.dump({"generated_at": now, "source": url, "book": book, "rows": rows}, f,
                      ensure_ascii=False, separators=(",", ":"))
        out[book] = {"status": "ok", "url": url, "matches": len(rows), "with_odds": sum(1 for x in rows if x.get("oH")), "at": now}
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--full", action="store_true")
    ap.add_argument("--local", default=None, help="test için yerel CSV klasörü")
    ap.add_argument("--leagues", default=None, help="virgülle ayrılmış lig kodları")
    ap.add_argument("--delay", type=float, default=0.4)
    args = ap.parse_args()

    manifests = {}
    for book, B in BOOKS.items():
        os.makedirs(league_dir(book), exist_ok=True)
        mp = os.path.join(B["dir"], "manifest.json")
        manifests[book] = json.load(open(mp, encoding="utf-8")) if os.path.exists(mp) else {"leagues": {}}
    if min(m.get("schema", 1) for m in manifests.values()) < SCHEMA and not args.local:
        print(f"Şema → {SCHEMA}: yeni alanlar/bahisçiler için tüm arşiv yeniden taranıyor")
        args.full = True
    log = []
    only = set(args.leagues.split(",")) if args.leagues else None
    totals = {b: {"added": 0, "dup": 0, "filled": 0, "corrected": 0, "skipped_no_odds": 0} for b in BOOKS}
    files = {"files": 0, "errors": 0}

    def process(code, country, name, ltype, src_url, sources):
        """sources: [(url, raw_text, season_label)] - her dosya bir kez indirilir, tüm bahisçiler için ayrıştırılır."""
        entries = [{"url": u, "status": "ok", "odds_rows": {}} for u, _, _ in sources]
        log.extend(entries)
        for book, B in BOOKS.items():
            existing = load_existing(code, book)
            st = {"added": 0, "dup": 0, "filled": 0, "corrected": 0}
            for j, (url, text, label) in enumerate(sources):
                rows, present = parse_csv(text, label, book)
                if label is None:
                    for r in rows:
                        r["s"] = norm_extra_season(r["s"], r["d"])
                keep = [r for r in rows if has_odds(r)]
                totals[book]["skipped_no_odds"] += len(rows) - len(keep)
                merge(existing, keep, st, B["cols"])
                entries[j]["rows"] = len(rows)
                entries[j]["odds_rows"][book] = len(keep)
            if existing:
                info = write_league(code, existing, book)
                info.update(country=country, name=name, source="football-data.co.uk", source_url=src_url, type=ltype)
                manifests[book]["leagues"][code] = info
            for k in st:
                totals[book][k] += st[k]
        print(f"{code:4s} {name:22s} " + " | ".join(
            f"{b}: {manifests[b]['leagues'].get(code, {}).get('matches', 0):6d}" for b in BOOKS), flush=True)

    # --- Ana ligler: sezon sezon dosyalar
    for code, (country, name) in MAIN_LEAGUES.items():
        if only and code not in only:
            continue
        have = any(load_existing(code, b) for b in ("b365",))
        sources = []
        for sc, label in season_codes(args.full, have):
            url = f"{BASE}/mmz4281/{sc}/{code}.csv"
            raw, status = fetch(url, args.local, f"{sc}_{code}.csv")
            if raw is None:
                if status not in ("404", "yerel dosya yok"):
                    files["errors"] += 1
                    log.append({"url": url, "status": status})
                continue
            files["files"] += 1
            sources.append((url, decode(raw), label))
            if not args.local:
                time.sleep(args.delay)
        if sources:
            process(code, country, name, "main", f"{BASE}/data.php", sources)

    # --- Ek ligler: tek dosyada tüm sezonlar
    for code, (country, name) in EXTRA_LEAGUES.items():
        if only and code not in only:
            continue
        url = f"{BASE}/new/{code}.csv"
        raw, status = fetch(url, args.local, f"new_{code}.csv")
        if raw is None:
            if status not in ("404", "yerel dosya yok"):
                files["errors"] += 1
                log.append({"url": url, "status": status})
            continue
        files["files"] += 1
        process(code, country, name, "extra", f"{BASE}/all_new_data.php", [(url, decode(raw), None)])
        if not args.local:
            time.sleep(args.delay)

    fx = build_fixtures(args.local) if not only else {}
    now = datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    for book, B in BOOKS.items():
        m = manifests[book]
        if fx:
            m["fixtures"] = fx[book]
        m.update(book=book, book_name=B["name"], cols=B["cols"], schema=SCHEMA, generated_at=now,
                 total_matches=sum(v["matches"] for v in m["leagues"].values()),
                 last_run={**totals[book], **files, "skipped_no_b365": totals[book]["skipped_no_odds"]},
                 field_notes=FIELD_NOTES[book])
        with open(os.path.join(B["dir"], "manifest.json"), "w", encoding="utf-8") as f:
            json.dump(m, f, ensure_ascii=False, indent=1)
        print(f"{B['name']}: {m['total_matches']} maç", totals[book])
    with open(os.path.join(DATA, "fetch_log.json"), "w", encoding="utf-8") as f:
        json.dump({"generated_at": now, "summary": {**files, "books": totals}, "files": log}, f, ensure_ascii=False, indent=1)
    if files["files"] == 0:
        print("UYARI: hiç dosya indirilemedi", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
