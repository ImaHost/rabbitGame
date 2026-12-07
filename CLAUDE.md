# 토끼 마을 수비대 / BUNNY DICE DEFENSE (가제) — notes for Claude Code

Roguelite lane defense: roll dice → gold → buy anime-girl units → place on a 5×7 board → survive 20 waves.
Phaser 4 + TypeScript + Vite. All player-facing text is Korean.

## Commands
- `npm run dev` — dev server (http://localhost:5173)
- `npm run build` — subsets the bundled fonts (tools/subset_fonts.py), typechecks, builds to dist/
- `npm test` — vitest (game logic)
- `npm run sim -- --runs 500 --difficulty easy --meta none|full` — headless balance bot; `--set KEY=JSON` tries a constant without editing it
- `npm run fonts` — re-subset fonts after adding new Korean strings
- `npx tsx tools/fuzz.ts 200` — logic fuzzer with invariants; `python3 tools/ui_fuzz.py` — random taps on the built UI (needs `npx vite preview --port 4173`)
- `python3 tools/gameicons.py` — regenerate src/art/gameicons.ts from vendor/game-icons (CC BY 3.0, keep CREDITS.md in sync)

## Layout
- `SPEC.md` — game rules and the v2 UI spec (read before changing behaviour)
- `src/game/` — pure logic, no Phaser (`types.ts` is the contract; `constants.ts` holds balance knobs)
- `src/art/` — every texture is drawn procedurally with Canvas 2D (`registerArt`)
- `src/ui/` — Phaser scenes and HUD; `src/audio/` — procedural WebAudio SFX
- `tools/` — balance bot/sim, font subsetting, e2e screenshot script
- `NOTES-*.md` — decisions and known issues per area

## Working rules
- Phaser 4 API reference for agents: `node_modules/phaser/skills/` (official skill docs shipped with Phaser 4) — read the relevant folder before using an unfamiliar API.
- Look at the game after UI changes: the `playwright` MCP server in `.mcp.json` opens the dev server in a real browser (viewport 720×1280); `window.__dd.getController()` exposes the run for scripted checks.
- After changing balance numbers, run the sim for easy/none, easy/full, normal/none, hard/full. Targets: ~35%, ≥90%, ~10–20%, ~60–70% clear.
- Fonts are OFL (Pretendard, Jua); keep their licence files in public/fonts. Icons from game-icons.net need the CREDITS.md attribution in the shipped game.
