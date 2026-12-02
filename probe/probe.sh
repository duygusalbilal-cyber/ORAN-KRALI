#!/bin/bash
# Sadece inceleme, 2. adım: BeatTheBookie indirme bağlantılarının durumu ve Google Drive klasör listesi
set -x
R=$GITHUB_WORKSPACE/probe/report.txt; : > $R
mkdir -p /tmp/btb && cd /tmp/btb
for u in g9vpjjlxjeruc3u/closing_odds.zip adj7xivk40vuvl7/closing_odds_sql_db.zip; do
  code=$(curl -sSL -o f.bin -w "%{http_code} %{content_type} %{size_download}" "https://www.dropbox.com/s/$u?dl=1")
  echo "DROPBOX $u -> $code" >> $R
  grep -oiE "<title>[^<]*</title>" f.bin | head -1 >> $R
  grep -oiE "(deleted|not found|doesn.t exist|no longer|removed|private)[^<\"]{0,80}" f.bin | sort -u | head -5 >> $R
done
pip install -q gdown
python3 - >> $R 2>&1 <<'PY'
import gdown
try:
    files = gdown.download_folder("https://drive.google.com/drive/folders/0B3zgn2ueCERNWnJRSnpIQTBDWEU", skip_download=True, quiet=True)
    print("DRIVE dosyaları:", len(files))
    for f in files: print(" ", f.path, f.id)
except Exception as e:
    print("DRIVE HATA:", repr(e)[:400])
PY
echo BİTTİ >> $R
