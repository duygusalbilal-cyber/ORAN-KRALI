#!/bin/bash
# Sadece inceleme: BeatTheBookie kapanış oranı SQL veritabanını indirir, şemayı ve Bet365 varlığını raporlar.
set -x
R=probe/report.txt; : > $R
mkdir -p /tmp/btb && cd /tmp/btb
curl -sSL -o db.zip "https://www.dropbox.com/s/adj7xivk40vuvl7/closing_odds_sql_db.zip?dl=1"
ls -la db.zip; file db.zip
unzip -o -q db.zip -d db || { echo "UNZIP FAIL" >> $GITHUB_WORKSPACE/$R; exit 0; }
find db -type f -exec ls -la {} \; | tee -a $GITHUB_WORKSPACE/$R
cd $GITHUB_WORKSPACE
for f in $(find /tmp/btb/db -type f -name "*.sql"); do
  echo "=== $f şema ===" >> $R
  grep -n -A25 "CREATE TABLE" "$f" | grep -v "^--$" | cut -c1-200 | head -150 >> $R
done
sudo systemctl start mysql.service
M="mysql -uroot -proot"
for f in $(find /tmp/btb/db -type f -name "*.sql" | sort); do
  db=$(grep -m1 -oiE "CREATE DATABASE[^\`]*\`[^\`]+\`" "$f" | grep -oE "\`[^\`]+\`" | tr -d '\`')
  if [ -z "$db" ]; then db=btb; $M -e "CREATE DATABASE IF NOT EXISTS btb"; fi
  echo "İçe aktarılıyor $f -> $db" | tee -a $R
  time $M $db < "$f" || $M < "$f"
done
$M -e "SHOW DATABASES" >> $R
for d in $($M -N -e "SHOW DATABASES" | grep -vE "^(information_schema|mysql|performance_schema|sys)$"); do
  echo "=== VERİTABANI $d ===" >> $R
  for t in $($M -N $d -e "SHOW TABLES"); do echo "$t: $($M -N $d -e "SELECT COUNT(*) FROM \`$t\`")" >> $R; $M $d -e "SELECT * FROM \`$t\` LIMIT 3" | cut -c1-400 >> $R; done
  q(){ echo "--- $1" >> $R; $M $d -e "$2" >> $R 2>&1; }
  q "Maç tarih aralığı" "SELECT MIN(match_date), MAX(match_date), COUNT(*) FROM matches"
  q "Bahisçiler (ilk 60)" "SELECT bookmaker, COUNT(DISTINCT ID) maç FROM odds_history GROUP BY bookmaker ORDER BY 2 DESC LIMIT 60"
  q "Bahis türleri" "SELECT bettype, COUNT(*) FROM odds_history GROUP BY bettype"
  q "opening_closing dağılımı" "SELECT opening_closing, active, COUNT(*) FROM odds_history_series GROUP BY 1,2"
  q "bet365 içeren bahisçi adları" "SELECT DISTINCT bookmaker FROM odds_history WHERE LOWER(bookmaker) LIKE '%365%'"
  q "bet365 maç sayısı (açılış/kapanış)" "SELECT ohs.opening_closing, COUNT(DISTINCT oh.ID) FROM odds_history oh JOIN odds_history_series ohs ON oh.odds_history_id=ohs.odds_history_id WHERE LOWER(oh.bookmaker) LIKE '%bet365%' AND oh.bettype LIKE '%1x2%' GROUP BY 1"
  q "bet365 yıllara göre" "SELECT YEAR(m.match_date) y, COUNT(DISTINCT m.ID) FROM matches m JOIN odds_history oh ON oh.ID=m.ID WHERE LOWER(oh.bookmaker) LIKE '%bet365%' GROUP BY y ORDER BY y"
  q "bet365 örnek seri" "SELECT oh.ID, oh.result, ohs.opening_closing, ohs.odds, ohs.odds_datetime FROM odds_history oh JOIN odds_history_series ohs ON oh.odds_history_id=ohs.odds_history_id WHERE LOWER(oh.bookmaker) LIKE '%bet365%' LIMIT 20"
  q "result_det örnekleri" "SELECT league, teamA, teamB, scoreA, scoreB, result_det FROM matches ORDER BY RAND() LIMIT 15"
  q "En büyük ligler" "SELECT league, COUNT(*) FROM matches GROUP BY league ORDER BY 2 DESC LIMIT 40"
done
echo BİTTİ >> $R
