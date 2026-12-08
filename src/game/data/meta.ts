import type { BuildingDef, BuildingId, RelicDef, UpgradeDef } from '../types';

export const RELICS: RelicDef[] = [
  { id: 'leadDie', name: '납 주사위', desc: '주사위 1개가 항상 4 이상' },
  { id: 'gamblerCoin', name: '너구리의 동전', desc: '트리플 보너스 2배, 페어 보너스 없음' },
  { id: 'merchantLedger', name: '상인의 장부', desc: '상점 리롤 비용 1골드' },
  { id: 'guardianBell', name: '마을 종', desc: '마을 최대 체력 +5 (즉시 회복)' },
  { id: 'starRibbon', name: '네잎클로버', desc: '레전더리 등장 확률 +3%p (해금된 경우)' },
];
export const RELIC_BY_ID: Record<string, RelicDef> = Object.fromEntries(RELICS.map(r => [r.id, r]));

// v0.6 meta: village buildings. Every level is an UpgradeDef (ids of older saves are kept).
// A level requires the previous level of its building; the first level of every building except the
// town hall requires 'unseal' (town hall L1).
export const UPGRADES: UpgradeDef[] = [
  // townHall 마을 회관
  { id: 'unseal', branch: 'record', name: '마을 회관 건설', desc: '마을 건물을 지을 수 있게 됩니다', cost: 1, requires: [], effect: {} },
  { id: 'perkRelic', branch: 'record', name: '출발 준비: 마을 보물', desc: '출발 준비에 "유물 1개를 무작위로 받고 시작" 추가', cost: 20, requires: ['unseal'], effect: { startPerk: 'relic' } },
  // carrotBarn 당근 창고
  { id: 'startGold', branch: 'supply', name: '당근 비상금', desc: '시작 골드 +5', cost: 8, requires: ['unseal'], effect: { startGold: 5 } },
  { id: 'startGold2', branch: 'supply', name: '출발 준비: 당근 꾸러미', desc: '출발 준비에 "시작 골드 +10" 추가', cost: 20, requires: ['startGold'], effect: { startPerk: 'gold' } },
  // fence 울타리
  { id: 'baseHp', branch: 'supply', name: '울타리 보강', desc: '마을 체력 +5', cost: 12, requires: ['unseal'], effect: { baseHp: 5 } },
  { id: 'baseHp2', branch: 'supply', name: '출발 준비: 돌담', desc: '출발 준비에 "마을 체력 +5" 추가', cost: 25, requires: ['baseHp'], effect: { startPerk: 'hp' } },
  // trainingYard 훈련장
  { id: 'deploy1', branch: 'command', name: '지휘 한도 I', desc: '배치 한도 +1 (6→7)', cost: 10, requires: ['unseal'], effect: { deployCap: 1 } },
  { id: 'deploy2', branch: 'command', name: '지휘 한도 II', desc: '배치 한도 +1 (7→8)', cost: 25, requires: ['deploy1'], effect: { deployCap: 1 } },
  { id: 'benchPlus', branch: 'command', name: '대기 천막', desc: '대기석 +1 (6→7)', cost: 18, requires: ['deploy2'], effect: { benchSlots: 1 } },
  { id: 'perkRecruit', branch: 'command', name: '출발 준비: 신병', desc: '출발 준비에 "레어 토끼 1마리와 함께 시작" 추가', cost: 20, requires: ['benchPlus'], effect: { startPerk: 'rareUnit' } },
  // market 잡화점
  { id: 'freeShopReroll', branch: 'shop', name: '단골 손님', desc: '웨이브마다 상점 무료 리롤 1회', cost: 15, requires: ['unseal'], effect: { freeShopRerollsPerWave: 1 } },
  { id: 'itemDiscount', branch: 'shop', name: '도매 계약', desc: '모든 아이템 가격 -1 골드 (최소 1)', cost: 20, requires: ['freeShopReroll'], effect: { itemDiscount: 1 } },
  { id: 'bagPlus', branch: 'shop', name: '큰 가방', desc: '가방 칸 +1 (4→5)', cost: 15, requires: ['itemDiscount'], effect: { bagSlots: 1 } },
  // cloverShrine 클로버 신전
  { id: 'freeDiceReroll', branch: 'dice', name: '손목 스냅', desc: '웨이브마다 주사위 무료 재굴림 +1', cost: 12, requires: ['unseal'], effect: { freeDiceRerollsPerWave: 1 } },
  { id: 'comboBonus', branch: 'dice', name: '족보 연구', desc: '족보 보너스 골드 +50%', cost: 20, requires: ['freeDiceReroll'], effect: { comboBonusPct: 50 } },
  { id: 'fourthDie', branch: 'dice', name: '네 번째 주사위', desc: '준비 페이즈마다 주사위를 1개 더 굴림', cost: 60, requires: ['comboBonus'], effect: { extraDice: 1 } },
  // library 도서관
  { id: 'unlockUnique', branch: 'research', name: '유니크 해금', desc: '상점에 유니크 등급이 나옵니다', cost: 15, requires: ['unseal'], effect: { unlockRarity: 'unique' } },
  { id: 'unlockLegendary', branch: 'research', name: '레전더리 해금', desc: '상점에 레전더리 등급이 나옵니다', cost: 40, requires: ['unlockUnique'], effect: { unlockRarity: 'legendary' } },
  { id: 'legendaryOdds', branch: 'research', name: '레전더리 연구', desc: '상점 Lv5 이상에서 레전더리 확률 +2%p', cost: 30, requires: ['unlockLegendary'], effect: { legendaryBonusPct: 2 } },
  { id: 'legendRecruit', branch: 'research', name: '전설의 초대장', desc: '하늘, 달님이 상점에 나옵니다', cost: 50, requires: ['legendaryOdds'], effect: { unlockUnits: ['haneul', 'dalqueen'] } },
  // bunnySchool 토끼 학교
  { id: 'school1', branch: 'recruit', name: '토끼 학교 1학년', desc: '감자, 쥐눈이가 상점에 나옵니다', cost: 8, requires: ['unseal'], effect: { unlockUnits: ['gamja', 'jwinun'] } },
  { id: 'school2', branch: 'recruit', name: '토끼 학교 2학년', desc: '호두, 솜사탕이 상점에 나옵니다', cost: 15, requires: ['school1'], effect: { unlockUnits: ['hodu', 'somsatang'] } },
  { id: 'school3', branch: 'recruit', name: '토끼 학교 3학년', desc: '방울, 꿀단지가 상점에 나옵니다', cost: 25, requires: ['school2'], effect: { unlockUnits: ['bangul', 'kkuldanji'] } },
  { id: 'school4', branch: 'recruit', name: '토끼 학교 4학년', desc: '바위, 달빛이 상점에 나옵니다 (유니크 해금 필요)', cost: 40, requires: ['school3'], effect: { unlockUnits: ['bawi', 'dalbit'] } },
];
export const UPGRADE_BY_ID: Record<string, UpgradeDef> = Object.fromEntries(UPGRADES.map(u => [u.id, u]));

/** The village map, in display order. `levels` are UpgradeDef ids bought in order. */
export const BUILDINGS: BuildingDef[] = [
  { id: 'townHall', name: '마을 회관', desc: '마을의 중심. 다른 건물을 지으려면 먼저 세워야 합니다.', levels: ['unseal', 'perkRelic'] },
  { id: 'carrotBarn', name: '당근 창고', desc: '런을 시작할 때 골드를 더 받습니다.', levels: ['startGold', 'startGold2'] },
  { id: 'fence', name: '울타리', desc: '마을 체력이 늘어납니다.', levels: ['baseHp', 'baseHp2'] },
  { id: 'trainingYard', name: '훈련장', desc: '배치 한도와 대기석이 늘어납니다.', levels: ['deploy1', 'deploy2', 'benchPlus', 'perkRecruit'] },
  { id: 'market', name: '잡화점', desc: '상점 리롤, 아이템 할인, 가방 칸.', levels: ['freeShopReroll', 'itemDiscount', 'bagPlus'] },
  { id: 'cloverShrine', name: '클로버 신전', desc: '주사위 재굴림, 족보 보너스, 네 번째 주사위.', levels: ['freeDiceReroll', 'comboBonus', 'fourthDie'] },
  { id: 'library', name: '도서관', desc: '높은 등급 유닛을 연구합니다.', levels: ['unlockUnique', 'unlockLegendary', 'legendaryOdds', 'legendRecruit'] },
  { id: 'bunnySchool', name: '토끼 학교', desc: '새 토끼 친구들이 상점에 나옵니다.', levels: ['school1', 'school2', 'school3', 'school4'] },
];
export const BUILDING_BY_ID: Record<BuildingId, BuildingDef> =
  Object.fromEntries(BUILDINGS.map(b => [b.id, b])) as Record<BuildingId, BuildingDef>;
