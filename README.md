# Starbloom — Gardens of the Cosmos

A 2–4 player engine-building card game for the living room. Gather starseeds, grow worlds, and attract constellation spirits.

## Ways to play
- **Play together on phones:** no TV. One phone opens a room and plays too; the others join with the code, QR or link. Every phone needs internet.
- **Share one device:** pass one phone or tablet around. Bots can fill empty seats.
- **Host on the TV:** open the game on the TV (or cast a laptop/tablet tab). Everyone scans the QR code or types the 4-letter room code on their phone. The first phone to join is the captain and can start the game.

Phones connect straight to the TV through WebRTC (PeerJS), so there's no game server to run, but the page has to be online at an address the phones can open.

## Running it
- **Locally:** run `powershell -ExecutionPolicy Bypass -File serve.ps1`, then open http://localhost:8080
- **For phones:** publish this folder on any static host (GitHub Pages, Netlify, …) and open that URL on the TV.

## Files
- `js/engine.js`: rules, card set, bot (pure JSON state)
- `js/art.js`: procedural SVG art for seeds, worlds, spirits and deck backs
- `js/app.js`: UI, animations, sound, TV/phone networking
- `js/music.js`: the background music, played live by a small synth (no audio files)
- `js/cast.js`: the Cast to TV button and the TV-only page (`?tv=1`)
- `css/style.css`: all styles

## Themes
Four looks, same rules: Starbloom (the original), **Arcanum** (occult lodge), **Tengriheim** (Turkic steppe + Viking north) and **Hyperbloom** (psychedelic). Pick one with the 🎨 Theme button on the title screen or in the ☰ menu; a hosted room's phones and a cast TV follow the host's theme. A link can open a theme directly: `?theme=arcanum`, or the short forwarders in `short/` (uploaded to the site root as /arcanum/, /tengriheim/, /hyperbloom/).
- `js/themes.js`: every theme's names, colours, fonts, sky and music, and the code that switches them
- `css/themes.css`: per-theme styles and the picker
- `skins/<theme>/`: the painted cards, patrons, deck backs, seed tokens, background and music
- `tools/skins/`: the exact prompts every picture and track was made from (Higgsfield: GPT Image 2.6, ElevenLabs Music v2.5), `build_manifest.js` to rebuild them, `convert.py` to turn the full-size originals (kept out of git in `skins-raw/`) into the WebP files
