# 🐓 Francis le Coq — Tamagotchi Telegram Mini App

A full Tamagotchi-style game playable directly inside Telegram. Raise **Francis**, a French rooster with his blue beret and glasses — feed him, play with him, keep him healthy, watch him evolve, and survive random events.

<p align="center">
  <img src="assets/sprites/coq_adulte.png" width="200" alt="Francis le Coq">
</p>

## 🎮 Features

- **5 evolution stages**: 🐣 Chick → 🐤 Little Rooster → 🐔 Teen Rooster → 🐓 Adult → 👴 Old
- **7 live stats**: Happiness, Hunger, Play, Energy, Health, Hygiene, Love
- **Care actions**: Feed, Play, Sleep, Cuddle, Heal, plus Toilet / Shower / Brushing
- **6 foods** with different effects
- **Mini-games**: Catch the grains, Catch the food, Roost Clicker, Tic-tac-toe, Mini Sudoku, Reading
- **Enclosure / farm**: buy hens, feed and clean the pen, collect eggs for coins
- **Random events** with timed choices: Foxes attack, Storm, Covid19 pandemic, Chantal's visit
- **Guided tour**: on first launch Francis himself explains, in a few speech bubbles, how to earn coins (his trick: Play → Roost Clicker) and how to spend them (`js/guide.js`, replayable from “More”)
- **Finds & album**: 20 little treasures (4 of them only on Mars) appear in the meadow depending on the weather, the time and the season; tap one and Francis runs to fetch it for coins. The album survives Francis (`js/finds.js`)
- **Garden**: flower bed, lantern, windmill, scarecrow, birdhouse and wishing well stand in the scene, follow the light, wind and snow, and each has a real effect (`js/garden.js`, drawings in `js/art.js`)
- **Living world**: sky, clouds, sun, moon phases, stars, wind, shadows and puddles are computed live and shared by the splash screen, the main scene and the enclosure
- **Living weather**: rain, thunderstorms, snow, mist, wind, rainbows and northern lights, following the real season (snow in winter, petals in spring, leaves in autumn)
- **Characters in relief**: lit by the sun, the moon and the lightning; everyone turns around in 3D (Francis, hens, foxes, Chantal, the hunter); Francis turns his head towards your finger, walks where you tap, gets wet, shivers in the snow and jumps at thunder
- **Housing upgrades**: Henhouse → Wooden house → Brick house → Castle → Palace → SpaceX
- **Mission to Mars**: as soon as Francis owns the SpaceX rocket, at any age, he can climb aboard for a one-way trip (lift-off, space, atmospheric entry, landing). The game then goes on (and he keeps growing) in a Martian scene, the rocket standing beside him: blue sunsets, two moons, dust storms, light gravity, a glass helmet, new finds and friendly visitors (`js/mars.js`; the landscape is rendered by `tools/mars.py`)
- **Bilingual**: English (default) / French, switchable instantly via flag buttons
- **$FRANC wallet gating**: connect a Solana wallet holding $FRANC to play unlimited
- **Save** via localStorage + Telegram CloudStorage

## 🌍 Languages

The game ships fully bilingual (English default / French). Players switch language with the 🇬🇧 / 🇫🇷 flag buttons on the splash screen; the whole UI, events, quests, journal, dialogue and mini-games refresh instantly. All strings live in `js/i18n.js` (a single dictionary with `en` / `fr` entries and a `t()` helper).

## 🔗 $FRANC wallet & unlimited mode

Wallet connection and $FRANC verification are handled by a **separate, shared web app** hosted in its own repository:

- Wallet app: `https://franclecoq.github.io/Wallet/connect-wallet.html` (repo `FrancLeCoq/Wallet`)
- Opened in-game as the Telegram mini-app `https://t.me/FrancisLeCoqBot/wallet`

> The wallet app is **not** part of this repository and must not be bundled here.

How it works in the game:
- A small padlock sits in the top bar, between the coins and the chick status.
  - **Closed padlock 🔒 (orange)** = no $FRANC detected.
  - **Open padlock 🔓 (green)** = $FRANC holder, unlimited mode unlocked.
- Tapping the padlock (or the splash holder badge) opens the wallet app. The Telegram back button returns to the game.
- The game calls the backend endpoint `POST /check-franc` with the Telegram `initData`, and re-checks automatically when the player returns to the game (visibility change) and every 20s.
- **With $FRANC** → unlimited play. **Without $FRANC** → the game ends after the Chick stage: the reaper appears and a bilingual message invites the player to connect a $FRANC wallet to unlock the holder features.

Backend (shared with the other Franc games): `https://mubqtnqulpyehkgubhnh.supabase.co/functions/v1`.

## 🎲 Random events

Events trigger during play, each with a ~10s intro animation, a choice, and a ~10s outcome animation:

- **Foxes** 🦊 — the pack gallops all over the field, circles Francis and leaps at him while he runs for his life. Hide Francis and call the hunter (pay a −10% pot tax, −5% with the scarecrow, coins fly away as he leaves) or risk it. The hunter runs in, fires warning shots into the sky and chases the foxes away; none is hurt.
- **Storm** 🌪️ — tornadoes roam the whole screen with heavy rain; hide Francis or "learn to fly".
- **Covid19** 🦠 — red/blue siren décor and floating viruses; vaccinate (viruses fade out) or refuse.
- **Chantal's visit** 👩‍🌾 — hug her (hearts) or collect the eggs (coins); the animation runs until she leaves.

The **alarm sound** (`assets/sounds/alarme.mp3`) plays for the full duration of the Storm, Foxes and Covid19 events (when game sound is on).

## 🚀 Deployment

### 1. Host on GitHub Pages

```bash
git clone https://github.com/FrancLeCoq/tamagotchi.git
cd tamagotchi
git push origin main
```

In the repo **Settings → Pages → Source**: `main` / `/ (root)`.
The game will be served at `https://franclecoq.github.io/tamagotchi/`.

### 2. Create / configure the Telegram bot

1. Talk to [@BotFather](https://t.me/BotFather) → `/newbot` (or reuse `@FrancisLeCoqBot`).
2. Configure the Mini App: `/newapp` → choose the bot → set the GitHub Pages URL.
3. Make sure the Tamagotchi mini-app short name and the `/wallet` mini-app are both registered under the same bot so the wallet flow works.

### 3. Run the bot (optional helper)

```bash
cd bot/
pip install python-telegram-bot

FRANCIS_BOT_TOKEN=your_token \
FRANCIS_WEBAPP_URL=https://franclecoq.github.io/tamagotchi/ \
python bot.py
```

## 📁 Project structure

```
francis-le-coq/
├── index.html              # Main game page
├── css/
│   └── style.css           # All styles (scene, animations, UI, events)
├── js/
│   ├── i18n.js             # Bilingual dictionary (EN/FR) + t() helper
│   ├── storage.js          # Save: localStorage + Telegram CloudStorage
│   ├── engine.js           # Game engine (stats, evolution, actions, $FRANC wallet)
│   ├── puppet_rigs.js      # Joints of each character (body, head, tail, wing, legs…)
│   ├── puppet.js           # Character animation engine (WebGL mesh, relief lighting, springs, gestures)
│   ├── renderer.js         # Visual rendering (scene, pet, gauges, countdowns, effects)
│   ├── weather.js          # Day/night cycle, climate (what the weather is) and light (how it lights everything)
│   ├── world.js            # Live scenery (WebGL): sky, clouds, landscape in the wind, snow, puddles, buildings
│   ├── ambiance.js         # Life in front of the scenery: rain, flakes, butterflies, birds, grass, lightning
│   ├── weather_imgs.js     # Weather sprite data
│   ├── farm.js             # Enclosure / hens / eggs
│   ├── minigames.js        # Mini-games
│   ├── foxes.js            # Fox pack of the fox event (galloping across, circling, pouncing, fleeing)
│   ├── hunter.js           # Hunter of the fox event (run, warning shots, chase, lookout)
│   ├── features.js         # Events, daily quests, journal
│   └── app.js              # Main controller
├── assets/
│   ├── sprites/            # Character sprites per stage
│   ├── relief/             # Relief map of each character (generated, see tools/)
│   ├── backgrounds/        # Scene + enclosure backgrounds
│   ├── events/             # Event art (foxes, hunter, Chantal)
│   ├── sounds/             # ferme.mp3 (ambient), rain.mp3, alarme.mp3 (events)
│   ├── video/              # Birth video
│   └── weather/            # Weather assets
├── tools/
│   ├── relief.py           # Generates assets/relief/ from the character images
│   └── decor.py            # Cleans the scenery images and generates the cloud texture
├── bot/
│   └── bot.py              # Telegram bot (launches the Mini App)
└── README.md
```

> Note: `connect-wallet.html` is intentionally **not** in this repo — it lives in the dedicated `FrancLeCoq/Wallet` repository and is shared across all Franc games.

## 🎯 Game mechanics

| Mechanic | Description |
|----------|-------------|
| Depletion | Stats drop in real time, even while offline |
| Interactions | A neglected rooster loses health and happiness |
| Evolution | Elapsed time + average stats threshold |
| Cooldowns | Each action has a reuse delay |
| Poops | Appear over time and must be cleaned |
| Events | Random timed events with branching outcomes |
| Death | When critical stats reach 0, or a fatal event choice |
| Gating | Without $FRANC, the game ends after the Chick stage |

## 🛠️ Tech notes

- Pure HTML / CSS / vanilla JS — no build step, no framework.
- Telegram-browser friendly: traditional `var` / `function` syntax, no ES modules.
- Sprite backgrounds are pre-processed (transparent) before integration.
- After adding or changing a character image, run `python3 tools/relief.py` (needs Pillow, NumPy, SciPy, imagequant and Node) to refresh its relief.
- Without WebGL the game falls back to the plain sky and flat characters. On slow phones the scenery loses detail first, so that Francis stays smooth.
- To preview a weather from the browser console: `Weather.setHour(22)` and `Weather.force={snow:1,ground:1,wind:.4}` (`null` to go back to normal).
- Deploy by uploading the files to GitHub Pages (drag & drop via the web UI works).

## 📜 Copyright & License

© 2026 [$FRANC by FRANCIS LE COQ]. Tous droits réservés. Ce jeu et son code source sont une création originale dans le cadre du projet $FRANC. Le code est fourni à titre de consultation. Toute reproduction, redistribution, modification ou réutilisation, totale ou partielle, sans autorisation écrite préalable de l'auteur est interdite. $FRANC / Le Coq Francis et leurs visuels sont des marques du projet.


© 2026 [$FRANC by FRANCIS LE COQ]. All rights reserved.
This game and its source code are proprietary works created for the $FRANC project.
The source code is made available for inspection purposes only. No part of this game, its source code, assets, or related materials may be copied, reproduced, distributed, modified, published, or otherwise reused without the prior written consent of the copyright holder.
$FRANC, Francis Le Coq, and all related names, logos, characters, and visual identities are trademarks and intellectual property of the project.

---

*Cock-a-doodle-doo! 🐓🇫🇷*
