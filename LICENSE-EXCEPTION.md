# License Exceptions and Content Exclusions

## Additional Permission under GNU GPL version 3 section 7 (App Store Distribution)

As a special exception to the GNU General Public License version 3 (GPLv3), the copyright holders
of Zayto grant you permission to distribute this application, including modifications and
contributions, through the Apple App Store, Google Play Store, and similar digital distribution
platforms, even when those platforms impose standard platform terms or technical restrictions
(such as DRM) that would otherwise conflict with the GPLv3.

This exception applies solely to the source code of Zayto. If you remove this exception from a
modified version, you may no longer distribute that version through such platforms without
separate permission from all copyright holders.

## Content & Audio Exclusion (Šlomo Surayt)

The GPLv3 license and the exception above apply **exclusively to the source code and build
scripts** in this repository. They do **not** cover the Surayt/Turoyo linguistic corpus and
course materials originating from *Šlomo Surayt* (`https://textbook.surayt.com`), developed within
the Aramaic-Online Project (AOP) and the Surayt-Aramaic Online Project (SAOP) led by Prof. Dr.
Shabo Talay, Freie Universität Berlin, Bar Hebraeus Verlag / St. Ephrem Monastery, and project
partners (co-funded by Erasmus+).

Excluded repository artifacts and paths include:

- `mobile/assets/database/surayt.db` (compiled course database, texts, vocabulary, and translations)
- Course audio recordings and local/staged audio directories (`scraper/audio_cache/`, which is
  gitignored, and staged app audio under `mobile/android/app/src/main/assets/audio/` and
  `mobile/ios/audio/`)
- Extracted and curated *Šlomo Surayt* seed and corpus files (`scraper/surayt_seed.json` and
  `scraper/data/`)

These materials are used under two distinct legal bases:

1. **CC BY 4.0:** Materials published under Creative Commons Attribution 4.0
   (`https://creativecommons.org/licenses/by/4.0/`), which may be reused subject to full
   attribution, a link to the license, and an indication of changes.
2. **Additional written non-commercial educational permission:** Where specific course materials,
   translations, or recordings are not fully covered by CC BY 4.0, they are included in Zayto
   under a free, non-exclusive written permission granted by Prof. Dr. Shabo Talay / Freie
   Universität Berlin for non-commercial educational distribution via the Apple App Store and
   Google Play Store. That written permission is granted **solely to Zayto** and does **not**
   automatically transfer to forks, mirrors, or derivative projects.

## Fonts Exclusion (Google Noto Fonts)

The bundled Google Noto fonts (`Noto Sans` and `Noto Sans Syriac Western` in
`mobile/assets/fonts/` and `site/assets/fonts/`) are licensed separately under the SIL Open Font
License 1.1 (OFL-1.1).

## Brand Assets & Trademarks

The **Zayto** name, logos (`mobile/assets/images/zayto-logo.svg`, `site/assets/zayto-logo.svg`),
app icons (`mobile/assets/images/icon.png`, `mobile/assets/images/adaptive-icon.png`,
`mobile/assets/images/splash-icon.png`), store and marketing graphics under `docs/assets/`, and
website brand/screenshot assets under `site/assets/` (excluding `site/assets/fonts/`) are excluded
from the GPLv3 license. All rights reserved.
