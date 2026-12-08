# 화면별 UI 기준

승인된 시안이 생기면 `docs/design/`에 넣고 여기에서 연결합니다. 지금은 현재 구현 상태와 고칠 점입니다.

## UI가 읽는 데이터 (Claude 제공, 읽기 전용)
- `RunController.getState(): RunSnapshot` — 웨이브, 체력, 골드, 주사위, 상점, 유닛, 적, 시너지, 가방, 유물 (`src/game/types.ts`)
- `drainEvents(): GameEvent[]` — 연출용 이벤트. v0.9 추가: `killGold`(적 처치 골드), `reinforced`(전투 중 투입)
- 조작: `rollDice`, `buy`, `rerollShop`, `levelUpShop`, `move`, `sell`, `buyItem`, `equipItem`, `startBattle`, `chooseRelic`
- v0.9부터 전투 중에도 `buy`, `rerollShop`, `levelUpShop`, `buyItem`, 대기석 유닛의 `sell`과 빈 칸으로의 `move`가 됩니다. 전투 중인 유닛은 옮기거나 팔 수 없습니다.
- SYS-001 히든 조합: 콩떡 3★ + 도토리 3★가 모이면 자동으로 숨은 토끼 `danggeun`(당근대장) 2★가 됩니다(`HIDDEN_RECIPES`). 이벤트 `hiddenMerged { uid, defId, consumed }` — 새 uid가 재료 한 마리 칸(보드 우선)에 생기고 재료 둘은 사라집니다. 지금은 화면이 일반 생성·삭제로만 처리하니, 발견 연출(별 합성보다 큰 효과·효과음·"숨은 토끼 발견!" 문구)이 필요합니다. `UnitDef.hidden === true`인 토끼는 상점에 나오지 않으니 시너지 구성원 목록(`hud.ts`의 members) 같은 도감성 표시에서는 숨겨 주세요. 당근대장은 수채화 그림이 없어 절차 그림으로 나옵니다.

## 화면
| 화면 | 파일 | 상태 | 고칠 점 |
| --- | --- | --- | --- |
| 전투 | `src/ui/scenes/GameScene.ts`, `src/ui/game/*` | 가로 1920×1080. 상단 간판과 하단 패널 정렬, 공통 크림 상점 카드와 기능별 버튼 색 적용 | 수채화 아이템·유물과 기존 HUD 아이콘의 그림체 통일(ART-001) |
| 타이틀 | `src/ui/scenes/TitleScene.ts` | 가로 1920×1080. 왼쪽에 로고와 토끼, 오른쪽에 난이도·시작·마을 버튼과 기록 | — |
| 마을 꾸미기 | `src/ui/scenes/MetaScene.ts` | 가로 1920×1080. 왼쪽 지도에서 건물을 고르고 오른쪽 패널에서 단계와 구매 조건 확인 | — |
| 결과 | `src/ui/scenes/ResultScene.ts` | 가로 1920×1080. 왼쪽에 승패와 최종 배치, 오른쪽에 보상·유물·기록, 하단에 이동·재시작 버튼 | — |
| 유닛 정보·유물 선택·족보·확률 | `src/ui/game/panels.ts` | 720px 폭 디자인을 가운데 표시 | 가로에 맞게 넓히기 |

## 검수
- 1024×576과 1920×1080 두 크기로 캡처
- 잘림 없음, 글자 가독성, 버튼 클릭 영역, 캐릭터가 배경보다 잘 보이는지
- `npm test` 통과, `npm run build` 성공
