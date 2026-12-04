# RideKit V1

Personal cycling clothing advisor (Slovenian), iPhone-first static PWA. Enable GitHub Pages from main / root. No API keys. Weather by Open-Meteo; geocoding by Open-Meteo. The public configuration contains wardrobe and heuristic rules only. GPS and ride logs remain local except coordinates sent to the weather API when requesting forecasts. Local changes override shared configuration; export backups to share with ChatGPT or transfer devices. The app does not upload diary or local overrides. Use config.json to maintain shared gear. For recommendations involving new items, update rules or set preferred with a confirmed temperature range and appropriate insulation/category. GPX is deferred.

Quick start uses local time, duration and weather at one location. Mountain targets need Tour. Tour uses actual forecast points and user-estimated arrival times, not a routed road or invented intermediate forecasts. Enter coordinates/elevation manually if geocoding cannot resolve a summit. Forecast caches can be stale and are marked. The clothing engine uses provisional heuristic thresholds, not a validated physiological model; manufacturer limits and weather uncertainty remain warnings. User can adjust personal preferences; three similar ratings may change them by 0.5 points. This is not a safety guarantee. Offline shell requires one successful online load. Use Safari Add to Home Screen. 

## Files
- config.json: shared wardrobe, rules, preferences
- engine.js: pure recommendation engine
- app.js, index.html, style.css: UI and storage
- sw.js / manifest.webmanifest / icon.svg: PWA
- AGENTS.md: maintenance contract

Update 1.1: Quick start temperature override keeps forecast wind/rain; full manual mode remains for offline use. Daylight from sunrise/sunset and is_day; night forces zero solar contribution. Precipitation total uses overlapping preceding-hour intervals, fractional hours estimated proportionally. Probability is max hourly probability, not probability for entire ride. Tour default view hides coordinates and phase controls; auto phase inferred from elevation differences, not road profile.

Place autocomplete: OpenStreetMap via Photon (public best-effort service) plus Open-Meteo GeoNames. Search attribution: © OpenStreetMap contributors (https://www.openstreetmap.org/copyright). Local verified fallback for Planinski dom na Jančah: PZS E6, https://obhodnice.pzs.si/index.php?pid=17 (792 m, 46.052320, 14.710093). OSM results without elevation use Open-Meteo terrain elevation rather than inventing a value.

UI update: grouped kit cards, readable default Large font with local size setting, short severity-coded expandable alerts, Thermo SVG and PNG home screen icon. Warning thresholds remain unchanged; visual text distinguishes estimated risk from certainty.

Ride guide: concise context-dependent actions for climbing, descending, hands, rain and layers. Internal heuristic scores stay internal; no displayed pseudo-temperature or repeated generic per-item explanation.

Sync overview: three-way comparison of local item edits, previously stored shared config and new shared config. Unchanged fields follow remote updates; conflicting local fields remain active until user chooses. First migration without previous snapshot preserves differences. Local calibration conflicts shown separately. ChatGPT text export omits location labels and raw GPS, includes user notes (review before sharing), recommended kit and ride ratings; backups remain separate. Network-only config refresh avoids marking cached data as live.

Manual refresh bypasses the ten-minute weather cache, checks shared configuration and any previously calculated tour, displays busy/finished feedback with time and partial-failure status, preserves manual temperature and local data, and checks for a newer service worker. Network requests time out after 12 seconds.
