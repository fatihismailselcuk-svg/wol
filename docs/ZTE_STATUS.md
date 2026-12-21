# ZTE H3600 modem restart paneli

Firmware v1.3.8 ZTE_RESTART, PowerShell ile doğrulanmış H3600 V9 P19_TR login ve restart protokolünü işler. Modem parolası yalnızca ESP32 yerel konfigürasyonuna girilir; bu public depoya veya PWA'ya konmaz.

## EMQX Authorization

Mevcut WOL/Bosch izinlerini değiştirmeyin. Şu tam eşleşmeli topic izinlerini ekleyin:

| Kullanıcı | Topic | İzin |
|---|---|---|
| ESP32 (esp32_wol) | ev/wol/zte/status | Publish |
| ESP32 (esp32_wol) | ev/wol/zte/command | Subscribe |
| iPhone (iphone_wol) | ev/wol/zte/status | Subscribe |
| Yetkili iPhone (iphone_wol) | ev/wol/zte/command | Publish |

Diğer kullanıcılar ve wildcard erişimi için mevcut deny kuralını koruyun; restart publish iznini yalnızca modem yönetimine yetkili kullanıcıya verin. PWA Ayarlar > ZTE modem MQTT takibi'ni etkinleştirin. Düğme yalnızca taze durum, online ESP32, modem erişimi, firmware uygunluğu ve 10 dakika bekleme şartları sağlanırsa açılır.

## Komut

Topic: ev/wol/zte/command, QoS 1, retain=false. Payload: RESTART:<10 basamak Unix saniyesi>:<16 küçük hex karakter>. ESP32 saat geçerliliğini, en fazla 45 saniyelik yaşı, son kabul edilen zaman damgasını ve kalıcı 10 dakika aralığını kontrol eder. PWA komutu tekrarlamaz; v1.3.12 yalnızca doğrulanmış reboot sonrası WAN başarısızlığına bağlı sınırlı iç tekrarlar yapabilir. Broker PUBACK gerçek restart kanıtı değildir. Kullanıcı onayı gereklidir.

## ZTE durum JSON v1

    {"v":1,"ts":1760000000,"state":"online","auto_enabled":true,"schedule":"04:00","last_attempt_ts":null,"last_result":"none","next_restart_ts":1760000400,"configured":true,"manual_enabled":true,"busy":false,"restart_count":0,"recovery_ms":0,"error":"none"}

- ts: Unix saniyesi; yaklaşık 30 saniyede retained yayın.
- state: unknown/online/offline/restarting/verifying; online modem HTTPS TCP portuna erişim anlamındadır.
- auto_enabled, schedule: NVS ayarı, Türkiye UTC+3.
- last_attempt_ts, last_result, next_restart_ts: önceki sözleşme korunur; v1.3.12 success: doğrulanmış yerel reboot ve dış internet TCP erişimi (veya retry öncesinde internetin geri gelmesi).
- configured, manual_enabled, busy: yeni firmware yetenek ve çalışma alanları.
- restart_count, recovery_ms, error: doğrulanmış restart sayısı, deneme başlangıcından iki başarılı kontrol sonrasına kadar süre ve son hata etiketi.
- 90 saniyelik tazelik sınırı ve ESP32 online kontrolü uygulanır. Yeniden başlatma sırasında internet kesilirse PWA bekler, komutu tekrarlamaz.

Yerel HTTP: http://192.168.1.177/modem, /api/modem, /health. HTTP salt okunur. USB seri 115200: ZTE_TIME 04:00, ZTE_AUTO 0, ZTE_AUTO 1, ZTE_RESTART. Firmware dağıtımı ayrı; gerçek kart/EMQX testini yapın.

## v1.3.12 — WAN kontrolü ve günlük sayaç

Her otomatik veya manuel restart sonrası yerel reboot doğrulanır. Restart isteği döndükten en az 180 saniye sonra ve yerel bağlantı hazırken, iki bağımsız dış TCP/443 hedefi denenir. İkisi de başarısızsa ikinci ölçüm 15 saniye sonra yapılır. İki ölçüm de başarısızsa ve modem LAN üzerinden erişilebiliyorsa 15 saniye sonra iç retry; retry öncesi internet yeniden kontrol edilir. İlk restart + en fazla 3 ek deneme. Yerel reboot doğrulanamazsa veya LAN erişilemezse kör retry yok. ESP yeniden başlarsa bekleyen seri tekrar gönderilmez. Normal 10 dakikalık manuel cooldown değişmez.

- today_restart_count: Türkiye gününe ait doğrulanmış fiziksel restart sayısı, NVS'de kalıcıdır; yeni firmware ile sayım başlar. Gece yarısında önceki günün sayısı gösterilmez. Başarısız komutlar ve iptal edilen retry sayılmaz.
- internet_state: unknown/checking/online/offline; son restart sonrası dış TCP erişim kontrolü, sürekli internet izlemesi değildir.
- retry_count: mevcut seride kullanılan ek deneme sayısı (0–3).

Mevcut topic ve ACL korunur; PWA bağlantısı yokken yerel ESP32 özerk çalışır. Güncel MQTT verisi gelene kadar panel eski bir sayı göstermemelidir.
