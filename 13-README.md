# نور · Nur

A free, ad-free Islamic companion that runs in the browser and installs on a phone like an app. Arabic first (RTL), no account, no tracking, no build tools needed to use it.

**Live:** <https://zeyusss.github.io/nur/>

![Nur screens: today, Quran, adhkar, tasbih, settings](1-montage.png)

## What is inside

| Area | What it does |
| --- | --- |
| Prayer times | Calculated on the device, so it works offline. Four calculation authorities (Egyptian General Authority of Survey, Muslim World League, Umm al-Qura, ISNA), Shafi/Hanafi Asr, city list plus GPS. Countdown ring to the next prayer and a seven-day prayer log. |
| Prayer alerts | Optional chime and notification when a prayer time arrives while the app is open. |
| Quran | All 114 surahs with Tafsir al-Muyassar, verse-by-verse recitation with auto-advance, five reciters, adjustable text size, continue-reading marker, saved bookmarks, copy a verse, share a verse as an image card. |
| Search | Search surah names, and search verse text across every surah saved on the device. |
| Khatma plan | Pick 30 / 60 / 90 / 180 / 365 days. The home screen shows today's range (surah and verse), a progress bar and your streak. |
| Verse of the day | A different verse each day, with tafsir. Cached after the first load. |
| Adhkar | Morning, evening, after prayer, sleep and daily. Per-dhikr counters that reset each day. |
| Tasbih | Bead-ring counter with haptic feedback and a target. |
| Qibla | Compass using the device sensors, with the bearing computed for your location. |
| More | 99 names of Allah, Quranic duas, Hijri calendar with occasions, zakat calculator, missed-prayer (qada) counter. |
| Offline and install | Service worker caches the app. "Download the whole Quran" in Settings saves all surahs and tafsir for offline reading. Installable (PWA) on Android and iPhone. |

![Home and Quran](2-home.png) ![Reading a surah](3-quran.png)

## How it compares

Apps like Muslim Pro, Athan, Quran.com and Pillars each do one part well: prayer alerts, a serious reading experience, or privacy. Nur tries to put the daily loop in one place without ads or sign-in:

- No account, no ads, no analytics. Everything you save (bookmarks, counters, plan, prayer log) stays in the browser's local storage on your device.
- Prayer times and the Hijri date work with no internet.
- One screen shows the next prayer, today's Quran portion and the verse of the day.
- The design is hand-made (arches, lattice, star medallions) rather than a stock UI kit.

What it does not do, honestly: a web page cannot ring the adhan while the app is closed, it has no word-by-word view or memorisation mode, and it needs internet the first time you open each surah unless you download the Quran in Settings.

## Install on a phone

- **Android (Chrome):** open the link, tap the three dots, then "Install app".
- **iPhone (Safari only):** open the link in Safari, tap Share, then "Add to Home Screen".

## Project layout

```
index.html              the built app (one self-contained file, what GitHub Pages serves)
src/app.js              all views and logic (vanilla JS, no framework)
src/data.js             surah list, 99 names, adhkar, duas, cities, calculation methods
src/styles.css          design system and layout
src/fonts.css           Noto Kufi and Noto Naskh subsets, base64-encoded
src/template.html       page shell with the build placeholders
build.py                joins src/ into index.html (Python 3, standard library only)
manifest.webmanifest    PWA manifest
sw.js                   service worker (offline shell, runtime cache for Quran data and audio)
*-icon-*.png            app icons
NOTICE.md               third-party attributions and licenses
```

## Build and run

```bash
python3 build.py          # writes index.html
python3 -m http.server    # then open http://localhost:8000
```

The service worker needs `http://localhost` or `https`, so open it through the small server rather than by double-clicking the file.

To publish, enable GitHub Pages for the `main` branch, root folder.

## Data sources

- Quran text and tafsir: [AlQuran Cloud API](https://alquran.cloud/api) (text from [Tanzil](https://tanzil.net)).
- Recitation audio: [Islamic Network CDN](https://islamic.network), streamed and not stored here.
- Fonts: Noto Kufi Arabic and Noto Naskh Arabic (SIL OFL 1.1).

Full details and terms are in [NOTICE.md](NOTICE.md).

## Known limits

- The adhkar text was typed from well-known collections (Hisn al-Muslim) and has not been reviewed by a scholar. Please proofread before relying on it.
- The Hijri date uses the Umm al-Qura calendar and can differ by a day from Dar al-Ifta. Use the adjustment in Settings.
- The compass depends on the phone's sensors and should be calibrated by moving the phone in a figure eight.
- Prayer times are calculated, not official. Check against your local authority during Ramadan and for Fajr and Isha.

## License

MIT for the code and original artwork, see [LICENSE](LICENSE). Third-party items keep their own terms, see [NOTICE.md](NOTICE.md).
