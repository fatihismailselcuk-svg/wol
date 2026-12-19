# Bosch + Pushover — WOL v1.3.9

ESP32 uses the verified local Bosch SMS4IKI62T TLS 1.2 ECDHE-PSK AES128-CBC-SHA256 and read-only WebSocket. No program/setting commands. WOL, MQTT ACL and ZTE remain independent. Pushover uses a locally configured user/token and verified CA; never publish them here.

Retained status only: `ev/wol/dishwasher/status`. Enable Bosch tracking in PWA settings. Existing v1 fields remain compatible. Optional fields: source_online, power_on, program_id, progress, remaining_s, phase, machine_care, filter_cleaning, error_codes, program_count. Unavailable fields are null. Program total UID 615 is declared unavailable in the observed profile, so no count is invented. Salt/rinse-aid data excluded. MQTT and ESP fresh-state validation applies.

The machine clears ActiveProgram and automatically powers off after a completed cycle. The firmware caches the last active program and shows 100%/0 min while clean pending, not the reset default duration. A new running cycle or verified open door cancels pending; a transport interruption suppresses notifications until fresh data returns. No completion inferred from an initial Finished snapshot. Pushover immediate and every 10 minutes after API success while door closed; failures retry after 5 min. ESP reset can discard pending state; no history is fabricated.

TLS sessions for Bosch, ZTE and Pushover are guarded to prioritize WOL/MQTT and free heap. Real integrated card testing remains required.
