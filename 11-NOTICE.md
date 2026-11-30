# Notices and attributions

The MIT license in `LICENSE` covers the code and the original artwork in this
repository (the lattice pattern, star medallions, arch card, icons and share
card are drawn in code or in SVG paths written for this project). The items
below come from other people and keep their own terms.

## Fonts (embedded in `src/fonts.css`)

- **Noto Kufi Arabic** and **Noto Naskh Arabic**, Copyright The Noto Project
  Authors. Licensed under the SIL Open Font License 1.1
  (<https://openfontlicense.org>). The files in `src/fonts.css` are subsets
  converted to WOFF and base64-encoded. The OFL allows this, and the fonts are
  not sold on their own.

## Quran text, tafsir and audio (loaded at run time, not stored in this repo)

- **Quran text (Uthmani) and tafsir (Tafsir al-Muyassar)** come from the free
  [AlQuran Cloud API](https://alquran.cloud/api). The text originates from the
  Tanzil project (<https://tanzil.net>), which asks that the text is not
  altered and that Tanzil is credited.
- **Recitation audio** is streamed from the Islamic Network CDN
  (`cdn.islamic.network`). The recordings belong to their reciters
  (Mishary Alafasy, Mahmoud Khalil Al-Husary, Muhammad Siddiq Al-Minshawi,
  Abdul Basit Abdus Samad, Maher Al-Muaiqly). This project does not host or
  redistribute them.
- Please follow the terms on those sites if you fork this project and send
  real traffic to their servers.

## Adhkar and duas

- The adhkar follow well-known authentic collections (Hisn al-Muslim) and the
  duas are Quranic verses. The Arabic was typed in by hand for this project and
  **has not been reviewed by a scholar**. Please have it proofread before you
  rely on it or publish a fork.

## Prayer times, qibla and calendar

- Prayer times and the qibla bearing are computed on the device from standard
  astronomical formulas (sun declination, equation of time, great-circle
  bearing to the Kaaba). Calculation angles follow the published conventions
  of each authority (for example the Egyptian General Authority of Survey).
- The Hijri date uses the browser's `Intl` Umm al-Qura calendar. It can differ
  by a day from the date announced by Dar al-Ifta. Use the manual adjustment in
  Settings.

## Design reference

- The colour direction (cream, gold, brown, green) and the idea of arches,
  lattice and star medallions were inspired by a Quran app concept on Behance.
  No artwork, layout files or assets from it were used.
