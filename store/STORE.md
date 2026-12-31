# Eggstillion on Google Play: the store listing

Everything the Play Console's **Grow → Store presence → Main store listing** page asks for. The App content
forms are in `store/PLAY-FORMS.md`, and the release notes in `store/RELEASE-NOTES.md`.

## Text
| Language | File | Play language |
|---|---|---|
| English | `store/listings/en.md` | English (Australia) en-AU (default) and English (United States) en-US |
| Spanish | `store/listings/es.md` | Spanish (Latin America) es-419 |
| Portuguese | `store/listings/pt.md` | Portuguese (Brazil) pt-BR |
| German | `store/listings/de.md` | German de-DE |
| Indonesian | `store/listings/id.md` | Indonesian id |
| Russian | `store/listings/ru.md` | Russian ru-RU |
| Hindi | `store/listings/hi.md` | Hindi hi-IN |
| Japanese | `store/listings/ja.md` | Japanese ja-JP |
| Korean | `store/listings/ko.md` | Korean ko-KR |
| Chinese (Simplified) | `store/listings/zh.md` | Chinese (Simplified) zh-CN |

Each file has the app name (30 characters at most), the short description (80), the full description (4000),
the screenshot captions and the launch release notes. The 9 translations were drafted by Kiro from the game's own
translated words; have a native speaker read them along with the game before launch.

Add the translations under **Main store listing → Manage translations → Add your own translation text**.

## Graphics (all in `store/`)
| Asset | File | Play requirement |
|---|---|---|
| App icon | `icon-512.png` (made by `node tools/make-icons.mjs`) | 512 x 512 PNG |
| Feature graphic | `feature-graphic.png` (the farm with the logo and tagline, the same art as the studio website's banner) | 1024 x 500 |
| Phone screenshots | `screenshots/<code>-00.png` to `-07.png`, with captions in that language. `00` is the title screen with the tagline | 2 to 8, 1080 x 1920 |
| 7-inch tablet screenshots | `tablet/<code>-7in-01.png` to `-04.png` | 1200 x 1920 |
| 10-inch tablet screenshots | `tablet/<code>-10in-01.png` to `-04.png` | 1600 x 2560 |
| Video | `video/eggstillion-gameplay.webm` (31 seconds, portrait 1080x1920 at 60 fps, with the game's own music and sound effects) | A YouTube link |

The video shows the title screen, hatching chickens that walk to their coop, collecting eggs, holding Buy on Coop
Space, buying the Auto Hatchery, dressing up the rooster, evening turning to night, and buying a new farm. Upload it to
the studio's YouTube channel (Unlisted or Public, ads off) and paste the link under **Main store listing → Video**.
One video serves every language.

## Details
- **Category:** Game → Casual. **Tags:** Idle, Clicker, Tycoon, Farming, Pixel art, Offline.
- **Contact:** support@bustedpluggerstudios.com · **Website:** https://bustedpluggerstudios.com
- **Privacy policy:** https://bustedpluggerstudios.com/eggstillion/privacy.html

## Remaking the screenshots and video
The screenshots and video are made by Kiro with a browser script that plays the game with a prepared save (farm 12,
six coops, a dressed-up rooster) in each language at phone and tablet sizes, then adds the captions. Ask Kiro to remake
them after visible changes to the game.
