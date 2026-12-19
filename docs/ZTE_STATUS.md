# ZTE modem restart durum paneli

Salt okunur MQTT durumu. Günlük 04:00 Türkiye saati önceki plan; gerçek modem yapılandırması olarak gösterilmez. Firmware ayarı doğrulanmadan otomatik restart, manuel restart ve modem komutları eklenmez.

EMQX: mevcut WOL/Bosch yetkileri korunur. ESP32 kullanıcısı için yalnızca `ev/wol/zte/status` publish, iPhone PWA kullanıcısı için subscribe. Genel wildcard izni gerekmez. İzin tanımlandıktan sonra Ayarlar > ZTE modem MQTT takibi seçeneğini açıp kaydedin. Varsayılan kapalıdır.

## MQTT v1 örneği

```json
{"v":1,"ts":1760000000,"state":"unknown","auto_enabled":null,"schedule":null,"last_attempt_ts":null,"last_result":"unknown","next_restart_ts":null}
```

- ts: cihazın güncel Unix saniyesi; 30 saniyede bir retained yayın hedefi.
- state: unknown/online/offline/restarting/verifying.
- auto_enabled: true/false/null; null = doğrulanmamış.
- schedule: HH:MM (Europe/Istanbul) veya null.
- last_attempt_ts: restart denemesinin zamanı; Unix saniyesi veya null.
- last_result: unknown/none/pending/success/failed. Yalnızca restart sonrası bağlantının geri geldiği doğrulanırsa success.
- next_restart_ts: Unix saniyesi veya null; etkin yapılandırma yoksa null.

90 saniyelik tazelik sınırı ve ESP32 online kontrolü uygulanır. Modem restart sırasında internet yoksa veri geçici olarak kaybolur; başarısızlık veya başarı durumu uydurulmaz. PWA hiçbir modem parolası veya API komutu içermez. Gerçek firmware entegrasyonu ayrı aşamadır.
