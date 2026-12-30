import type { Element, Nature, StatKey, Stats } from './types';

/** 4 系循环克制：绒 -> 猛 -> 巧 -> 糯 -> 绒 */
export const ELEMENT_ORDER: Element[] = ['fluff', 'bold', 'sly', 'calm'];
export const ELEMENT_NAMES: Record<Element, string> = {
  fluff: '绒', bold: '猛', sly: '巧', calm: '糯',
};

export const NATURES: Nature[] = [
  { id: 'brave', name: '勇猛', plus: 'atk', minus: 'spd' },
  { id: 'gentle', name: '温顺', plus: 'spd', minus: 'atk' },
  { id: 'clever', name: '机灵', plus: 'spa', minus: 'def' },
  { id: 'sturdy', name: '踏实', plus: 'def', minus: 'spe' },
  { id: 'swift', name: '敏捷', plus: 'spe', minus: 'spa' },
  { id: 'hearty', name: '贪吃', plus: 'hp', minus: 'spe' },
];

export const BASE_STATS_BY_ELEMENT: Record<Element, Stats> = {
  fluff: { hp: 62, atk: 55, def: 58, spa: 48, spd: 60, spe: 52 },
  bold:  { hp: 68, atk: 70, def: 62, spa: 44, spd: 48, spe: 50 },
  sly:   { hp: 54, atk: 52, def: 46, spa: 68, spd: 56, spe: 68 },
  calm:  { hp: 72, atk: 46, def: 66, spa: 58, spd: 70, spe: 42 },
};

export function getNature(id: string): Nature {
  return NATURES.find(n => n.id === id) ?? NATURES[0];
}

export function effectiveness(attacker: Element, defender: Element): number {
  const i = ELEMENT_ORDER.indexOf(attacker);
  const j = ELEMENT_ORDER.indexOf(defender);
  if (i < 0 || j < 0) return 1;
  if ((i + 1) % ELEMENT_ORDER.length === j) return 1.3;
  if ((j + 1) % ELEMENT_ORDER.length === i) return 0.8;
  return 1;
}

export function isSuperEffective(attacker: Element, defender: Element): boolean {
  return effectiveness(attacker, defender) > 1;
}

export function computeStats(base: Stats, natureId: string, level: number): Stats {
  const nature = getNature(natureId);
  const lv = Math.max(1, Math.floor(level));
  const mult = (key: StatKey) => key === nature.plus ? 1.1 : key === nature.minus ? 0.9 : 1;
  return {
    hp: Math.floor((2 * base.hp / 100) * lv) + lv + 25,
    atk: Math.max(1, Math.floor((Math.floor((2 * base.atk / 100) * lv) + 5) * mult('atk'))),
    def: Math.max(1, Math.floor((Math.floor((2 * base.def / 100) * lv) + 5) * mult('def'))),
    spa: Math.max(1, Math.floor((Math.floor((2 * base.spa / 100) * lv) + 5) * mult('spa'))),
    spd: Math.max(1, Math.floor((Math.floor((2 * base.spd / 100) * lv) + 5) * mult('spd'))),
    spe: Math.max(1, Math.floor((Math.floor((2 * base.spe / 100) * lv) + 5) * mult('spe'))),
  };
}

export function expForLevel(level: number): number {
  return Math.floor(0.8 * Math.pow(Math.max(1, level), 3));
}

export function applyExp(level: number, exp: number, gain: number, maxLevel = 30): { level: number; exp: number; leveledUp: boolean } {
  let lv = Math.min(maxLevel, Math.max(1, level));
  let total = exp + Math.max(0, Math.floor(gain));
  let leveledUp = false;
  while (lv < maxLevel && total >= expForLevel(lv + 1)) {
    lv++;
    leveledUp = true;
  }
  return { level: lv, exp: total, leveledUp };
}

export interface DamageInput {
  attackerLevel: number;
  attackerElement: Element;
  defenderElement: Element;
  attackStat: number;
  defenseStat: number;
  power: number;
  morale: number;
}

export interface DamageResult {
  damage: number;
  superEffective: boolean;
}

/** 简化经典六维伤害公式；不含随机数以保证数值可复现 */
export function calcDamage(input: DamageInput): DamageResult {
  const eff = effectiveness(input.attackerElement, input.defenderElement);
  const levelFactor = (2 * input.attackerLevel) / 5 + 2;
  const base = ((levelFactor * input.power * (input.attackStat / Math.max(1, input.defenseStat))) / 20) + 2;
  const moraleFactor = 1 + Math.min(100, Math.max(0, input.morale)) / 200;
  return {
    damage: Math.max(1, Math.floor(base * moraleFactor * eff)),
    superEffective: eff > 1,
  };
}
