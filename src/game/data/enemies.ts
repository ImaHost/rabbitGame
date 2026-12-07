import type { EnemyDef } from '../types';

// Base HP is scaled at spawn: hp = base × HP_GROWTH^(wave-1) × difficultyMult × (elite ? ELITE_HP_MULT : 1)
export const ENEMIES: EnemyDef[] = [
  { id: 'slime', name: '족제비', hp: 60, speed: 0.5, armor: 0, atk: 8, atkInterval: 1.0, baseDamage: 1,
    look: { shape: 'weasel', color: '#b8743a', color2: '#f4e2c0' } },
  { id: 'goblin', name: '여우 척후병', hp: 40, speed: 1.0, armor: 0, atk: 6, atkInterval: 0.8, baseDamage: 1,
    look: { shape: 'fox', color: '#e8762e', color2: '#fff2e0' } },
  { id: 'orc', name: '갑옷 늑대', hp: 140, speed: 0.4, armor: 0.5, atk: 14, atkInterval: 1.2, baseDamage: 1,
    look: { shape: 'wolf', color: '#6e7484', color2: '#a8a090' }, scale: 1.1 },
  { id: 'bat', name: '까마귀', hp: 45, speed: 0.7, armor: 0, atk: 0, atkInterval: 1.0, baseDamage: 1, flying: true,
    look: { shape: 'crow', color: '#2a2a3a', color2: '#f0b840' } },
  { id: 'splitSlime', name: '두더지 굴착대', hp: 90, speed: 0.45, armor: 0, atk: 8, atkInterval: 1.0, baseDamage: 1,
    splitInto: { enemyId: 'slimelet', count: 2 },
    look: { shape: 'mole', color: '#5a4438', color2: '#f0a0a8' } },
  { id: 'slimelet', name: '아기 두더지', hp: 30, speed: 0.6, armor: 0, atk: 5, atkInterval: 1.0, baseDamage: 1,
    look: { shape: 'moleKit', color: '#7a5a48', color2: '#f0a0a8' }, scale: 0.7 },
  // mid-boss (wave 10): howls 3 weasels on death
  { id: 'bigSlime', name: '늑대 우두머리', hp: 900, speed: 0.3, armor: 0.1, atk: 20, atkInterval: 1.2, baseDamage: 5,
    boss: 'bigSlime', splitInto: { enemyId: 'slime', count: 3 },
    look: { shape: 'wolfChief', color: '#4a4e5e', color2: '#c2364a' }, scale: 1.6 },
  // final boss (wave 20): summons 2 weasels each time it loses 25% HP (handled by combat), and 4 on death
  { id: 'kingSlime', name: '여우 마녀', hp: 1600, speed: 0.22, armor: 0.2, atk: 30, atkInterval: 1.2, baseDamage: 10,
    boss: 'kingSlime', splitInto: { enemyId: 'slime', count: 4 },
    look: { shape: 'foxWitch', color: '#d8602a', color2: '#7a3aa8' }, scale: 1.9 },
];

export const ENEMY_BY_ID: Record<string, EnemyDef> = Object.fromEntries(ENEMIES.map(e => [e.id, e]));
