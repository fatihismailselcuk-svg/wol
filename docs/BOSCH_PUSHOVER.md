# Bosch + Pushover hazırlığı

Bu dal Bosch haberleşmesini henüz devreye almaz. Mevcut WOL MQTT komut ve ping işlevleri değişmez. GitHub Pages yalnızca durum gösterir; bildirim göndermek için Pushover anahtarı içermez.

## Telefonda bildirim testi
1. Pushover uygulamasında mevcut hesabınızla giriş yapın ve iPhone'un kayıtlı olduğunu kontrol edin.
2. https://pushover.net/ adresinde User Key'inizi bulun. Hesabınızda Bosch isminde bir application oluşturup API Token'ını alın.
3. Anahtarları GitHub'a, MQTT'ye veya sohbet mesajına koymayın. Windows'ta `tools/Test-Pushover.ps1` dosyasını yerel olarak çalıştırın; iki anahtar gizli girişle sorulur. Telefonunuza bir test bildirimi gelir, başarılı API sonucu `status=1` demektir (telefon teslimi ayrıca gözlenir).
4. API: https://pushover.net/api — HTTPS POST, sertifika doğrulaması açık.

## MQTT sözleşmesi
EMQX mevcut WOL yetkilerini koruyun. Yalnızca `ev/wol/dishwasher/status` için cihaz kullanıcısına publish, PWA kullanıcısına subscribe izni ekleyin. Genel wildcard izni vermeyin. Bu izinler eklendikten sonra PWA Ayarlar ekranındaki **Bosch MQTT takibi** seçeneğini açıp kaydedin. Varsayılan kapalıdır, böylece eski WOL yetkileriyle PC bağlantısı etkilenmez. Bu konu read-only; PWA'dan makine kontrolü veya Pushover API anahtarı aktarımı yok.

Örnek (UNIX saniye cinsinden ts; güncel cihaz saati kullanılmalı):
```json
{"v":1,"ts":1760000000,"state":"unknown","door":"unknown","clean_pending":false,"pushover":"ready"}
```
ESP32'nin 30 saniyede bir retained durum göndermesi planlanıyor. 90 saniyeyi aşan, gelecekte 30 saniyeden ileride olan, MQTT bağlantısı kopuk veya ESP32 offline durumlar PWA'da güncel kabul edilmez. Program unknown iken temiz/boşaltma durumu uydurulmaz.

## Firmware hazırlığı
- `firmware/PushoverNotify.*`: Arduino-ESP32 2.0.17 için ayrı FreeRTOS görevinde sertifika doğrulamalı HTTPS gönderici. Yerel token/user ve doğrulanmış CA PEM ile başlatılır. Ana döngünün TLS isteğini beklemesi gerekmez.
- `firmware/DishwasherReminder.h`: doğrulanmış Bosch durum belirteçleri bağlanana kadar kullanılmayan, saf C++ hatırlatma mantığı. Yalnızca bilinen çalışan programın gerçekten tamamlandığı görülürse uyarır; 30 dakikada bir, kapak ilk açılınca durur. Durum belirsizken gönderim yapılmaz; başarısız istek için 5 dk bekleme. ESP32 resetinde geçmiş program hakkında varsayım yapılmaz.
- CA PEM için Pushover'ın doğrulanmış sunucu sertifika zincirine uygun güvenilir kök sertifika gerekir; setInsecure kullanılmaz.
- Pushover testi için seri portta yerel test komutu veya yukarıdaki Windows testi kullanılabilir. Canlı cihazdan OperationState, ProgramFinished ve DoorState olayları gözlenmeden otomatik bildirim etkinleştirilmemeli.
- ZTE restart entegrasyonu bu hazırlıktan bağımsızdır; doğrulanmamış modem komutu yok.

## Yerel test
```sh
node tests/dishwasher-state.test.js
g++ -std=c++11 tests/reminder_test.cpp -o reminder_test && ./reminder_test
```
