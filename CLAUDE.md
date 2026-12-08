# 토끼 마을 수비대 / BUNNY DICE DEFENSE (가제) — notes for Claude Code

Roguelite lane defense: roll dice → gold → buy anime-girl units → place on a 5×7 board → survive 20 waves.
v0.8: the battle screen is 1920×1080 LANDSCAPE (village left, dungeon gate right, 5 lanes; `src/ui/game/layout.ts`). Title / village / result screens are still the 720×1280 portrait design shown in a centred column (`src/ui/portrait.ts`).
Phaser 4 + TypeScript + Vite. All player-facing text is Korean.

## AI 협업 (Claude Code의 역할)
- 공통 규칙 `docs/AI-WORKFLOW.md`, 디자인 `docs/DESIGN_SYSTEM.md`, 화면 기준 `docs/UI_GUIDE.md`, 작업 목록 `docs/TASKS.md`. Codex용 규칙은 `AGENTS.md`.
- Claude Code 담당: 게임 로직(`src/game/**`), 테스트, 밸런스, 통합, 환경 구축. 작업 공간 `game-system`.
- 지휘 탭: 사용자는 Orca의 `main` 탭 Claude 대화 하나에서 모든 작업을 시키고 지켜본다. Codex 작업은 여기서 Orca 오케스트레이션(orchestration 스킬)으로 main 워크트리(`--worktree current`)에 넘기고(ui-ux 워크트리는 안 씀, Codex 작업 중엔 main에서 `git commit -a` 금지), 완료 보고를 받아 검수·병합까지 여기서 한다. 다른 에이전트에 보낼 때마다 사용자에게 확인. 전체 현황은 `npm run status`.
- UI 구현(`src/ui/**`, `src/art/**`)은 Codex 담당. 승인된 UI 시안을 임의로 다시 디자인하지 않는다. UI에 필요한 데이터·이벤트는 `docs/UI_GUIDE.md`에 적어 전달한다.
- 원격 push와 `main` 병합, 파괴적 git 명령은 사용자 승인 후에만 한다. 코드 주석과 작업 보고는 한국어.

## Commands
- `npm run dev` — dev server (http://localhost:5173)
- `npm run build` — subsets the bundled fonts (tools/subset_fonts.py), typechecks, builds to dist/
- `npm test` — vitest (game logic)
- `npm run sim -- --runs 500 --difficulty easy --meta none|full` — headless balance bot; `--set KEY=JSON` tries a constant without editing it
- `npm run fonts` — re-subset fonts after adding new Korean strings
- `npm run desktop` — build and open the Electron desktop app (`desktop/`, serves dist/ over app://); `npm run desktop:pack` → `release/BunnyDiceDefense-win32-x64/`. `DD_SMOKE=<png>` makes it capture after load and exit 1 on console errors
- `npx tsx tools/fuzz.ts 200` — logic fuzzer with invariants; `python3 tools/ui_fuzz.py` — random taps on the built UI (needs `npx vite preview --port 4173`)
- `python3 tools/gameicons.py` — regenerate src/art/gameicons.ts from vendor/game-icons (CC BY 3.0, keep CREDITS.md in sync)

## Layout
- `SPEC.md` — game rules and the v2 UI spec (read before changing behaviour)
- `src/game/` — pure logic, no Phaser (`types.ts` is the contract; `constants.ts` holds balance knobs)
- `src/art/` — textures. v0.7: watercolor illustrations (`public/art/wc/*.webp`, listed in `src/art/wc-manifest.json`) are drawn into the existing texture keys by `src/art/watercolor.ts`; anything without one falls back to the procedural Canvas 2D art (`registerArt`)
- `src/ui/` — Phaser scenes and HUD; `src/audio/` — procedural WebAudio SFX
- `tools/` — balance bot/sim, font subsetting, e2e screenshot script
- `NOTES-*.md` — decisions and known issues per area

## Watercolor art pipeline (MiniMax image-01)
- Jobs: `art-gen/jobs-watercolor/*.json` (prompt style string at the end of each). The generator `tools/minimax/gen.py` runs on the art PC via `MiniMax-그림생성기.bat` (watch mode, 4 variants per job). Never commit or read the API key file.
- Pick one variant per asset in `art-gen/wc-picks.json`, then `python3 tools/wc_build.py <folder with wc-*.jpg>` → background removal (`tools/cutout.py`), downsizing, `public/art/wc/` + manifest.

## Working rules
- Phaser 4 API reference for agents: `node_modules/phaser/skills/` (official skill docs shipped with Phaser 4) — read the relevant folder before using an unfamiliar API.
- Look at the game after UI changes: the `playwright` MCP server in `.mcp.json` opens the dev server in a real browser (viewport 1920×1080); `window.__dd.getController()` exposes the run for scripted checks.
- After changing balance numbers, run the sim for easy/none, easy/full, normal/none, hard/full. Targets (v0.9): ~60–65%, ≥90%, ~15–25%, ~60–70% clear.
- Fonts are OFL (Pretendard, Jua); keep their licence files in public/fonts. Icons from game-icons.net need the CREDITS.md attribution in the shipped game.
