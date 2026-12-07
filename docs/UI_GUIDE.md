# 화면별 UI 기준

승인된 시안이 생기면 `docs/design/`에 넣고 여기에서 연결합니다. 지금은 현재 구현 상태와 고칠 점입니다.

## UI가 읽는 데이터 (Claude 제공, 읽기 전용)
- `RunController.getState(): RunSnapshot` — 웨이브, 체력, 골드, 주사위, 상점, 유닛, 적, 시너지, 가방, 유물 (`src/game/types.ts`)
- `drainEvents(): GameEvent[]` — 연출용 이벤트. v0.9 추가: `killGold`(적 처치 골드), `reinforced`(전투 중 투입)
- 조작: `rollDice`, `buy`, `rerollShop`, `levelUpShop`, `move`, `sell`, `buyItem`, `equipItem`, `startBattle`, `chooseRelic`
- v0.9부터 전투 중에도 `buy`, `rerollShop`, `levelUpShop`, `buyItem`, 대기석 유닛의 `sell`과 빈 칸으로의 `move`가 됩니다. 전투 중인 유닛은 옮기거나 팔 수 없습니다.

## 화면
| 화면 | 파일 | 상태 | 고칠 점 |
| --- | --- | --- | --- |
| 전투 | `src/ui/scenes/GameScene.ts`, `src/ui/game/*` | 가로 1920×1080. 상단 간판과 하단 패널 정렬, 공통 크림 상점 카드와 기능별 버튼 색 적용 | 수채화 아이템·유물과 기존 HUD 아이콘의 그림체 통일(ART-001) |
| 타이틀 | `src/ui/scenes/TitleScene.ts` | 세로 디자인을 가운데 띠로 표시 | 가로로 다시 배치 |
| 마을 꾸미기 | `src/ui/scenes/MetaScene.ts` | 세로 띠 | 가로로 다시 배치 |
| 결과 | `src/ui/scenes/ResultScene.ts` | 세로 띠 | 가로로 다시 배치 |
| 유닛 정보·유물 선택·족보·확률 | `src/ui/game/panels.ts` | 720px 폭 디자인을 가운데 표시 | 가로에 맞게 넓히기 |

## 검수
- 1024×576과 1920×1080 두 크기로 캡처
- 잘림 없음, 글자 가독성, 버튼 클릭 영역, 캐릭터가 배경보다 잘 보이는지
- `npm test` 통과, `npm run build` 성공
