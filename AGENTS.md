# rabbitGame — Codex 작업 규칙 (AGENTS.md)

이 저장소는 여러 AI가 역할을 나눠 작업합니다. 공통 규칙은 `docs/AI-WORKFLOW.md`, 디자인 기준은 `docs/DESIGN_SYSTEM.md`, 화면별 구현 기준은 `docs/UI_GUIDE.md`, 작업 목록은 `docs/TASKS.md`에 있습니다. 작업 전에 네 문서를 먼저 읽으세요.

## Codex의 역할: UI/UX 구현
- 승인된 시안과 디자인 시스템에 맞춰 실제 화면을 구현합니다: HUD, 메뉴, 인벤토리, 에셋 적용, 화면 크기 대응, 시각 검증.
- 작업 공간: `main` 워크트리(`main` 브랜치). 사용자가 main 탭 한 곳에서 모든 작업을 보기 때문입니다. 로컬 커밋만 하고 push는 하지 않습니다(검수 후 Claude가 push).

## 수정해도 되는 곳
- `src/ui/**` (Phaser 씬, HUD, 위젯, 레이아웃)
- `src/art/**` (UI 텍스처를 그리는 코드, 수채화 그림을 텍스처에 넣는 코드)
- `public/art/**` (승인된 이미지 에셋)
- `docs/UI_GUIDE.md`, `docs/design/**`, `NOTES-ui.md`, `NOTES-art.md`

## 수정하면 안 되는 곳 (Claude Code 담당)
- `src/game/**` — 게임 규칙, 전투 계산, 데이터, 저장 형식. `src/game/types.ts`의 `RunSnapshot`, `GameEvent`, `RunController`는 읽기 전용 계약입니다.
- `tests/**`, `tools/sim.ts`, `tools/bot.ts`, `src/game/constants.ts`(밸런스 수치)
- UI에 필요한 데이터나 이벤트가 없으면 직접 만들지 말고 `docs/TASKS.md`에 요청을 적으세요.

## 확인 방법
- `npm install` → `npm run dev` (http://localhost:5173), `npm run build`, `npm test`
- 화면은 1920×1080 캔버스를 비율 유지로 맞춥니다. **1024×576에서도 잘리지 않고 글자가 읽혀야 합니다** (브라우저 창을 1024×576으로 줄여 캡처).
- 작업 후 전/후 스크린샷을 `docs/design/`에 남기고, `npm test`와 `npm run build` 결과를 보고합니다.

## 공통 금지
- 강제 push, `reset --hard`, `clean`, 브랜치 삭제 같은 파괴적 명령은 사용자 승인 없이 실행하지 않습니다.
- 원격 push와 `main` 병합은 사용자 승인 후에만 합니다.
- API 키 파일(`tools/minimax/claude_desktop_config.json`, `api_key.txt`)은 읽거나 커밋하지 않습니다.
- 코드 주석과 작업 보고는 한국어로 씁니다.
