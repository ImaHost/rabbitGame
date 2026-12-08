import type { HiddenRecipe, UnitDef } from '../types';

// 1★ stats. Star multipliers live in constants.ts (STAR_STAT_MULT, STAR_SKILL_MULT is baked into skill.values).
export const UNITS: UnitDef[] = [
  {
    id: 'rina', name: '콩떡', job: '방패병', rarity: 'common', role: 'guard', origin: 'village',
    hp: 260, atk: 10, atkInterval: 1.0, range: 1.1, block: 2, damageType: 'physical', maxMana: 60, canHitAir: false,
    skill: { id: 'shieldUp', name: '방패 올리기', values: [0.4, 0.5, 0.6], duration: 3,
      desc: '3초 동안 받는 피해 감소', star3Desc: '양옆 칸 아군에도 적용' },
    look: { fur: '#f4ead8', furShade: '#e8b9a8', ears: 'up', eyes: '#5a3a2a', outfit: '#8a9bb0', outfit2: '#4f8a4a', headgear: 'helmet', prop: 'shield' },
    flavor: '마을 울타리를 지키는 막내 방패병. 당근 문양 방패가 자랑이다.',
  },
  {
    id: 'momo', name: '도토리', job: '새총수', rarity: 'common', role: 'shooter', origin: 'meadow',
    hp: 100, atk: 12, atkInterval: 0.8, range: 3.5, block: 1, damageType: 'physical', maxMana: 80, canHitAir: true,
    skill: { id: 'volley', name: '연속 사격', values: [1.0, 1.5, 2.5],
      desc: '공격력 배율로 3연발', star3Desc: '화살이 같은 레인의 적을 관통' },
    look: { fur: '#b07a4a', furShade: '#f0c0a8', ears: 'flop', eyes: '#3a2a1a', outfit: '#e2a23a', outfit2: '#c2364a', headgear: 'bandana', prop: 'slingshot' },
    flavor: '도토리를 탄알 삼아 날리는 장난꾸러기.',
  },
  {
    id: 'haru', name: '솔잎', job: '숲 궁수', rarity: 'rare', role: 'shooter', origin: 'sky',
    hp: 110, atk: 16, atkInterval: 0.8, range: 4.0, block: 1, damageType: 'physical', maxMana: 70, canHitAir: true,
    skill: { id: 'poisonArrow', name: '독화살', values: [0.6, 0.9, 1.5], duration: 5,
      desc: '5초 동안 공격력 배율의 초당 독 피해', star3Desc: '중독된 적이 죽으면 주변으로 독 전염' },
    look: { fur: '#9a9aa0', furShade: '#e8c0c0', ears: 'tall', eyes: '#2f5d3a', outfit: '#3f7a46', outfit2: '#c9a26b', headgear: 'leafHood', prop: 'bow' },
    flavor: '숲 가장자리를 지키는 과묵한 궁수.',
  },
  {
    id: 'sora', name: '민들레', job: '약초 치유사', rarity: 'rare', role: 'support', origin: 'meadow',
    hp: 120, atk: 8, atkInterval: 1.0, range: 3.0, block: 1, damageType: 'magic', maxMana: 60, canHitAir: true,
    skill: { id: 'heal', name: '치유의 기도', values: [120, 200, 350],
      desc: '체력 비율이 가장 낮은 아군 회복', star3Desc: '웨이브당 한 번 마을 체력 1 회복' },
    look: { fur: '#ffffff', furShade: '#ffc8d0', ears: 'lop', eyes: '#5a7fd6', outfit: '#fff4d6', outfit2: '#7ab86a', headgear: 'flowerCrown', prop: 'herbStaff' },
    flavor: '약초밭을 돌보는 상냥한 치유사.',
  },
  {
    id: 'mio', name: '눈꽃', job: '서리 마법사', rarity: 'magic', role: 'mage', origin: 'sky',
    hp: 120, atk: 22, atkInterval: 1.2, range: 3.0, block: 1, damageType: 'magic', maxMana: 80, canHitAir: true,
    skill: { id: 'frostNova', name: '서리 폭발', values: [2.0, 3.0, 5.0], duration: 2,
      desc: '대상 주변 3×3 범위 마법 피해 + 30% 둔화', star3Desc: '맞은 적 1초 빙결' },
    look: { fur: '#eef6ff', furShade: '#a8d4ff', ears: 'up', eyes: '#3c6fd1', outfit: '#3550a8', outfit2: '#d9f1ff', headgear: 'witchHat', prop: 'staff' },
    flavor: '겨울에 태어난 서리 마법사. 추위를 안 탄다.',
  },
  {
    id: 'akane', name: '먹물', job: '그림자 닌자', rarity: 'magic', role: 'assassin', origin: 'night',
    hp: 150, atk: 26, atkInterval: 0.9, range: 1.5, block: 1, damageType: 'physical', maxMana: 60, canHitAir: true,
    skill: { id: 'shadowStep', name: '그림자 도약', values: [3.0, 4.5, 7.5],
      desc: '마을에 가장 가까운 적에게 순간이동해 일격', star3Desc: '처치하면 즉시 다시 시전 (최대 3번)' },
    look: { fur: '#45404f', furShade: '#b07890', ears: 'tall', eyes: '#e0433f', outfit: '#4a3d66', outfit2: '#e0433f', headgear: 'ninjaBand', prop: 'dagger' },
    flavor: '밤의 정찰병. 붉은 머플러가 표식.',
  },
  {
    id: 'sera', name: '번쩍', job: '번개 술사', rarity: 'unique', role: 'mage', origin: 'sky',
    hp: 140, atk: 30, atkInterval: 1.1, range: 3.5, block: 1, damageType: 'magic', maxMana: 90, canHitAir: true,
    skill: { id: 'chainLightning', name: '연쇄 번개', values: [1.5, 2.25, 3.75],
      desc: '적 5명에게 튕기는 번개', star3Desc: '10명에게 튕김' },
    look: { fur: '#ffe08a', furShade: '#ffb070', ears: 'up', eyes: '#8a5cff', outfit: '#5b3fa8', outfit2: '#ffe066', headgear: 'stormGoggles', prop: 'wand' },
    flavor: '번개를 부르는 술사. 성격이 급하다.',
  },
  {
    id: 'noa', name: '복실', job: '행운 상인', rarity: 'unique', role: 'support', origin: 'village',
    hp: 160, atk: 18, atkInterval: 1.0, range: 3.0, block: 1, damageType: 'physical', maxMana: 100, canHitAir: true,
    skill: { id: 'invest', name: '투자', values: [1, 1, 2],
      desc: '다음 준비 페이즈에 주사위 1개 추가 (웨이브당 1번)', star3Desc: '주사위 2개 추가' },
    look: { fur: '#e89a4a', furShade: '#ffd0a0', ears: 'lop', eyes: '#3f8f6b', outfit: '#7a4a2a', outfit2: '#e8c26a', headgear: 'merchantCap', prop: 'coin' },
    flavor: '네잎클로버를 파는 떠돌이 상인. 계산이 제일 빠르다.',
  },
  {
    id: 'astra', name: '은하', job: '별빛 현자', rarity: 'legendary', role: 'mage', origin: 'night',
    hp: 180, atk: 40, atkInterval: 1.2, range: 4.0, block: 1, damageType: 'magic', maxMana: 120, canHitAir: true,
    skill: { id: 'meteorShower', name: '유성우', values: [1.5, 2.25, 3.75],
      desc: '무작위 적에게 운석 8발', star3Desc: '16발 + 1초 기절' },
    look: { fur: '#e8e2ff', furShade: '#c8b8ff', ears: 'tall', eyes: '#ffb347', outfit: '#1f2a5a', outfit2: '#ffd36b', headgear: 'starCrown', prop: 'book' },
    flavor: '마을의 수호 현자. 밤하늘을 내려 부른다.',
  },
  {
    id: 'chrono', name: '초침', job: '시계 마법사', rarity: 'legendary', role: 'control', origin: 'night',
    hp: 210, atk: 34, atkInterval: 1.0, range: 3.5, block: 1, damageType: 'magic', maxMana: 110, canHitAir: true,
    skill: { id: 'timeStop', name: '시간 정지', values: [3, 3.5, 4],
      desc: '모든 적을 몇 초간 정지', star3Desc: '정지 중 받는 피해 +50%' },
    look: { fur: '#c9b8f0', furShade: '#f0c8e8', ears: 'flop', eyes: '#45e0c8', outfit: '#2d2440', outfit2: '#b9a7ff', headgear: 'clockHat', prop: 'hourglass' },
    flavor: '시계탑에 사는 마법사. 늘 졸린 표정이다.',
  },

  // ===================== v0.6: 10 more bunnies (start LOCKED; unlocked by 토끼 학교 / 도서관 buildings) =====================
  {
    id: 'gamja', name: '감자', job: '쟁기 농부', rarity: 'common', role: 'guard', origin: 'meadow',
    hp: 300, atk: 9, atkInterval: 1.1, range: 1.1, block: 2, damageType: 'physical', maxMana: 70, canHitAir: false,
    skill: { id: 'groundStomp', name: '땅 구르기', values: [1.5, 2.25, 3.75], duration: 0.8,
      desc: '주변 1.5칸 적에게 공격력 배율 피해 + 0.8초 기절', star3Desc: '기절 1.5초' },
    look: { fur: '#d8b48a', furShade: '#f0c8b0', ears: 'lop', eyes: '#4a3020', outfit: '#6a8ac0', outfit2: '#e8c84a', headgear: 'strawHat', prop: 'pitchfork' },
    flavor: '당근밭을 일구는 듬직한 농부. 쟁기를 방패처럼 쓴다.',
  },
  {
    id: 'jwinun', name: '쥐눈이', job: '들판 척후', rarity: 'common', role: 'assassin', origin: 'meadow',
    hp: 120, atk: 14, atkInterval: 0.7, range: 1.5, block: 1, damageType: 'physical', maxMana: 50, canHitAir: true,
    skill: { id: 'quickStab', name: '연속 찌르기', values: [1.2, 1.8, 3.0],
      desc: '대상을 공격력 배율로 2번 찌름', star3Desc: '4번 찌름' },
    look: { fur: '#7a6a60', furShade: '#c8a0a0', ears: 'tall', eyes: '#2a1a10', outfit: '#5a6a3a', outfit2: '#c9a26b', headgear: 'scoutHood', prop: 'shortSword' },
    flavor: '풀숲에 숨어 다니는 날쌘 정찰병.',
  },
  {
    id: 'hodu', name: '호두', job: '대장장이', rarity: 'rare', role: 'guard', origin: 'village',
    hp: 380, atk: 13, atkInterval: 1.1, range: 1.1, block: 2, damageType: 'physical', maxMana: 70, canHitAir: false,
    skill: { id: 'fortify', name: '담금질', values: [0.3, 0.4, 0.5], duration: 4,
      desc: '4초 동안 받는 피해 감소 + 받은 근접 피해 30% 반사', star3Desc: '지속 중 막는 적 수 +1' },
    look: { fur: '#8a5a3a', furShade: '#d8a080', ears: 'up', eyes: '#3a2010', outfit: '#5a4a40', outfit2: '#e07a30', headgear: 'forgeGoggles', prop: 'hammer' },
    flavor: '마을 대장간 주인. 망치 한 번에 갑옷이 휜다.',
  },
  {
    id: 'somsatang', name: '솜사탕', job: '실뜨기 술사', rarity: 'rare', role: 'control', origin: 'village',
    hp: 120, atk: 12, atkInterval: 1.0, range: 3.0, block: 1, damageType: 'magic', maxMana: 70, canHitAir: true,
    skill: { id: 'snare', name: '실타래 묶기', values: [1.5, 2.0, 3.0],
      desc: '마을에 가장 가까운 적 2명을 몇 초간 묶음', star3Desc: '4명을 묶음' },
    look: { fur: '#ffd0e8', furShade: '#ff9ec8', ears: 'lop', eyes: '#7a4ac0', outfit: '#b8a0e8', outfit2: '#ffffff', headgear: 'cottonBonnet', prop: 'yarn' },
    flavor: '털실로 무엇이든 묶어 버리는 수줍은 재봉사.',
  },
  {
    id: 'bangul', name: '방울', job: '석궁수', rarity: 'magic', role: 'shooter', origin: 'sky',
    hp: 130, atk: 24, atkInterval: 1.1, range: 4.0, block: 1, damageType: 'physical', maxMana: 70, canHitAir: true,
    skill: { id: 'pierceBolt', name: '관통 화살', values: [2.0, 3.0, 5.0],
      desc: '같은 레인의 모든 적을 꿰뚫는 화살', star3Desc: '양옆 레인에도 발사' },
    look: { fur: '#c0c8d0', furShade: '#f0b8c0', ears: 'flop', eyes: '#2a4a8a', outfit: '#3a5a8a', outfit2: '#e8d070', headgear: 'archerCap', prop: 'crossbow' },
    flavor: '방울 달린 모자의 명사수. 딸랑 소리가 나면 이미 늦었다.',
  },
  {
    id: 'kkuldanji', name: '꿀단지', job: '양봉가', rarity: 'magic', role: 'support', origin: 'meadow',
    hp: 150, atk: 12, atkInterval: 1.0, range: 3.0, block: 1, damageType: 'magic', maxMana: 80, canHitAir: true,
    skill: { id: 'honeyBuff', name: '꿀 한 숟갈', values: [0.25, 0.35, 0.5], duration: 4,
      desc: '주변 2칸 아군의 공격 속도를 4초간 올림', star3Desc: '대상 아군 마나 +20' },
    look: { fur: '#f2c46a', furShade: '#ffd8a0', ears: 'up', eyes: '#5a3a10', outfit: '#f0e0b0', outfit2: '#3a3a3a', headgear: 'beeHat', prop: 'honeyDipper' },
    flavor: '벌들과 친한 양봉가. 늘 달콤한 냄새가 난다.',
  },
  {
    id: 'bawi', name: '바위', job: '철갑 기사', rarity: 'unique', role: 'guard', origin: 'village',
    hp: 520, atk: 20, atkInterval: 1.1, range: 1.1, block: 3, damageType: 'physical', maxMana: 80, canHitAir: false,
    skill: { id: 'shieldBash', name: '방패 강타', values: [2.0, 3.0, 5.0], duration: 1.2,
      desc: '막고 있는 모든 적에게 공격력 배율 피해 + 1.2초 기절', star3Desc: '주변 아군 3초간 받는 피해 40% 감소' },
    look: { fur: '#9aa0a8', furShade: '#d8b8b8', ears: 'up', eyes: '#2a3040', outfit: '#7a8898', outfit2: '#c2364a', headgear: 'knightHelm', prop: 'towerShield' },
    flavor: '마을 기사단장. 한 번도 물러선 적이 없다.',
  },
  {
    id: 'dalbit', name: '달빛', job: '쌍검사', rarity: 'unique', role: 'assassin', origin: 'night',
    hp: 190, atk: 34, atkInterval: 0.8, range: 1.5, block: 1, damageType: 'physical', maxMana: 70, canHitAir: true,
    skill: { id: 'bladeDance', name: '달빛 검무', values: [1.0, 1.5, 2.5],
      desc: '사거리 3 안의 적 최대 5명을 순식간에 벰', star3Desc: '8명, 처치 1명당 마나 10 환급' },
    look: { fur: '#2a2e4a', furShade: '#8a90c0', ears: 'tall', eyes: '#f0d060', outfit: '#1f2440', outfit2: '#c8d8ff', headgear: 'moonVeil', prop: 'twinBlades' },
    flavor: '달밤에만 나타나는 떠돌이 검객.',
  },
  {
    id: 'haneul', name: '하늘', job: '바람 궁수', rarity: 'legendary', role: 'shooter', origin: 'sky',
    hp: 170, atk: 38, atkInterval: 0.9, range: 4.5, block: 1, damageType: 'physical', maxMana: 100, canHitAir: true,
    skill: { id: 'arrowRain', name: '화살비', values: [1.0, 1.5, 2.5],
      desc: '적이 가장 많은 레인에 화살 8발을 퍼부음', star3Desc: '두 레인에 퍼부음' },
    look: { fur: '#e8f4ff', furShade: '#b8d8f8', ears: 'tall', eyes: '#3a8ad0', outfit: '#2a7a6a', outfit2: '#f0e0a0', headgear: 'featherCap', prop: 'longbow' },
    flavor: '바람을 읽는 전설의 궁수. 화살이 구름을 뚫는다.',
  },
  {
    id: 'dalqueen', name: '달님', job: '달토끼 여왕', rarity: 'legendary', role: 'support', origin: 'night',
    hp: 240, atk: 26, atkInterval: 1.0, range: 3.0, block: 1, damageType: 'magic', maxMana: 120, canHitAir: true,
    skill: { id: 'moonBlessing', name: '달의 축복', values: [0.3, 0.45, 0.7], duration: 3,
      desc: '모든 아군 최대 체력 비율 회복 + 3초간 받는 피해 30% 감소', star3Desc: '쓰러진 아군 1명 부활 (체력 50%)' },
    look: { fur: '#fff8e8', furShade: '#f8d8c8', ears: 'lop', eyes: '#c09030', outfit: '#f4f0ff', outfit2: '#e8c060', headgear: 'queenCrown', prop: 'moonScepter' },
    flavor: '달에서 내려온 토끼 마을의 여왕.',
  },
  // ---- SYS-001 hidden units: not in any shop pool, only from HIDDEN_RECIPES
  {
    id: 'danggeun', name: '당근대장', job: '당근 포격수', rarity: 'legendary', role: 'shooter', origin: 'village', hidden: true,
    hp: 260, atk: 34, atkInterval: 0.8, range: 4.0, block: 2, damageType: 'physical', maxMana: 70, canHitAir: true,
    skill: { id: 'volley', name: '당근 포격', values: [1.6, 2.4, 4.0],
      desc: '공격력 배율로 3연발', star3Desc: '당근이 같은 레인의 적을 관통' },
    look: { fur: '#f4ead8', furShade: '#f0c0a8', ears: 'up', eyes: '#5a3a2a', outfit: '#e2a23a', outfit2: '#4f8a4a', headgear: 'helmet', prop: 'slingshot' },
    flavor: '방패병과 새총수가 힘을 합친 숨은 대장. 당근 포탄을 쏜다.',
  },
];

/** SYS-001 hidden recipes (data only; the merge step in run.ts reads this). */
export const HIDDEN_RECIPES: HiddenRecipe[] = [
  // 3★ 두 마리를 쓰는 후반 보상. 2★+2★→2★는 초반에 너무 강했고(보통 16%→64%), →1★은 성장이 막혀 오히려 약했다.
  { a: 'rina', b: 'momo', star: 3, resultStar: 2, result: 'danggeun' }, // 콩떡 3★ + 도토리 3★ → 당근대장 2★
];

/** Units in the shop pool from the first run; the rest are unlocked by meta buildings (MetaEffect.unlockUnits). */
export const STARTER_UNIT_IDS = ['rina', 'momo', 'haru', 'sora', 'mio', 'akane', 'sera', 'noa', 'astra', 'chrono'];

export const UNIT_BY_ID: Record<string, UnitDef> = Object.fromEntries(UNITS.map(u => [u.id, u]));
