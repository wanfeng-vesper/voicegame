export type Element = 'fluff' | 'bold' | 'sly' | 'calm';

export type StatKey = 'hp' | 'atk' | 'def' | 'spa' | 'spd' | 'spe';

export type Stats = Record<StatKey, number>;

export interface Nature {
  id: string;
  name: string;
  plus: StatKey;
  minus: StatKey;
}

export interface EquippedSkill {
  poolId: string;
  name: string;
  phrase: string;
}

export type Species = 'cat' | 'dog';

export interface PetProfile {
  id: string;
  name: string;
  species: Species;
  /** 仅保存裁剪后的圆形头像像素数据，不含 EXIF */
  avatar: string;
  bodyId: string;
  accessoryId: string;
  element: Element;
  natureId: string;
  baseStats: Stats;
  level: number;
  exp: number;
  skills: EquippedSkill[];
  /** Boss 蓄力时的自定义打断口令 */
  interruptPhrase: string;
}

export interface FoodConfig {
  name: string;
  /** 局内补给恢复的战意占上限比例 (0..1) */
  healRatio: number;
  /** 体力不足时看广告可领取的美食份数 */
  adGrant: number;
}

export interface MonsterConfig {
  name: string;
  element: Element;
  level: number;
  baseStats: Stats;
  isBoss?: boolean;
  color: string;
  accent: string;
  /** Boss 大招造成的重伤占玩家最大战意比例 */
  heavyHitRatio?: number;
  /** Boss 专属表情/台词彩蛋 */
  interruptEasterEgg?: string;
}

export interface CityScenery {
  /** 当地地标建筑剪影类型 */
  landmark: 'bridge_tower' | 'garden' | 'bamboo_teahouse' | 'belltower' | 'kapok_arcade' | 'stilt_cableway' | 'onion_dome' | 'dunes_grotto';
  /** 当地特色美食图形 */
  foodIcon: 'bowl' | 'cake' | 'pastry' | 'steamer' | 'skewer' | 'cup';
  foodColor: string;
  /** 场景点缀元素 */
  decor: 'ripple' | 'petal' | 'leaf' | 'lantern' | 'cotton' | 'fog' | 'snow' | 'sand';
}

export interface CityConfig {
  id: string;
  name: string;
  legend: string[];
  food: FoodConfig;
  palette: { sky: string; ground: string; accent: string };
  scenery: CityScenery;
  normal: MonsterConfig[];
  elite: MonsterConfig;
  boss: MonsterConfig;
  /** 局内节点序列：normal/elite/food/boss */
  nodes: Array<'normal' | 'elite' | 'food' | 'boss'>;
  /** 难度系数，供逐城递增校验 */
  difficulty: number;
  codexText: string;
}

export interface CodexEntry {
  cityId: string;
  clearedAt: number;
}

export interface SaveData {
  version: number;
  pet: PetProfile | null;
  /** 当前可进入的城市索引，0 为第一城 */
  unlockedCityIndex: number;
  clearedCities: CodexEntry[];
  stamina: number;
  maxStamina: number;
  staminaUpdatedAt: number;
  /** 每日免费美食剩余份数 */
  dailyFreeMeals: number;
  dailyResetDay: string;
  adsEnabled: boolean;
  muteMode: boolean;
}

export type BattleOutcome = 'ongoing' | 'victory' | 'defeat';

export type BattlePhase =
  | 'intro'
  | 'fighting'
  | 'reward'
  | 'food'
  | 'boss_charge'
  | 'boss_stun'
  | 'defeated'
  | 'victory';
