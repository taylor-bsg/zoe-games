# CLAUDE.md

Small learning games for Zoe, a kid who plays them on an iPad. Each game is
its own folder, built from a spec the user writes. The site is public at
https://taylor-bsg.github.io/zoe-games/.

## Decisions

- **Stack:** plain HTML, CSS, and JavaScript ES modules. No framework, no
  build step, no package.json, no npm dependencies. If a game ever needs a
  library (e.g. Phaser), ask the user first, then vendor one pinned file into
  the repo.
- **No external requests:** no CDNs, web fonts, analytics, or remote images.
  Everything ships in the repo. Pictures are emoji or inline SVG; sounds are
  synthesized, except a few short recordings the user asked for, in
  `shared/sounds/` (AAC `.m4a`, mono). A recording must be free to use (CC0
  or public domain), with its source in `sound.js` next to where it plays.
  The one exception is Zoe's Bank (`05-bank`), which talks to the Google
  script whose link a grown-up enters in its settings.
- **No bank links in the repo:** never commit a sheet's link or id, or a
  script's link, not even in a spec, a test, or a commit message. They work
  like passwords. A bank link is entered on each device and saved only there.
  The script asks for one sheet only (`@OnlyCurrentDoc`), at the user's wish;
  don't widen that. Before committing, this must print nothing:
  `git grep -nE '(spreadsheets|file)/d/[A-Za-z0-9_-]{20}|/macros/s/[A-Za-z0-9_-]{20}'`
- **Hosting:** GitHub Pages serves the root of `main` at
  https://taylor-bsg.github.io/zoe-games/. The site lives under `/zoe-games/`,
  so every URL is relative (`../shared/base.css`, `01-times-table/`), never
  starting with `/`.
- `.nojekyll` (empty) makes Pages serve files as-is.
- **Versioned URLs:** Pages lets browsers cache each file for 10 minutes,
  each on its own clock, and a reload refreshes the page but not its
  still-fresh scripts. So every reference to our own JS and CSS (`src`,
  `href`, and every `import`, including the examples in comments) ends in
  `?v=` plus the `version.js` version, and a page always loads scripts from
  its own release. Keep them all identical: a module imported under two
  URLs runs twice, so sound.js would end up with two separate states. See
  Versions below.
- **No service worker yet;** offline support comes later.
- **Home Screen app:** every page links the root `manifest.webmanifest`
  (`display: standalone`, `start_url` and `scope` `"./"`) and
  `icons/apple-touch-icon.png`, so Add to Home Screen gives an icon that opens
  like an app, without Safari's toolbars. There's no back button there, so
  every game screen has a Home button.
- **Icons** are placeholders (a gold star with a "Z" on the site's gradient)
  drawn with a CoreGraphics script. Replacements must be opaque PNGs:
  `apple-touch-icon.png` 180×180, `icon-192.png`, `icon-512.png`.

## Layout

```
index.html            launcher: one big tile per game, mute toggle, version in a corner
games.js              registry: id (= folder name), title, emoji, description
version.js            version string, shown small on the launcher
manifest.webmanifest
icons/                apple-touch-icon.png (180), icon-192.png, icon-512.png
shared/base.css       layout, type, buttons, keypad styles, iPad fixes
shared/keypad.js      big on-screen number pad
shared/sound.js       Web Audio effects, unlock, mute
shared/speech.js      reads text aloud with the device's voice
shared/storage.js     per-game save/load
shared/celebrate.js   confetti/star burst
shared/coins.js       coins: earned by games, spent in the store
shared/sounds/        the few recorded sounds (the monkey's call)
store/                Squishy Store: plush dragons in 3D, bought with coins, and
                      shelf.html, the ones she has bought, with a monkey maze
                      fun mode (SPEC.md)
template/             minimal working game to copy for new games; not in games.js
NN-skill/             one folder per game: SPEC.md, index.html, game.js
```

## Rules for future work

- Each game folder (`NN-skill`, e.g. `01-times-table`) has `SPEC.md` (the
  source of truth, written by the user), `index.html`, and `game.js`, and is
  registered in `games.js`.
- **New game workflow:**
  1. Read `SPEC.md`. If the spec arrives in chat, first save it verbatim as
     `NN-skill/SPEC.md`.
  2. Ask the user about anything behavioral it leaves open (what counts as
     right, difficulty, rewards, when a session ends). Don't guess those.
  3. Copy `template/index.html` and `template/game.js` into the folder,
     keeping the user's `SPEC.md`. Set `GAME_ID` to the folder name and change
     the title.
  4. Build the game.
  5. Register it in `games.js`.
  6. Bump the version everywhere (see Versions): minor for a new game,
     patch for a fix.
  7. Commit as `NN-skill: summary`.
- **Coins:** games pay through `coins.earn(GAME_ID, n)`. How much and for
  what is the user's call; record it in the game's `SPEC.md`. Store items
  live in `store/items.js`. Never change an item's id, since purchases are
  saved by id. After adding a squishy or changing one's size or flair, open
  `store/fit-check.html` (served locally) to confirm every squishy still
  fits the view.
- For small presentation choices the spec doesn't cover (colors, emoji,
  wording, layout, timings), decide and list them under "Implementation notes"
  at the end of that game's `SPEC.md`.
- **Default feel,** unless a spec says otherwise: immediate feedback;
  encouraging and gentle on wrong answers (soft sound, orange rather than red,
  "try again" wording, no lost progress); big readable text.
- **Games can share data.** Zoe Writes (`03-writing`) uses Zoe Spells'
  word lists (`02-spelling/words-*.js`) and reads its saved `unlocked` and
  `missed`. Changing those changes Zoe Writes too.
- **Zoe Divides (`04-division`) is a copy of Zoe Multiplies**
  (`01-times-table`), not shared code. When a rule or fix in one should
  apply to the other, change both, and ask if it isn't clear.
- **Keep `shared/` APIs backward-compatible.** Additions are fine. If
  something must change, update and recheck every game.
- **The site is public:** no personal details about Zoe (last name, photos,
  school, location), including in specs, comments, and commit messages.
- **Avoid the newest web APIs;** the iPad may not run the latest iPadOS.
  Target Safari 15 (iPadOS 15). Anything newer needs a fallback, the way
  `base.css` puts `100vh` before `100dvh`. Examples that need a guard:
  `:has()`, `<dialog>`, CSS nesting, container queries, `Array.prototype.at`,
  `structuredClone`, view transitions.
- **Devices:** Zoe plays on an iPad, in portrait and landscape, and on a
  Chromebook. Phones are supported in portrait only (the user's call,
  2026-11-04), so a phone turned sideways needn't fit.
- **Test before committing** (see Testing): the game in portrait and
  landscape (on a phone, portrait only), `/template/` after any change to
  `shared/`, and the launcher.

## Versions

`version.js` holds the release number, shown on the launcher, and every
internal URL repeats it as `?v=`. To go from 0.2.4 to 0.2.5:

```
grep -rl '0\.2\.4' --include='*.js' --include='*.html' . | xargs sed -i '' 's/0\.2\.4/0.2.5/g'
grep -rhoE '\?v=[0-9.]+' --include='*.js' --include='*.html' . | sort | uniq -c   # one version only
```

## How a game page works

Start from a copy of `template/`. The pattern:

- `<head>` has the same meta tags and links as `template/index.html`: the
  viewport with `viewport-fit=cover`, `format-detection` off, the
  `apple-mobile-web-app-*` tags, `theme-color`, `../manifest.webmanifest`,
  `../icons/apple-touch-icon.png`, and `../shared/base.css`. CSS for one game
  only goes in a `<style>` there.
- `<body ontouchstart="">`: iOS applies `:active` press styles only when the
  page has a touch listener.
- One `.page.fit` (exactly one screen, never scrolls) holds a `.topbar`, with
  the Home button (`href="../"`) on the left, and `.screen` sections (start,
  play, done) switched with the `hidden` attribute.
- The Start button's click handler calls `sound.unlock()`. iOS plays nothing
  until a tap does this, and `pointerdown` doesn't count.
- Answers come from `createKeypad`, never an `<input>`: the iPad keyboard
  covers too much of the screen. For free text, as in Zoe's Bank, keep the box
  and its button at the top, clear of the keyboard and the bar above it, and
  give the box 16px text or bigger, or iOS zooms in.
- Right answer: `is-correct` on the answer, `sound.correct()`, `stars(el)`.
  Wrong answer: `is-wrong`, `sound.wrong()`, a kind message, then a retry.
  End of a round: `sound.celebrate()` and `confetti()`.
- Progress: `storage.load(GAME_ID, defaults)` at startup and
  `storage.save(GAME_ID, data)` whenever it changes.

## Shared pieces

Each file's header comment documents its API. In brief:

- **base.css:** palette and sizes as CSS variables (`--sun`, `--green`,
  `--ink`, `--tap` = 64px, `--key`); `ui-rounded` system font first; `.page`
  (100dvh with safe-area padding, portrait and landscape), `.page.fit`,
  `.topbar`, `.screen`, `.card`, `.big-emoji`; buttons `.btn`, `.btn-big`,
  `.btn-icon`, `.btn-white`, `.btn-green`, all at least 64px; keypad styles;
  feedback classes `.is-correct` and `.is-wrong`. iPad fixes:
  `touch-action: manipulation`; no text selection, long-press callouts, drag,
  or tap highlight; `overscroll-behavior: none`. Nothing depends on hover.
  Text on the colored background is white; light surfaces use `--ink`.
- **keypad.js:** `createKeypad(container, { display, maxLength, digitsOnly,
  decimal, onSubmit, onChange })` returns `{ value, clear(), setEnabled(on), display }`.
  Digits 0-9, backspace, a check key that submits, and an answer display;
  keys at least 72px; acts on `pointerdown`; also takes digits, Backspace,
  and Enter from a physical keyboard. `digitsOnly` drops backspace and the
  check key, for games that check answers in `onChange` as they're typed.
  `decimal` swaps the check key for a ".", for money.
- **sound.js:** `unlock()`, `correct()`, `wrong()`, `celebrate()` (a
  fanfare), `cheer()` (crowd, claps, and "woo!"s), `trumpet()` (a royal
  fanfare), `zap()` (lightning: a sharp crack and a short, rattling boom), `bounce()`
  (a crack and a "boing", for a bolt that bounces off), `coin()` (a "ching"),
  `squeak()` (a squeaky toy), `whee()` (a slide whistle), `hop()` (a soft
  "hup"), `monkey()` (a recorded chimpanzee call), `isMuted()`,
  `setMuted(on)`. `unlock()` sets Safari's audio session to "playback" (iOS
  17 and later), so sounds play through the iPad's silent mode, like the
  read-aloud voice does. The launcher's speaker button turns everything
  off. All but `monkey()` are synthesized with Web Audio; it plays a file
  from `shared/sounds/`, fetched the first time. Mute is site-wide and
  remembered; the launcher has the toggle.
- **speech.js:** `speak(text)` and `stop()`, using the Web Speech API's
  built-in voices (US English, no network). The first `speak()` must come
  from a tap, such as the Start button. It's silent while muted.
- **storage.js:** `load(gameId, defaults)` returns the defaults overlaid with
  any saved fields; `save(gameId, data)`; `clear(gameId)`. One JSON object per
  game under `zoe-games:<gameId>` in localStorage, all inside try/catch. Games
  must work when nothing is saved, and saved data can vanish. Also, the Home
  Screen app and Safari keep separate storage.
- **coins.js:** `earn(source, n)`, `balance()`, `spend(item, price)`,
  `owns(item)`, `purchases()` (every `{ item, price, at }`, oldest first),
  `totals()` (earned, spent, balance), and `ICON`, a gold coin
  SVG to show next to amounts (not the 🪙 emoji, which is silver). Earned
  coins are kept per source (a game id) and purchases as a list, under
  `zoe-games:coins`.
- **celebrate.js:** `coins(elementOrPoint, n)` floats "+n" and a coin. Also
  `stars(elementOrPoint)` for a small burst, `confetti()`
  for a big party, and `zip(emoji?)`, which sends a random cute animal
  zipping across the screen. All three are overlays that ignore taps and
  remove themselves.

## Testing

From the repo root:

```
python3 -m http.server
```

- On the computer, open http://localhost:8000/. The keypad also takes number
  keys, Backspace, and Enter.
- On the iPad, on the same Wi-Fi, open `http://<computer's local IP>:8000/` in
  Safari. On a Mac, `ipconfig getifaddr en0` prints the IP. Allow incoming
  connections if macOS asks.
- `/template/` exercises every shared piece.
- Touch can behave differently on an iPad than in a desktop browser,
  especially long presses and swipes. Check those on the iPad, or in an iPad
  simulator from Xcode.
- After a push, Pages takes a minute or two to deploy, and the iPad may keep
  cached files for about 10 minutes. The version on the launcher shows which
  version it has.
