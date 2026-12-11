# Duel Decision Maker

A three.js prototype of a duel that settles a decision: type a question and two options, then race a bot in split-screen first person to assemble a pistol, aim and fire first.

- Play: https://jza917.github.io/duel-decision-maker/
- Discord test app: Duel Decision Maker (application ID 1580882585058414685). The page completes the Embedded App SDK handshake when it is opened inside Discord.

## Layout

- `game/`: three.js source (`src/main.js`, `station.js`, `world.js`, `audio.js`, `hud.css`), assets, `build.sh`, and headless tests (`t_final.py`, `t_csp.py`).
- `blender/`: headless Blender (bpy 5.3) scripts and `.blend` files for the pistol parts, room, table, mat, mannequin and app icon.
- Branch `gh-pages`: the built site that GitHub Pages serves.

## Build

    cd game && npm install && ./build.sh

`site/` is the folder to publish. The script address carries a build hash because Discord's proxy caches scripts by URL.

## Credits

Pistol model: "pistol 9mm" by DJMaesen (https://sketchfab.com/bumstrum), CC BY 4.0, split into parts with an added breech and recoil spring.
Typefaces: Barlow Condensed and IBM Plex Mono (SIL Open Font License).
