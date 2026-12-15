> İlk incelemeden sonra takım formu, fiyat grafiği, çoklu analiz ve 15 maç hesaplayıcı eklendi. Güncel sayılar [arşiv notlarında](ARCHIVE.md).

# ORAN KRALI · CortenScore karşılaştırması
15 Aralık 2026 · Üyeliksiz görülebilen sayfalar ve ORAN-KRALI deposunun veri incelemesi

## Sonuç
En değerli kullanıcı akışı tek bir soruyla başlıyor. Belirli bir ligde oranı düşen ev sahiplerinin maçları nasıl bitti? Oran Kralı ana sayfasında ligi, ev sahibini ve Düşen filtresini seçince örneklem, 1/X/2 sayıları, belirsizlik aralıkları ve tek tek maçlar aynı ekranda görülebiliyor. Satırdan maç ayrıntısına geçiliyor. Kapanış bilgisi ancak sonradan elde edildiği için bu inceleme geçmişe dönük.

## Ürün karşılaştırması

| Alan | CortenScore'da görülen | ORAN KRALI kararı |
|---|---|---|
| [Ana sayfa](https://cortenscore.com/) | Editör analizleri, haftalık Spor Toto, üyelik ve araçlara giriş | İlk ekranı doğrudan sonuçlanmış maçlara ayırdık. Bülten ve hesaplayıcılar bir tık uzakta. |
| [Planlar](https://cortenscore.com/fiyatlandirma/) | Büro filtresi, açılış/kapanış, çoklu analiz ve Precision-X tanıtılıyor | Mevcut büro seçicisini koruduk. Bet365 erken ve ilk kayıt ayrı. Üyelere özel hesapların algoritması doğrulanamadı. |
| [Araçlar](https://cortenscore.com/araclar/) | Marj, oran değişimi, olasılık, Poisson ve örneklem araçları | 1X2 marjı, oransal normalizasyon, fiyat değişimi ve skor ısı haritası yerel hesaplanıyor. Wilson aralığı doğrudan tabloya bağlı. |
| [Yöntem](https://cortenscore.com/metodoloji/) | Örnek sayısı, sonuçlanmış maçlar ve veri sınırları | Eksik skorlu satırlar hariç. Hareket analizi için iki eksiksiz 1X2 seti gerekiyor. Her sonuç için sayı ve yüzde birlikte gösteriliyor. |
| [Bülten ve fikstür](https://cortenscore.com/rehber/fikstur-analizi/) | Tarih ve karşılaşma üzerinden inceleme | Mevcut günlük bülten, takım geçmişi, oran araması ve CSV araçlarına menüden ulaşılabiliyor. |
| İçerik ve üyelik | Rehber, editör yazıları, kayıt ve planlar | Ödeme, üyelik, editör paneli ve haftalık kolon hesaplayıcı bu sürümde yok. |

## Veri denetimi
15 Aralık 2026 tarihli yerel kopyada iki Bet365 kümesi ölçüldü. Aynı karşılaşma iki kümede de bulunabilir. Sayıları toplamak doğru olmaz.

| Kaynak | Lig | Satır | MS skoru var | İki fiyat seti tam |
|---|---:|---:|---:|---:|
| [Football-Data](https://www.football-data.co.uk/data.php) | 37 | 191.842 | 191.840 | 56.434 |
| [OddsPapi](https://oddspapi.io) geçmişi ve Football-Data skorları | 23 | 5.628 | 5.628 | 5.628 |

İki arşivde de son maç tarihi 14 Aralık 2026. Sonraki otomatik güncellemeler bu sayıları değiştirebilir. Ana dosyada B365H/D/A erken gözlemdir. B365CH/CD/CA kapanıştır. [Sütun tanımları](https://www.football-data.co.uk/notes.txt). İlk Kayıt görünümü scripts/archive_odds.py ile arşivlenen ilk ve maç öncesindeki son gözleme dayanıyor. İlk gözlemin büronun yayımladığı ilk saniye olduğu garanti edilemez. Bu inceleme arşiv dosyalarını saydı, her fiyatı bürodan bağımsız teyit etmedi.

## Kullanım ve sınırlar
- Eski arşivdeki yüksek maç sayısı, her maç için hareket verisi olduğu anlamına gelmiyor. Önce İki kayıt var filtresini deneyin.
- Fark, (son / ilk − 1) × 100. Örneğin 2,00 → 1,80 için değişim −%10. Oran azalması sonuç garantisi vermez.
- Wilson aralığı yalnızca örneklem belirsizliğini gösterir. Eksik ligler ve seçim yanlılığı bu aralıkta ölçülmez.
- Poisson modeli ev ve deplasman gollerini bağımsız kabul eder. Beklenen gol girişleri kullanıcıya aittir. İlk değerler hesap örneğidir. Model tabloda 0–5, toplam hesaplarında 0–40 gol kullanır.
- Geçmiş veriyle model sınarken seçilen maçtan sonraki kayıtları ve karar anında bulunmayan kapanış bilgisini dışlamak gerekir.
- Bu sürümde veri çekme iş akışları, API anahtarları ve üyelik yapısı değiştirilmedi. Kamuya açık sayfalar incelendi. Ücretli ekranlara erişilmedi, kaynak kodları ve marka görselleri kullanılmadı.

## Sonraki öncelikler
1. Geçmiş bir tarih seçip yalnızca o tarihten önce bilinen verilerle karşılaştırma.
2. Veri kaynağı ve gözlem zamanını her maçın yanında gösteren ayrıntılı kapsam ekranı.
3. Geniş arşivlerde yalnızca seçili ligi yükleme ve yavaş bağlantıda yüklenemeyen ligleri yeniden deneme.
