# ORAN KRALI · Odds Intelligence — Bet365 Tarihsel Oran Araştırma Platformu

**Güncel kapsam** · [Ek kaynaklar, dönemler, lisanslar ve testler](ARCHIVE.md). 440.920 maçlık sürümde Dünya ligleri ve VigArchive ekleri bulunur. Aşağıdaki Football-Data açıklamaları yalnızca ana veri akışını anlatır.

Gerçek tarihsel **Bet365** oranlarıyla geçmiş maçları filtreleme, açılış/kapanış oran hareketini inceleme ve istatistiksel analiz yapma platformu. Örnek ya da sahte veri içermez.

## Veri kaynağı
| Kaynak | Ücret | API anahtarı | Bet365 alanları |
|---|---|---|---|
| [football-data.co.uk](https://www.football-data.co.uk/data.php) | Ücretsiz | Gerekmez | `B365H/D/A` (erken oran, "Açılış*"), `B365CH/CD/CA` (kapanış), `B365>2.5/<2.5`, `B365C>2.5/C<2.5`, MS ve İY skorları |

* **Açılış\***: Ücretsiz kaynaklarda Bet365'in gerçek açılış oranı toplu olarak yok. `B365H/D/A`, hafta sonu maçları için Cuma, hafta içi maçlar için Salı öğleden sonra kaydedilen erken oranlardır.
* Kapanış oranları yalnızca son sezonlarda var; hangi sezondan itibaren olduğu **Veri Merkezi → kapsam tablosu**nda ölçülür.
* İY 1X2, KG ve İY gol oranları ücretsiz Bet365 arşivinde yok. Platform bu alanları destekler, ama sadece içe aktarılan dosyalarda doluyor.

## Mimari
```
index.html, assets/        → GitHub Pages arayüzü (statik, API anahtarı yok)
scripts/build_data.py      → indirme + birleştirme + mükerrer temizliği (yalnızca standart kütüphane)
.github/workflows/         → her gün otomatik güncelleme; elle "full" ile tüm arşiv
data/manifest.json         → lig/sezon kapsamı
data/leagues/<KOD>.json    → maç kayıtları (sütunsal)
data/fetch_log.json        → indirilen her dosyanın kaydı
```
Kurallar: sadece `B365*` sütunları Bet365 olarak kaydedilir. Bet365 oranı olmayan satırlar atlanır. Mevcut kayıt silinmez. Eksik alan boş kalır, tahminle doldurulmaz.

## Özellikler
* **Bugünün Maçları** (ana sayfa): yaklaşan maçlar ve Bet365 oranları (football-data.co.uk/fixtures.csv). Maça dokununca aynı oranlı geçmiş maçlar açılır. Oranları elle de girebilirsin.
* **Araçlar**: güvenilirliğe göre sıralanmış günün maçları, açılış→kapanış oran hareketiyle arama, takım & karşılaşma geçmişi, otomatik kontrol edilen tahmin günlüğü.
* **Benzer Oranlar**: değer ± tolerans veya min–maks aralığıyla açılış/kapanış 1X2 ve 2.5 Ü/A araması. Sonuçlarda 1/X/2 yüzdeleri ve %95 Wilson güven aralıkları, 2.5 Ü/A, KG, İY 0.5/1.5, İY/MS matrisi, skor dağılımı, ima edilen olasılık karşılaştırması, tarihsel sabit bahis getirisi ve CSV dışa aktarma.
* **Oran Hareketi**: açılış → kapanış yüzde değişimi, değişim dilimine göre sonuç oranları, favori değişimi, en çok düşen ve yükselen oranlar.
* **Analiz Merkezi**: oran bandı kalibrasyonu, lig ve sezon trendleri, yıllara göre dağılım, takım ev/deplasman performansı.
* **Veri Merkezi**: kapsam matrisi, CSV/Excel/JSON içe aktarma (otomatik sütun eşleme), mükerrer ve eksik veri raporu, kaynak ve güvenilirlik etiketi.

> Araştırma aracıdır, bahis tavsiyesi vermez. Geçmiş performans gelecekteki sonucu garanti etmez.

Canlı site: https://duygusalbilal-cyber.github.io/oran-krali/
