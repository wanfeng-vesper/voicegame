import type { CityConfig, CityScenery, Element, MonsterConfig, SaveData, Stats } from './types';
import { BASE_STATS_BY_ELEMENT, applyExp } from './stats';

function scaleStats(element: Element, factor: number): Stats {
  const b = BASE_STATS_BY_ELEMENT[element];
  return {
    hp: Math.round(b.hp * factor),
    atk: Math.round(b.atk * factor),
    def: Math.round(b.def * factor),
    spa: Math.round(b.spa * factor),
    spd: Math.round(b.spd * factor),
    spe: Math.round(b.spe * factor),
  };
}

interface CitySeed {
  id: string;
  name: string;
  legend: string[];
  food: { name: string; healRatio: number; adGrant: number };
  palette: CityConfig['palette'];
  scenery: CityScenery;
  normal: Array<{ name: string; element: Element; color: string; accent: string }>;
  elite: { name: string; element: Element; color: string; accent: string };
  boss: { name: string; element: Element; color: string; accent: string; easterEgg: string };
  nodes: CityConfig['nodes'];
  codexText: string;
}

const SEEDS: CitySeed[] = [
  {
    id: 'hangzhou', name: '杭州',
    legend: ['断桥边的小鲤鱼爱把云朵当小船。', '听说西湖底下藏着一只爱凑热闹的醋鱼精，谁路过都要被它拽去比划两下。'],
    food: { name: '西湖藕粉', healRatio: 0.35, adGrant: 1 },
    palette: { sky: '#d9f2ec', ground: '#8fd1b8', accent: '#4f9e8b' },
    scenery: { landmark: 'bridge_tower', foodIcon: 'bowl', foodColor: '#f1e2c8', decor: 'ripple' },
    normal: [
      { name: '断桥鲤仔', element: 'bold', color: '#ffb38a', accent: '#fff2d6' },
      { name: '荷叶小蛙', element: 'sly', color: '#8ad28c', accent: '#e7ffe0' },
    ],
    elite: { name: '桂花团子兽', element: 'fluff', color: '#f6cb6b', accent: '#fff6d9' },
    boss: { name: '西湖醋鱼精', element: 'bold', color: '#e07a5f', accent: '#ffe1b0', easterEgg: '「哎呀，被喊停了！这回不算！」' },
    nodes: ['normal', 'normal', 'food', 'elite', 'boss'],
    codexText: '湖面风平，藕粉香甜，醋鱼精其实只是想找人下盘棋。',
  },
  {
    id: 'suzhou', name: '苏州',
    legend: ['园林里的海棠窗会偷偷把月光折成小纸船。', '廊下住着一只把评弹当呼噜打的香囊猫，路过的小家伙都得先听一段。'],
    food: { name: '桂花糖粥', healRatio: 0.35, adGrant: 1 },
    palette: { sky: '#e8e5f8', ground: '#b3c6e8', accent: '#6c7fb8' },
    scenery: { landmark: 'garden', foodIcon: 'bowl', foodColor: '#f3d99a', decor: 'petal' },
    normal: [
      { name: '窗花小雀', element: 'sly', color: '#a7b8e8', accent: '#f3f1ff' },
      { name: '青石苔团', element: 'calm', color: '#9cc7a8', accent: '#e8f7e5' },
    ],
    elite: { name: '评弹弦灵', element: 'fluff', color: '#d8b4e2', accent: '#fff0f7' },
    boss: { name: '香囊猫馆主', element: 'bold', color: '#e59aa8', accent: '#fff0e6', easterEgg: '「慢些慢些，我这香囊还没系好呢！」' },
    nodes: ['normal', 'normal', 'food', 'elite', 'boss'],
    codexText: '一圈月亮门走下来，袖口沾满了桂花香。',
  },
  {
    id: 'chengdu', name: '成都',
    legend: ['竹叶上的露珠会在夜里滚成小小的茶团子。', '老茶铺里有一只盖碗茶灵，谁把茶盖碰响三下，它就邀请谁比试一套舒展拳。'],
    food: { name: '红糖糍粑', healRatio: 0.36, adGrant: 1 },
    palette: { sky: '#e6f2d8', ground: '#a6cf8e', accent: '#5f8f52' },
    scenery: { landmark: 'bamboo_teahouse', foodIcon: 'cake', foodColor: '#c97843', decor: 'leaf' },
    normal: [
      { name: '竹叶团子', element: 'calm', color: '#9bd18a', accent: '#eeffdf' },
      { name: '盖碗小茶灵', element: 'sly', color: '#e8d9a0', accent: '#fffbe8' },
    ],
    elite: { name: '竹影小熊猫', element: 'fluff', color: '#e9a96a', accent: '#fff2dc' },
    boss: { name: '茶博士狸', element: 'bold', color: '#c88d55', accent: '#ffeed2', easterEgg: '「慢着！我这壶茶还没续上水！」' },
    nodes: ['normal', 'normal', 'food', 'elite', 'food', 'boss'],
    codexText: '竹影摇啊摇，茶盖轻轻一响，就到了比试的时候。',
  },
  {
    id: 'changan', name: '长安',
    legend: ['城墙上挂满灯笼的夜里，灯影会自己排成小队散步。', '钟楼屋檐下住着一只守夜猫，专门检验来客有没有好好喊出自己的招式。'],
    food: { name: '肉夹馍', healRatio: 0.38, adGrant: 1 },
    palette: { sky: '#ffe8cf', ground: '#d9a87c', accent: '#a25f3c' },
    scenery: { landmark: 'belltower', foodIcon: 'pastry', foodColor: '#d9a166', decor: 'lantern' },
    normal: [
      { name: '灯影小兽', element: 'sly', color: '#f5b365', accent: '#fff3d6' },
      { name: '城墙砖团', element: 'calm', color: '#c69f7c', accent: '#f6e5ce' },
    ],
    elite: { name: '灯笼小将', element: 'bold', color: '#e4785c', accent: '#ffe7c2' },
    boss: { name: '钟楼守夜猫', element: 'fluff', color: '#d9a86c', accent: '#fff4de', easterEgg: '「这声喊得倒是亮堂，放行！」' },
    nodes: ['normal', 'normal', 'food', 'elite', 'food', 'boss'],
    codexText: '更鼓一响，满城灯影齐齐回头，守夜猫伸了个懒腰。',
  },
  {
    id: 'guangzhou', name: '广州',
    legend: ['木棉树把落下的花絮编成软软的小云朵。', '五羊谷里流传着一个约定：把早茶点心生平分给朋友，就会收到一整年的好胃口。'],
    food: { name: '虾饺', healRatio: 0.4, adGrant: 1 },
    palette: { sky: '#dff3f7', ground: '#9ed3c1', accent: '#4a9a8c' },
    scenery: { landmark: 'kapok_arcade', foodIcon: 'steamer', foodColor: '#f7d9b8', decor: 'cotton' },
    normal: [
      { name: '虾饺仔', element: 'fluff', color: '#ffcbb6', accent: '#fff7ef' },
      { name: '木棉小雀', element: 'bold', color: '#ef8c77', accent: '#ffe6d9' },
    ],
    elite: { name: '蒸笼云团', element: 'calm', color: '#e6d6b5', accent: '#fff9e8' },
    boss: { name: '五羊谷麦穗灵', element: 'sly', color: '#e9c46a', accent: '#fff5d1', easterEgg: '「哎呀，麦穗都晃掉了，认输认输！」' },
    nodes: ['normal', 'normal', 'food', 'elite', 'food', 'boss'],
    codexText: '一笼热气掀开，麦穗灵探出头，把好胃口分给了每位来客。',
  },
  {
    id: 'chongqing', name: '重庆',
    legend: ['山城的石阶在雾里一节一节往上长，像给小爪子搭的梯子。', '夜灯亮起时，索道下的云朵会变成软乎乎的看台，专看谁爬坡最起劲。'],
    food: { name: '小汤圆', healRatio: 0.4, adGrant: 1 },
    palette: { sky: '#e3e3f0', ground: '#b7b0c9', accent: '#6b5f85' },
    scenery: { landmark: 'stilt_cableway', foodIcon: 'bowl', foodColor: '#f6efe6', decor: 'fog' },
    normal: [
      { name: '石阶团子', element: 'calm', color: '#b0a7c4', accent: '#f0eaff' },
      { name: '索道云雀', element: 'sly', color: '#9fc4e0', accent: '#eaf7ff' },
    ],
    elite: { name: '火锅暖灯', element: 'bold', color: '#e87a5f', accent: '#ffe2c9' },
    boss: { name: '山城阶梯兽', element: 'fluff', color: '#c99a76', accent: '#ffecd7', easterEgg: '「爬到顶啦？那我可要坐下歇歇咯！」' },
    nodes: ['normal', 'normal', 'food', 'elite', 'food', 'boss'],
    codexText: '雾散的时候，石阶尽头亮着一盏等你的小灯。',
  },
  {
    id: 'harbin', name: '哈尔滨',
    legend: ['雪花落在屋檐上，会堆出圆滚滚的小熊形状。', '松花江的冰灯每到夜里就轻轻叮当一声，约好和来访的小家伙比个轻盈。'],
    food: { name: '冰糖葫芦', healRatio: 0.42, adGrant: 1 },
    palette: { sky: '#dbeefa', ground: '#cfe6f4', accent: '#5b92bd' },
    scenery: { landmark: 'onion_dome', foodIcon: 'skewer', foodColor: '#d84f4f', decor: 'snow' },
    normal: [
      { name: '雪雕小熊', element: 'calm', color: '#dbe9f7', accent: '#ffffff' },
      { name: '冰灯小狐', element: 'sly', color: '#a4d4f0', accent: '#f0fbff' },
    ],
    elite: { name: '松果卫兵', element: 'bold', color: '#c99b70', accent: '#f9e8d2' },
    boss: { name: '松花江冰晶灵', element: 'fluff', color: '#9ecbfa', accent: '#f2fbff', easterEgg: '「叮当！被你喊得晃了一下，真好玩！」' },
    nodes: ['normal', 'normal', 'food', 'elite', 'food', 'boss'],
    codexText: '冰灯一盏接一盏亮起来，雪地上多了一串小脚印。',
  },
  {
    id: 'dunhuang', name: '敦煌',
    legend: ['沙丘在夕阳下像一叠温热的书页，风一吹就翻过一页。', '月牙泉边的小沙灵把彩色石子摆成壁画花样，等路过的伙伴一起补上最后一笔。'],
    food: { name: '杏皮水', healRatio: 0.45, adGrant: 1 },
    palette: { sky: '#ffe3bd', ground: '#e6bd85', accent: '#b06f40' },
    scenery: { landmark: 'dunes_grotto', foodIcon: 'cup', foodColor: '#e6a64e', decor: 'sand' },
    normal: [
      { name: '沙铃小驼', element: 'calm', color: '#e5bd87', accent: '#fff1d8' },
      { name: '彩石小鹿', element: 'sly', color: '#e8a27c', accent: '#fff0dc' },
    ],
    elite: { name: '驼铃风灵', element: 'bold', color: '#d99a5b', accent: '#ffecd0' },
    boss: { name: '月牙泉沙灵', element: 'fluff', color: '#f0c87e', accent: '#fff8e2', easterEgg: '「最后一笔，就交给你啦！」' },
    nodes: ['normal', 'normal', 'food', 'elite', 'food', 'boss'],
    codexText: '泉水弯成月牙，彩色石子拼成的花样又多了一枚小爪印。',
  },
];

function makeMonster(
  seed: { name: string; element: Element; color: string; accent: string },
  level: number,
  scale: number,
  extra: Partial<MonsterConfig> = {},
): MonsterConfig {
  return {
    name: seed.name,
    element: seed.element,
    level,
    baseStats: scaleStats(seed.element, scale),
    color: seed.color,
    accent: seed.accent,
    ...extra,
  };
}

export const CITIES: CityConfig[] = SEEDS.map((seed, index) => {
  const difficulty = index + 1;
  const level = 2 + index;
  const normalScale = 0.72 + index * 0.06;
  const eliteScale = 0.95 + index * 0.08;
  const bossScale = 1.05 + index * 0.08;
  return {
    id: seed.id,
    name: seed.name,
    legend: seed.legend,
    food: seed.food,
    palette: seed.palette,
    scenery: seed.scenery,
    normal: seed.normal.map(n => makeMonster(n, level, normalScale)),
    elite: makeMonster(seed.elite, level + 1, eliteScale),
    boss: makeMonster(seed.boss, level + 2, bossScale, {
      isBoss: true,
      heavyHitRatio: 0.3 + Math.min(0.12, index * 0.015),
      interruptEasterEgg: seed.boss.easterEgg,
    }),
    nodes: seed.nodes,
    difficulty,
    codexText: seed.codexText,
  };
});

/** Boss 综合强度，用于逐城递增校验与难度参考 */
export function cityPower(city: CityConfig): number {
  const s = city.boss.baseStats;
  return city.boss.level * 100 + s.hp + s.atk + s.def + s.spa + s.spd + s.spe;
}

export function canEnterCity(save: SaveData, cityIndex: number): boolean {
  return cityIndex >= 0 && cityIndex < CITIES.length && cityIndex <= save.unlockedCityIndex;
}

/** 通关某城：解锁下一城、写入图鉴、按城市难度给伙伴经验 */
export function completeCity(save: SaveData, cityIndex: number, now = Date.now()): SaveData {
  const city = CITIES[cityIndex];
  if (!city) return save;
  const cleared = save.clearedCities.some(c => c.cityId === city.id)
    ? save.clearedCities
    : [...save.clearedCities, { cityId: city.id, clearedAt: now }];
  const next: SaveData = {
    ...save,
    unlockedCityIndex: Math.max(save.unlockedCityIndex, Math.min(CITIES.length - 1, cityIndex + 1)),
    clearedCities: cleared,
  };
  if (save.pet) {
    const growth = applyExp(save.pet.level, save.pet.exp, 30 * city.difficulty);
    next.pet = { ...save.pet, level: growth.level, exp: growth.exp };
  }
  return next;
}

export interface RouteValidation {
  ok: boolean;
  reasons: string[];
}

export function validateCityRoute(cities: CityConfig[] = CITIES): RouteValidation {
  const reasons: string[] = [];
  for (let i = 0; i < cities.length; i++) {
    const c = cities[i];
    if (c.legend.length < 2 || c.legend.length > 3) reasons.push(`${c.name} 传说开场需 2~3 句`);
    if (c.nodes[c.nodes.length - 1] !== 'boss') reasons.push(`${c.name} 需以 Boss 节点收尾`);
    if (c.nodes.length < 5 || c.nodes.length > 8) reasons.push(`${c.name} 节点数需为 5~8`);
    if (i > 0) {
      if (cities[i].difficulty <= cities[i - 1].difficulty) reasons.push(`${c.name} 难度未递增`);
      if (cityPower(c) <= cityPower(cities[i - 1])) reasons.push(`${c.name} Boss 强度未递增`);
    }
  }
  return { ok: reasons.length === 0, reasons };
}
