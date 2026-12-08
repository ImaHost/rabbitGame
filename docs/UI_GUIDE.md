# 화면별 UI 기준

승인된 시안이 생기면 `docs/design/`에 넣고 여기에서 연결합니다. 지금은 현재 구현 상태와 고칠 점입니다.

## UI가 읽는 데이터 (Claude 제공, 읽기 전용)
- `RunController.getState(): RunSnapshot` — 웨이브, 체력, 골드, 주사위, 상점, 유닛, 적, 시너지, 가방, 유물 (`src/game/types.ts`)
- `drainEvents(): GameEvent[]` — 연출용 이벤트. v0.9 추가: `killGold`(적 처치 골드), `reinforced`(전투 중 투입)
- 조작: `rollDice`, `buy`, `rerollShop`, `levelUpShop`, `move`, `sell`, `buyItem`, `equipItem`, `startBattle`, `chooseRelic`
- v0.9부터 전투 중에도 `buy`, `rerollShop`, `levelUpShop`, `buyItem`, 대기석 유닛의 `sell`과 빈 칸으로의 `move`가 됩니다. 전투 중인 유닛은 옮기거나 팔 수 없습니다.
- SYS-001 히든 조합: 콩떡 3★ + 도토리 3★가 모이면 자동으로 숨은 토끼 `danggeun`(당근대장) 2★가 됩니다(`HIDDEN_RECIPES`). `hiddenMerged { uid, defId, consumed }`를 받으면 재료 둘이 새 유닛의 칸(보드 우선)으로 모이고, 빛과 효과음과 함께 “숨은 토끼 발견!” 문구와 토끼 이름이 뜹니다. `UnitDef.hidden === true`인 토끼는 시너지 구성원 목록과 타이틀 토끼 목록에서 제외합니다. 획득한 토끼는 유닛 정보 창에서 열어 볼 수 있습니다. 당근대장은 절차 그림으로 나옵니다.

- SYS-002 강화 도박: `enhanceQuote(uid) → { cost, chance } | null`(3★이면 null), `enhance(uid)`. 성공하면 별 +1, 실패하면 별 -1(1★은 유지). 준비 단계에선 모든 토끼, 전투 중엔 대기석 토끼만(판매와 같은 규칙). 이벤트 `enhanced { uid, ok, star }`. 강화 뒤 같은 별 3마리가 되면 바로 `merged`가 이어집니다.

- SYS-003 출신: `UnitDef.origin`(`village`·`meadow`·`night`·`sky`, 이름은 `ORIGIN_LABEL`)이 직업과 별개인 두 번째 특성입니다. 시너지 패널은 직업 6개를 3열 2줄, 출신 4개를 한 줄로 표시합니다. 툴팁은 `SynergyDef.roles` 또는 `origins`에 해당하는 공개 토끼를 보여 줍니다. 유닛 정보와 마을의 영입 공개 화면에 출신을 표시하고, 상점 카드는 직업과 확정 태그 옆에 공간이 있으면 출신 태그를 표시합니다.
- SYS-004 마을 스킬: 전투 중에만 쓰는 스킬 2개(`VillageSkillId` = `carrotBomb`·`cheer`, 이름은 `VILLAGE_SKILL_LABEL`). 남은 횟수는 `snapshot.villageSkills[id]`(전투마다 `VILLAGE_SKILL_USES`=1회로 다시 참), 호출은 `controller.useVillageSkill(id, lane?)`. 당근 폭탄은 줄(0–4)을 골라 그 줄 적에게 최대 체력의 20%(보스 8%) 마법 피해, 응원은 보드 토끼 전원 공격 속도 +30% 6초. 성공하면 이벤트 `villageSkill { id, lane, targets }`(폭탄이면 맞은 적 uid, 응원이면 토끼 uid)와 폭탄 피해의 `damage` 이벤트가 나옵니다. 준비 단계·횟수 소진·잘못된 줄이면 `ActionResult.reason`으로 거절.
- SYS-005 전투 주사위: 준비 단계에서 굴린 뒤 `controller.channelDie(index)`로 주사위 하나를 바치면, 그 눈만큼 골드를 내고 이번 웨이브 보드 토끼 공격력이 눈×4% 오릅니다(6이면 +24%). 웨이브당 1번, 바치면 주사위가 잠겨 재굴림 불가. 상태는 `dice.battleDie`(바친 주사위 번호, 없으면 null)와 `dice.battleAtkPct`(0.24 = +24%), 다음 준비 단계에서 초기화. 이벤트 `dieChanneled { index, value, atkPct }`. 굴리기 전·두 번째·골드 부족이면 `ActionResult.reason`으로 거절.
- ENV-002 데스크톱·설정: 데스크톱 빌드(`npm run desktop`, 포장은 `npm run desktop:pack`)에서만 `window.desktop`이 있습니다(`src/desktop.d.ts`). `setFullscreen(on)`, `isFullscreen()`, `setWindowSize(w, h)`(창 모드, 최소 960×540), `quit()`. 웹에서는 `undefined`이므로 `window.desktop?.`으로 확인하고, 웹에서 전체 화면은 브라우저 Fullscreen API를 씁니다. 음량은 `sfx.volume`(0–1)과 `sfx.setVolume(v)`, 음소거는 기존 `sfx.muted`·`setMuted`이며 둘 다 저장됩니다. 데스크톱에서 F11·Alt+Enter는 이미 전체 화면을 전환합니다.
- SYS-006 출발 준비: 마을 업그레이드 4개(당근 꾸러미·돌담·신병·마을 보물)가 능력치 대신 런 시작 선택지를 해금합니다. 해금 목록 `unlockedStartPerks(meta) → StartPerkId[]`(`gold`·`hp`·`rareUnit`·`relic`), 이름·설명은 `START_PERK_LABEL[id]`. 런을 만들 때 고른 값을 `createRun({ ..., startPerk })`로 넘기면 적용되고(해금 안 된 값은 무시), 적용된 값은 `snapshot.startPerk`(없으면 null). 레어 토끼는 대기석에, 유물은 `relics`에 들어간 채로 시작합니다. 마을 회관과 훈련장에 단계가 하나씩 늘었습니다(`BUILDINGS[].levels`).

## 화면
| 화면 | 파일 | 상태 | 고칠 점 |
| --- | --- | --- | --- |
| 전투 | `src/ui/scenes/GameScene.ts`, `src/ui/game/*` | 가로 1920×1080. 상단 간판과 하단 패널 정렬, 공통 크림 상점 카드와 기능별 버튼 색 적용 | 수채화 아이템·유물과 기존 HUD 아이콘의 그림체 통일(ART-001) |
| 타이틀 | `src/ui/scenes/TitleScene.ts` | 가로 1920×1080. 왼쪽에 로고와 토끼, 오른쪽에 난이도·시작·마을 버튼과 기록 | — |
| 마을 꾸미기 | `src/ui/scenes/MetaScene.ts` | 가로 1920×1080. 왼쪽 지도에서 건물을 고르고 오른쪽 패널에서 단계와 구매 조건 확인 | — |
| 결과 | `src/ui/scenes/ResultScene.ts` | 가로 1920×1080. 왼쪽에 승패와 최종 배치, 오른쪽에 보상·유물·기록, 하단에 이동·재시작 버튼 | — |
| 유닛 정보·유물 선택·족보·확률 | `src/ui/game/panels.ts` | 720px 폭 디자인을 가운데 표시 | 가로에 맞게 넓히기 |

## 설정 화면 요건 (UI-013, 스팀 기본 요건)
- 열기: 타이틀 버튼, 전투·마을에서 Esc 또는 톱니 버튼. 전투 중에는 열려 있는 동안 일시 정지.
- 항목: 음량 슬라이더(0–100%)와 음소거, 화면 모드(전체 화면·창), 창 크기(1280×720·1600×900·1920×1080, 창 모드일 때만), 게임 종료(데스크톱만, 확인 창).
- 화면 모드·창 크기 선택은 저장하고 다음 실행 때 부팅 직후 다시 적용한다. 웹 빌드에서는 창 크기·게임 종료 항목을 숨긴다.
- 1280×720부터 3840×2160까지 글자 잘림·흐림 없이 보일 것(캔버스는 FIT 배율).

## 검수
- 1024×576과 1920×1080 두 크기로 캡처
- 잘림 없음, 글자 가독성, 버튼 클릭 영역, 캐릭터가 배경보다 잘 보이는지
- `npm test` 통과, `npm run build` 성공

## UI-011 전투 애니메이션

콩떡·도토리·족제비는 공용 리그(`src/ui/rig/`)로 그린다. `?rig=0`에서 기존 그림과 효과로 비교할 수 있다. 비트맵 파츠는 `public/rig/index.json`의 캐릭터 목록과 각 `rig.json`을 읽어 적용한다. 파츠 규격은 `NOTES-proto.md`를 따른다.

| 이벤트 또는 상태 | 화면 동작 |
| --- | --- |
| 대기·이동 | 토끼는 숨쉬기와 눈깜박임. 족제비의 걸음은 실제 화면에서 이동한 거리 기준으로 진행 |
| 콩떡·족제비 기본 공격 | 예비 동작 뒤 `strike`에서 타격과 피해 표시 |
| 도토리 기본 공격 | `strike`에서 새총의 발사점으로부터 도토리 발사. 탄착 시 피해 표시 |
| 방패 올리기·연속 사격 | `cast`에서 방패 효과, `shot1`~`shot3`에서 도토리 발사 |
| 피격·강한 타격 | 움찔과 흰색 섬광. 치명타·기술 적중·60 이상 피해에 대상 그림 64ms 정지와 짧은 변형, 작은 파편 |
| 기절·부활·적 사망 | 예약된 피해 표시 후 쓰러짐. 기절 해제 시 일어서고, 죽은 족제비는 넘어져 희미해진 뒤 제거 |
| 보스 공격·당근 폭탄 | 약한 카메라 흔들림 |
