# AI 협업 규칙 (rabbitGame)

## 역할
| 담당 | 책임 | 제한 |
| --- | --- | --- |
| 사용자 | 게임 방향, 우선순위, 최종 승인 | 병합·배포 결정 |
| Claude Code | 게임 로직, 전투, 스테이지, 적 AI, 데이터 모델, 성능, 통합 테스트, 환경 구축·통합 | 승인된 UI 시안을 임의로 다시 디자인하지 않음 |
| ChatGPT (웹) | 화면 시안, 아트 디렉션, 캐릭터·배경·아이콘 이미지, 스크린샷 검수 | 로컬 파일 접근이나 Orca 제어를 전제로 하지 않음 |
| Codex | 승인된 시안의 UI 구현, HUD, 메뉴, 인벤토리, 에셋 적용, 시각 검증 | 게임 규칙·데이터 구조를 독단으로 바꾸지 않음 |
| Orca | 세션 관리, 작업 공간 분리, 진행 확인 | 자동 협업 기능은 공식 지원 확인과 테스트 후 사용 |

## 파일 담당
| 경로 | 담당 |
| --- | --- |
| `src/game/**`, `tests/**`, `tools/sim.ts`, `tools/bot.ts`, `tools/fuzz.ts`, `SPEC.md`, `NOTES-logic.md` | Claude Code |
| `src/ui/**`, `src/art/**`, `NOTES-ui.md`, `NOTES-art.md`, `docs/UI_GUIDE.md` | Codex |
| `public/art/**`, `art-gen/**`, `docs/design/**` | ChatGPT가 만든 그림을 사용자가 승인하면 Codex 또는 Claude가 넣음 |
| `docs/AI-WORKFLOW.md`, `docs/TASKS.md`, `docs/DESIGN_SYSTEM.md`, `CLAUDE.md`, `AGENTS.md` | Claude Code (변경 시 사용자 승인) |

경계를 넘는 작업이 필요하면 먼저 `docs/TASKS.md`에 이유와 필요한 인터페이스를 적습니다. 같은 파일을 동시에 고치지 않습니다.

## 작업 공간
- `game-system` — Claude Code (게임 기능)
- `main` — Codex (UI 구현). 사용자가 main 탭에서 같이 볼 수 있게 main 워크트리에서 작업하고 로컬 커밋만 합니다. `ui-ux` 워크트리는 더 쓰지 않습니다.
- `integration` — 통합 확인이 필요할 때만
- 작업 지시·진행 확인·검수·병합은 `main` 탭의 Claude Code 대화 한 곳에서 합니다. Claude가 Orca로 Codex에게 작업을 넘기고, 완료 보고를 받아 사용자에게 정리해 전합니다. 전체 현황은 `npm run status`.
- 각자 Git 워크트리에서 작업합니다. 시작 전에 `git status`로 커밋 안 된 변경을 확인하고 보존합니다.
- 강제 push, `reset --hard`, `clean`, 브랜치 삭제는 사용자 승인 없이 하지 않습니다. 원격 push와 `main` 병합도 사용자 승인 후에 합니다.

## 흐름
1. 사용자가 목표를 정합니다.
2. Claude가 코드와 제약을 분석하고, UI에 필요한 데이터·이벤트·화면 상태를 `docs/TASKS.md`와 `docs/UI_GUIDE.md`에 적습니다.
3. ChatGPT 웹에서 현재 스크린샷을 보고 시안과 이미지를 만듭니다. 사용자가 승인한 것만 `docs/design/`(시안)과 `public/art/`(에셋)에 저장합니다.
4. Codex가 `main` 워크트리에서 구현하고, 실행 화면을 캡처해 시안과 비교합니다(여백, 정렬, 가독성, 클릭 영역, 잘림).
5. Claude가 로직이 깨지지 않았는지 확인하고(`npm test`, `npm run sim`) 통합합니다.
6. 사용자가 확인하고 승인합니다.

ChatGPT 웹과 Codex CLI는 별개입니다. ChatGPT가 만든 이미지는 자동으로 전달되지 않으니, 사용자가 파일로 저장해 저장소에 넣습니다.

## 작업 전달 양식
```markdown
## 작업 ID: UI-001
- 담당: Codex
- 목표:
- 입력: 현재 화면 캡처, 승인된 시안, 관련 에셋 경로
- 변경 허용 범위: (파일 경로)
- 변경 금지 범위: 전투 계산, 게임 상태 규칙, 저장 데이터
- 의존성:
- 완료 기준: 1024×576에서 잘림 없음, 기존 기능 정상, 전후 스크린샷과 테스트 결과
- 상태: 대기 / 진행 / 검수 / 완료
```
