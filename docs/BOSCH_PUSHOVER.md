# Bosch + Pushover — WOL v1.3.9

ESP32 uses the verified local Bosch SMS4IKI62T TLS 1.2 ECDHE-PSK AES128-CBC-SHA256 and read-only WebSocket. No program/setting commands. WOL, MQTT ACL and ZTE remain independent. Pushover uses a locally configured user/token and verified CA; never publish them here.

Retained status only: `ev/wol/dishwasher/status`. Enable Bosch tracking in PWA settings. Existing v1 fields remain compatible. Optional fields: source_online, power_on, program_id, progress, remaining_s, phase, machine_care, filter_cleaning, error_codes, program_count. Unavailable fields are null. Program total UID 615 is declared unavailable in the observed profile, so no count is invented. Salt/rinse-aid data excluded. MQTT and ESP fresh-state validation applies.

The machine clears ActiveProgram and automatically powers off after a completed cycle. The firmware caches the last active program and shows 100%/0 min while clean pending, not the reset default duration. A new running cycle or verified open door cancels pending; a transport interruption suppresses notifications until fresh data returns. No completion inferred from an initial Finished snapshot. Pushover immediate and every 10 minutes after API success while door closed; failures retry after 5 min. ESP reset can discard pending state; no history is fabricated.

TLS sessions for Bosch, ZTE and Pushover are guarded to prioritize WOL/MQTT and free heap. Real integrated card testing remains required.

## Finish time (v1.3.10)

Optional MQTT v1 field `finished_at_ts`: UTC Unix seconds of a verified Run → Finished observation, or null when unknown. The ESP32 retains it in RAM through appliance auto-off and door opening, clears it on a new run, and never invents a time after restart or across a data gap. The PWA displays it in Europe/Istanbul time; while running it displays an estimate based on telemetry timestamp + remaining seconds. Older firmware remains compatible but cannot provide the actual completion time. Empty error lists (including the length/list envelope) show Hata yok; unknown data is not reported as error-free.

## Pushover finish time (v1.3.11)

Each clean notification and its 10-minute repeats include the original observed completion time as `HH:mm` in Türkiye time (UTC+03:00). When the completion time is unknown, the message says `Bilinmiyor`. The timestamp is captured in the queued request, not recalculated at delivery. Test notifications are unchanged. The PWA and MQTT contract require no changes.
