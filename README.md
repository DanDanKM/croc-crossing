# 🐊 Croc Crossing: Top End Adventure

A learning adventure made for Felix (5) and Remi (3). It starts in Darwin and travels across the Top End to Timor-Leste, Indonesia and Papua New Guinea. Play it at **https://dandankm.github.io/croc-crossing/**. On an iPad, open it in Safari, then Share → Add to Home Screen. It works offline once it's been opened on wifi.

## What's in it

- **Journey map**: 9 places, each with its own animals, plants and a bonus game. At each place you meet the animals, learn an Indonesian word of the day, hop across the road and river to the right answers, play the bonus game, and finish with a quiz (Felix).
- **Felix** gets letters and sounds, spelling, sight words, rhymes, syllables, sentences (capital letters and full stops), plurals, describing words, nature, geography and basic Indonesian.
- **Remi** gets picture and voice mode: animals, colours, counting, the letter R and animal sounds. Cars stop for her, and she taps the answer to hop there.
- **👫 Felix + Remi**: team play on one iPad. They take turns (Remi taps the picture, Felix reads and spells), then play a team bonus game.
- **Smart practice**: each child's right and wrong answers are remembered, and the tricky letters, words and Indonesian words come back more often. The grown-ups page (⚙️) shows progress and what's being practised.
- **Seasons**: the six Top End seasons (Build-up, the Wet, Run-off, Knock 'em down, Cool dry time, Hot dry time) follow today's date. Each has its own weather and three daily surprises, and there's a shell bonus for a play streak.
- **🏞️ Sanctuary**: every animal you meet comes to live there. Spend shells on waterlilies, trees, nests, a canoe or a rainbow.
- **📷 Photo safari**: snap the animal that's asked for (reading practice). Photos go into the Field Guide, with golden shots for perfect timing.
- **Bonus games** (replay them any time from 🎮 Games):
  - 🎣 barra fishing
  - 📷 photo safari
  - 🍌 banana boat UB-19 river run (spell with letter buoys)
  - 🏄 surfing
  - 🦶 hacky sack (count to ten in English and Indonesian)
  - 🚗 car mission
  - 🥋 judo (bow, find the doing word, time the throw)
  - 🛹 skateboard and 🚲 BMX (grab the word you hear)
  - 🥁 clap-along (syllable beats, plus an Indonesian counting chant)

## Code

Plain HTML, canvas and JavaScript, with no build step.
- `content.js`: all the places, animals, words, seasons and phrases.
- `core.js`: audio, voices, progress, menus and the journey.
- One file per mode: `hop`, `map`, `fish`, `surf`, `car`, `safari`, `sanct`, `boat`, `skate`, `hacky`, `judo`, `clap`.
- `sw.js` + `manifest.webmanifest`: offline use and the home-screen icon.

## Voices

`tools/Build-Lines.ps1` turns `content.js` into `lines.js` (every spoken line, keyed). `tools/Generate-Voices.ps1` voices the new or changed lines with ElevenLabs, using the key from the `ELEVENLABS_API_KEY` user variable:
- Matilda (Australian) for the narrator, on the `eleven_v3` model (picked 05/12/26 from samples: the most Aussie)
- Charlie (Australian) for Uncle Tom, Nanay Pilar for Lola Lou's Tagalog words
- Gavrila for Indonesian words
- Laz (Australian) for Snappy the croc (was Clyde, American, until 05/12/26)

Voices are local or community voices, never American. Local words the voice gets wrong are sounded out for the voice only, in `$Say` at the top of Generate-Voices.ps1 (Larrakia = "Larrah-kee-ah", barramundi = "barra-mundy"); the screen keeps the real spelling. `tools/Make-Samples.ps1` makes a local comparison page (`voice-samples/`, gitignored) to try voices before re-voicing everything. Generate-Voices runs 4 requests at once and saves progress as it goes.

Without a clip, a PC uses its own voice and an iPad shows a caption. Test locally with `tools/Serve-Local.ps1` (http://localhost:8766/).

Larrakia and Kriol names stay hidden until they've been checked with someone local (⚙️ setting).

## v4 additions

- **Kid-first:** icon hints, short cards and a big ▶. The narrator carries the instructions, so no adult is needed. Each place is about 70% play: 3 quick hops, 2 bonus games and 1 quiz.
- **Maths:** counting, adding, taking away, more/less and patterns.
- **🤖 Robo-Croc code:** arrow paths, loops, fix the bug, and teach the robot (AI basics: robots learn from the examples we give them).
- **Keil Maritime:** 📋 Dad's boat check (Pegasus V, a sailing catamaran, Mackerel), ⛵ design a boat (balance maths), and the Cairns (new office) and Fremantle stops.
- **Family:** family members host the bonus games, with Pickles the dog as a buddy, 🥚 the chooks and Mr Spangles, and Tagalog words from Lola Lou.
- **🌙 Night fishing** on the banana boat: fill 5 moons to unlock squid jigging and big barra.
- **Music:** original backing tracks made with ElevenLabs Music (`tools/Make-Music.ps1`), quietly ducked under the voice, with a 🎵 toggle.
- **✈️ Plane mode:**
  - 🔊/🔇 quiet mode shows every spoken line as a caption, with no sound.
  - "1 hour" play limit.
  - The grown-ups page has a "Plane ready?" check plus Download all for offline use.
- **Larrakia names:** these stay in a local-only file (`larrakia.local.js`, gitignored) until Larrakia Nation gives consent to publish them.

## 📚 Local books

The Field Guide opens with **Our books**, a shelf of local books to read together. Tap a book to hear about it. The game only refers to the books; it doesn't retell their stories.
- *Witladla: My First Larrakia Animal Book* by Larrakia Elder Aunty June Mills (Artback NT, 2020). The barking owl at Darwin links to it, and the break card says it's story time.

To add a book, add it to `books` in `content.js` with a `bk_<id>` phrase. If the book has an `animal` link, also add a `bko_<id>` phrase.

## On a PC

The space bar clicks wherever the mouse is pointing, on cards, menus and in the games, so Remi can point and press space instead of clicking. Remi gets a big 👆 pointer. For Felix, space still jumps, casts or runs in the action games.

## Fun layer (`fun.js`)

- **Funny oopsies:** a wrong answer gets a silly gag (💨 toot, 🍌 slip or 🤪 boing) and a cheeky "try again" line. The right answer still glows after a miss.
- **Chaos:** in about every second game, Uncle Tom (car fart, burp, "wasn't me!", pinches a fish) or Mr Spangles (poo on the road, chases the croc) barges across the bottom of the screen. It never blocks a tap. Uncle Tom's lines use the ElevenLabs Charlie voice (`tom_*` keys).
- **Tap to skip:** tapping while the narrator talks skips to the question.
- Remi's character has pigtails and a bow.

## 🙂 Friends (ages 4 to 9) and the QR code
- The menu has a **Friend** button. Friends pick their age: **4** plays the easy level (like Remi), **5-6** the Felix level, **7-9** the Felix level with every place open. Progress is saved on that device as one friend profile (Grown-ups → Reset player clears it for the next friend).
- Friend praise lines use "mate" (`hi_guest`, `great_guest`, `super_guest`), and the easy letter question uses A ("for adventure") instead of R for Remi. `G.nameKey('great')` picks the right line for whoever is playing.
- **Share:** Grown-ups ⚙️ → *Share with friends* shows a QR code for `https://dandankm.github.io/croc-crossing/?friend=1`; `share.html` is a printable version. `qr.js` makes the code (no library, no network).
- The `?friend=1` link hides the Felix / Remi / Team buttons, and *Add to Home Screen* keeps it (index.html swaps in `manifest-friend.webmanifest`, whose start URL has `?friend=1`). Grown-ups → *Friend-only menu* turns it on or off by hand.

## 🔊 iPad audio (Dec 2026)
- One AudioContext (`latencyHint: 'playback'`) → master gain → limiter. `navigator.audioSession.type = 'playback'`. No `<audio>` elements and no device speech on iOS (both switch the audio session and make Web Audio stutter); a line with no clip shows as a caption there.
- One decode queue for voice and music; the line about to be spoken jumps the queue. Fetches time out (index 5 s, clips 8 s, music 20 s), and failures are retried rather than remembered.
- Voice stops with a 30 ms fade (no click), and each clip has a fallback timer in case `ended` never fires. Leading and trailing silence is trimmed at playback (`trimClip`), so lines follow on naturally.
- Music: silence and fade-outs are trimmed and the loop point is beat-matched, then crossfaded (1.5 s), so there is no dip every minute. The duck volume is only rescheduled when it changes.
- Watchdog: if the context is stuck ('interrupted', or 'running' with a frozen clock), the next tap builds a fresh one. `G.audioDebug()` shows the state.
- Service worker (`croc-shell-v10`): media is cache-first across all caches; the Baloo 2 font is cached the first time; wifi login pages are never cached as game files; cached clips are only tidied against a full voice list.
- Offline saving starts 4 s after opening, three files at a time in the gaps between narrator lines, two passes, and again when wifi comes back. The menu shows "✈️ Saving sounds for offline… N%" then "✈️ Ready to play offline ✓" (about 60 MB). It also asks the iPad to keep the storage (`navigator.storage.persist`).
