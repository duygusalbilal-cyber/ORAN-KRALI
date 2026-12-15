# Oran Kralı • Bet365 arşiv notları
15 Aralık 2026 tarihli içe aktarım

| Kaynak | Ana arşive katkı | Kapsam |
|---|---:|---|
| [Football-Data](https://www.football-data.co.uk/data.php) | 191.842 | Mevcut 37 lig grubu. Erken fiyat ve varsa kapanış |
| [ronaldoaf / OddsPortal](https://www.kaggle.com/datasets/ronaldoaf/football-matches-with-odds-from-oddsportal) | 213.013 | CC0. Sadece b_o1, b_oX, b_o2. Tek fiyatın kayıt zamanı bilinmiyor |
| [archangel0x01 / Football Odds Movements](https://www.kaggle.com/datasets/archangel0x01/football-odds-movements-2018-2026) | 35.743 | MIT. Bet365 ilk ve son fiyat. Asya handikapları aktarılmadı. Gol pazarı yalnızca çizgi 2,5 ise kullanıldı |
| [archangel0x01 / Africa sample](https://www.kaggle.com/datasets/archangel0x01/football-odds-africa-sample) | 322 | MIT. Mısır Premier Ligi, 2025/26. Başlama vaktinden önceki ilk ve son Bet365 fiyatı |

Toplam 440.920 kayıt. Skoru bulunan 440.918 maç, iki tam fiyat seti bulunan 92.483 karşılaşma. 230 grup, farklı dönem veya isimlerle ayrılmış ligleri ve kupaları da içerir. 230 benzersiz ulusal lig anlamına gelmez. Ek kaynakların ülke ve kulüp adlarında yazım farkları olabilir. Eski dönem ile yeni dönem aynı takım adına eşleşmeyebilir.

## Kalite kontrolleri
- Mevcut liglerle çakışan üst ligler ya tamamen dışarıda bırakıldı ya da ilk kayıt tarihinden en az iki gün önce kesildi. Saatler yeni eklerde UTC. Veri kaynaklarındaki isim farklılıkları nedeniyle her olası mükerrerin tespiti garanti edilemez.
- Yeni 1X2 fiyatları üçü de 1'den büyükse ve iki normal süre skoru varsa alındı. 46.461 aday satır zorunlu alanlar eksik veya geçersiz olduğu için, 139 satır aynı grup/tarih/normalize takım çifti tekrar ettiği için dışarıda kaldı. Kaynaklar arasında ortalama, maksimum veya başka büro oranı Bet365 yerine kullanılmadı.
- Ana sayfada kayıt türü ve kaynak filtresi bulunur. Eski ekranlarda Açılış* sütunu referans fiyat anlamına gelir. Tek kayıtlı fiyatı açılış olarak yorumlamayın.
- Bet365 zaman çizgisi ayrı bir inceleme görünümüdür. 62.954 maç, 36 organizasyon, 1.168.185 maç öncesi gözlem. Ana arşivle örtüştüğünden toplam sayıya eklenmez. Yatay adımlar gözlem sırasını gösterir, eşit zaman aralığını göstermez. Bu akış gerçek zamanlı değildir.
- Lig verileri otomatik güncellenmeye devam eder. Tarihsel ekler sabit sürümdür. Maçlar kaynağın büro etiketine dayanır, her fiyat Bet365 tarafından bağımsız olarak onaylanmamıştır.

## Yeniden üretim
Ham paketleri depo dışındaki bir klasöre indirin. Dünya ligleri ZIP dosyası ronaldoaf.zip, Mısır örneği archangel0x01.zip olmalıdır. Movements v2 arşivindeki matches.csv ve match_closing.csv dosyalarını sırasıyla matches.bin ve closing.bin adıyla, odds_1x2.parquet dosyasını timeline.bin adıyla kaydedin. Python 3.12 ve DuckDB ile depo kökünden çalıştırın.

~~~sh
python scripts/supplement.py ../odds-research
python scripts/tracks.py ../odds-research
python scripts/pack.py
python scripts/test_catalog.py
node scripts/test_analysis.cjs
~~~

Ek veriler eski lig dosyalarını değiştirmez. Standart veri güncellemesi ek grup kayıtlarını manifestte korur. Zaman çizgisi ile bültenin veri günleri farklı olabilir.

## Lisans • MIT
Copyright (c) 2026 archangel0x01 / VigArchive (Football Odds Movements and Africa sample)

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
