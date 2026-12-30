import { CITIES } from './cities';

export type CitySkillCategory = 'food' | 'meme' | 'douyin';

export interface CitySkillDef {
  id: string;
  category: CitySkillCategory;
  name: string;
  description: string;
  /** 复用 RunBuffs 中的数值效果 id，可组合多个 */
  buffIds: string[];
}

export const CATEGORY_META: Record<CitySkillCategory, { label: string; color: string }> = {
  food: { label: '美食技能', color: '#d97b3c' },
  meme: { label: '搞笑梗', color: '#7fa65c' },
  douyin: { label: '抖音梗', color: '#a06fc4' },
};

/** 通用技能（猫狗行为梗）之外，每座城市随机刷新的三类主题技能 */
export const CITY_SKILL_POOL: CitySkillDef[] = [
  // 美食技能：{food} 会替换为当前城市当地美食
  { id: 'food_feast', category: 'food', name: '{food}加餐', description: '本局战意上限 +15%，补给与回复 +40%', buffIds: ['big_appetite', 'snack_lover'] },
  { id: 'food_sweet', category: 'food', name: '甜口回血', description: '本局补给与回复 +40%，攻击 +15%', buffIds: ['snack_lover', 'sharp_paw'] },
  { id: 'food_spicy', category: 'food', name: '辣劲上头', description: '本局攻击 +15%，士气获取 +30%', buffIds: ['sharp_paw', 'loud_voice'] },
  { id: 'food_soup', category: 'food', name: '暖汤护胃', description: '本局防御 +15%，攻击 +15%', buffIds: ['thick_fur', 'sharp_paw'] },
  { id: 'food_snack', category: 'food', name: '随身小零食', description: '本局技能冷却 -1，补给与回复 +40%', buffIds: ['quick_paws', 'snack_lover'] },
  // 搞笑梗
  { id: 'meme_zoomies', category: 'meme', name: '发疯跑酷', description: '本局技能冷却 -1，攻击 +15%', buffIds: ['quick_paws', 'sharp_paw'] },
  { id: 'meme_roll', category: 'meme', name: '躺平大师', description: '本局受伤 -12%，技能冷却 -1', buffIds: ['tough_skin', 'quick_paws'] },
  { id: 'meme_howl', category: 'meme', name: '老吴叫', description: '本局士气获取 +30%，攻击 +15%', buffIds: ['loud_voice', 'sharp_paw'] },
  { id: 'meme_purr', category: 'meme', name: '呼噜结界', description: '本局防御 +15%，士气获取 +30%', buffIds: ['thick_fur', 'loud_voice'] },
  { id: 'meme_slipper', category: 'meme', name: '叼拖鞋挑衅', description: '本局士气获取 +30%，技能冷却 -1', buffIds: ['loud_voice', 'quick_paws'] },
  // 抖音梗
  { id: 'douyin_hakimi', category: 'douyin', name: '哈基米之力', description: '本局攻击 +15%，士气获取 +30%', buffIds: ['sharp_paw', 'loud_voice'] },
  { id: 'douyin_remix', category: 'douyin', name: '万物皆可二创', description: '本局技能冷却 -1，攻击 +15%', buffIds: ['quick_paws', 'sharp_paw'] },
  { id: 'douyin_goodkid', category: 'douyin', name: '小猫乖乖', description: '本局补给与回复 +40%，士气获取 +30%', buffIds: ['snack_lover', 'loud_voice'] },
  { id: 'douyin_challenge', category: 'douyin', name: '跟拍挑战', description: '本局战意上限 +15%，士气获取 +30%', buffIds: ['big_appetite', 'loud_voice'] },
  { id: 'douyin_viral', category: 'douyin', name: '一键上热门', description: '本局攻击 +15%，战意上限 +15%', buffIds: ['sharp_paw', 'big_appetite'] },
];

export const CITY_SKILL_BY_ID = new Map(CITY_SKILL_POOL.map(s => [s.id, s]));

export interface CitySkillChoice {
  id: string;
  name: string;
  description: string;
  category: CitySkillCategory;
}

/** 每城三类各随机抽一个并打乱顺序；rng 可注入以保证测试可复现 */
export function rollCitySkillChoices(
  cityIndex: number,
  nodeIndex: number,
  rng: () => number = Math.random,
): CitySkillChoice[] {
  const city = CITIES[Math.max(0, Math.min(CITIES.length - 1, cityIndex))];
  const foodName = city?.food.name ?? '';
  const categories: CitySkillCategory[] = ['food', 'meme', 'douyin'];
  const picks = categories.map((category, ci) => {
    const pool = CITY_SKILL_POOL.filter(s => s.category === category);
    const offset = (cityIndex * 3 + nodeIndex * 2 + ci + Math.floor(rng() * pool.length)) % pool.length;
    const def = pool[offset];
    return {
      id: def.id,
      name: def.name.replace('{food}', foodName),
      description: def.description,
      category: def.category,
    };
  });
  for (let i = picks.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [picks[i], picks[j]] = [picks[j], picks[i]];
  }
  return picks;
}
