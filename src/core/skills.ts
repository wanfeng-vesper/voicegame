import type { EquippedSkill, Species } from './types';

export interface SkillDef {
  id: string;
  name: string;
  category: 'physical' | 'special' | 'heal';
  power: number;
  moraleGain: number;
  healRatio?: number;
  /** 冷却的行动点数量 */
  cooldown: number;
  description: string;
}

export const SKILL_POOL: SkillDef[] = [
  { id: 'scratch', name: '抓挠', category: 'physical', power: 28, moraleGain: 8, cooldown: 0, description: '抬爪就是一下，稳妥输出' },
  { id: 'hiss', name: '哈气', category: 'special', power: 34, moraleGain: 10, cooldown: 2, description: '气势拉满，吓对手一跳' },
  { id: 'howl', name: '老吴叫', category: 'special', power: 14, moraleGain: 30, cooldown: 2, description: '吼一嗓子，士气涨得飞快' },
  { id: 'gum', name: '嚼口香糖', category: 'heal', power: 0, moraleGain: 6, healRatio: 0.25, cooldown: 3, description: '吧唧吧唧回一口战意' },
  { id: 'paw_box', name: '猫猫拳', category: 'physical', power: 46, moraleGain: 12, cooldown: 2, description: '肉垫连击，啪啪作响' },
  { id: 'zoomies', name: '发疯跑酷', category: 'physical', power: 42, moraleGain: 10, cooldown: 2, description: '半夜冲刺，谁也拦不住' },
  { id: 'slipper', name: '叼拖鞋', category: 'special', power: 38, moraleGain: 12, cooldown: 1, description: '叼来拖鞋精准投递' },
  { id: 'roll', name: '躺平打滚', category: 'heal', power: 10, moraleGain: 8, healRatio: 0.18, cooldown: 3, description: '翻肚皮卖萌顺便回血' },
  { id: 'nom', name: '一口闷', category: 'physical', power: 52, moraleGain: 15, cooldown: 3, description: '一口下去不松嘴' },
  { id: 'purr', name: '呼噜安抚', category: 'special', power: 24, moraleGain: 18, healRatio: 0.1, cooldown: 2, description: '呼噜呼噜，边打边缓' },
];

export function getSkillDef(poolId: string): SkillDef | undefined {
  return SKILL_POOL.find(s => s.id === poolId);
}

export function defaultEquippedSkills(species: Species): EquippedSkill[] {
  const ids = species === 'cat' ? ['scratch', 'hiss', 'paw_box'] : ['scratch', 'howl', 'nom'];
  return ids.map(id => {
    const def = getSkillDef(id)!;
    return { poolId: id, name: def.name, phrase: def.name };
  });
}

export interface SkillValidation {
  ok: boolean;
  reason?: string;
}

/** 装配 2~3 个技能，名称与口令非空且口令不可重复 */
export function validateEquippedSkills(skills: EquippedSkill[]): SkillValidation {
  if (!Array.isArray(skills) || skills.length < 2 || skills.length > 3) {
    return { ok: false, reason: '需要装配 2 至 3 个技能' };
  }
  const phrases = new Set<string>();
  for (const s of skills) {
    if (!getSkillDef(s.poolId)) return { ok: false, reason: '存在未知技能' };
    const name = (s.name ?? '').trim();
    const phrase = (s.phrase ?? '').trim();
    if (!name || !phrase) return { ok: false, reason: '技能名称和口令不能为空' };
    const key = phrase.replace(/\s+/g, '');
    if (phrases.has(key)) return { ok: false, reason: `口令「${phrase}」重复` };
    phrases.add(key);
  }
  return { ok: true };
}
