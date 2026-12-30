import type { BattlePhase, CityConfig, Element, MonsterConfig, PetProfile, Stats } from './types';
import { computeStats, calcDamage, isSuperEffective } from './stats';
import { getSkillDef } from './skills';
import { CITY_SKILL_BY_ID, rollCitySkillChoices, type CitySkillCategory } from './citySkills';

export const ACTION_INTERVAL = 0.9;
export const BOSS_CHARGE_SECONDS = 2.5;
export const MAX_MORALE = 100;

export interface Combatant {
  name: string;
  element: Element;
  level: number;
  stats: Stats;
  spirit: number;
  maxSpirit: number;
  morale: number;
}

export interface RunBuffs {
  atkMult: number;
  defMult: number;
  maxSpiritMult: number;
  moraleGainMult: number;
  cooldownReduction: number;
  healMult: number;
  incomingMult: number;
}

export interface BuffDef {
  id: string;
  name: string;
  description: string;
  apply: (b: RunBuffs) => void;
}

export const BUFF_POOL: BuffDef[] = [
  { id: 'sharp_paw', name: '磨亮小爪', description: '本局攻击 +15%', apply: b => { b.atkMult *= 1.15; } },
  { id: 'thick_fur', name: '蓬松毛甲', description: '本局防御 +15%', apply: b => { b.defMult *= 1.15; } },
  { id: 'big_appetite', name: '胃口大开', description: '本局战意上限 +15% 并回复 15%', apply: b => { b.maxSpiritMult *= 1.15; } },
  { id: 'loud_voice', name: '中气十足', description: '本局士气获取 +30%', apply: b => { b.moraleGainMult *= 1.3; } },
  { id: 'quick_paws', name: '手脚麻利', description: '本局技能冷却 -1', apply: b => { b.cooldownReduction += 1; } },
  { id: 'snack_lover', name: '零食达人', description: '本局补给与回复效果 +40%', apply: b => { b.healMult *= 1.4; } },
  { id: 'tough_skin', name: '厚脸皮', description: '本局受到伤害 -12%', apply: b => { b.incomingMult *= 0.88; } },
];

export interface RewardOption {
  id: string;
  name: string;
  description: string;
  category?: CitySkillCategory;
}

export function defaultBuffs(): RunBuffs {
  return {
    atkMult: 1, defMult: 1, maxSpiritMult: 1, moraleGainMult: 1,
    cooldownReduction: 0, healMult: 1, incomingMult: 1,
  };
}

export function applyBuff(buffs: RunBuffs, id: string): RunBuffs {
  const def = BUFF_POOL.find(b => b.id === id);
  if (def) {
    const next = { ...buffs };
    def.apply(next);
    return next;
  }
  const citySkill = CITY_SKILL_BY_ID.get(id);
  if (!citySkill) return buffs;
  let next = { ...buffs };
  for (const buffId of citySkill.buffIds) {
    const part = BUFF_POOL.find(b => b.id === buffId);
    if (part) { part.apply(next); next = { ...next }; }
  }
  return next;
}

export function rewardOptionsFor(
  nodeIndex: number,
  cityIndex: number,
  rng: () => number = Math.random,
): RewardOption[] {
  return rollCitySkillChoices(cityIndex, nodeIndex, rng);
}

export interface InterruptResult {
  ok: boolean;
  reason?: string;
}

export class Battle {
  readonly city: CityConfig;
  readonly pet: PetProfile;
  readonly cityIndex: number;
  phase: BattlePhase = 'intro';
  nodeIndex = 0;
  buffs: RunBuffs = defaultBuffs();
  player: Combatant;
  enemy: Combatant;
  currentMonster: MonsterConfig;
  queuedSkillId: string | null = null;
  rewardOptions: RewardOption[] = [];
  reviveUsed = false;
  easterEgg: string | null = null;
  log: string[] = [];

  private actionTimer = 0;
  private actionTick = 0;
  private cooldowns: Record<string, number> = {};
  private chargeRemaining = 0;
  private chargeTriggered = false;
  private chargeConsumed = false;
  private stunTicks = 0;

  constructor(city: CityConfig, pet: PetProfile, cityIndex = 0) {
    this.city = city;
    this.pet = pet;
    this.cityIndex = cityIndex;
    const stats = computeStats(pet.baseStats, pet.natureId, pet.level);
    const maxSpirit = Math.max(1, Math.round(stats.hp * this.buffs.maxSpiritMult));
    this.player = { name: pet.name, element: pet.element, level: pet.level, stats, spirit: maxSpirit, maxSpirit, morale: 0 };
    this.currentMonster = city.normal[0];
    this.enemy = this.makeEnemy(this.currentMonster);
  }

  private makeEnemy(monster: MonsterConfig): Combatant {
    const stats = computeStats(monster.baseStats, 'brave', monster.level);
    return { name: monster.name, element: monster.element, level: monster.level, stats, spirit: stats.hp, maxSpirit: stats.hp, morale: 0 };
  }

  start(): void {
    this.phase = 'intro';
    this.log = [`来到${this.city.name}：${this.city.legend[0]}`];
  }

  beginRun(): void {
    this.enterNode(0);
  }

  private enterNode(index: number): void {
    this.nodeIndex = index;
    this.queuedSkillId = null;
    this.actionTimer = 0;
    const kind = this.city.nodes[index];
    if (!kind) { this.phase = 'victory'; return; }
    if (kind === 'food') {
      this.phase = 'food';
      this.log.push(`发现补给：${this.city.food.name}`);
      return;
    }
    const monster = kind === 'boss' ? this.city.boss : kind === 'elite' ? this.city.elite : this.city.normal[index % this.city.normal.length];
    this.currentMonster = monster;
    this.enemy = this.makeEnemy(monster);
    this.phase = 'fighting';
    this.chargeTriggered = false;
    this.chargeConsumed = false;
    this.chargeRemaining = 0;
    this.stunTicks = 0;
    if (kind === 'boss') {
      this.healPlayer(0.2);
      this.log.push(`${monster.name} 登场！深吸一口气，恢复少量战意`);
    }
    else this.log.push(`遭遇 ${monster.name}`);
  }

  /** 半即时推进；返回是否发生状态变化 */
  tick(dtSeconds: number): boolean {
    if (this.phase === 'boss_charge') {
      this.chargeRemaining -= dtSeconds;
      if (this.chargeRemaining <= 0) {
        this.failInterrupt();
        return true;
      }
      return false;
    }
    if (this.phase !== 'fighting' && this.phase !== 'boss_stun') return false;
    this.actionTimer += Math.max(0, dtSeconds);
    if (this.actionTimer < ACTION_INTERVAL) return false;
    this.actionTimer -= ACTION_INTERVAL;
    this.actionTick++;
    this.performActionPoint();
    return true;
  }

  private performActionPoint(): void {
    if (this.phase === 'boss_stun') {
      this.stunTicks--;
      if (this.stunTicks <= 0) this.phase = 'fighting';
      return;
    }
    // 玩家行动：优先执行排队的技能，否则自动普攻
    if (this.queuedSkillId) {
      const id = this.queuedSkillId;
      this.queuedSkillId = null;
      this.useSkill(id);
    } else {
      this.autoAttack();
    }
    if (this.enemy.spirit <= 0) { this.onEnemyDefeated(); return; }

    // Boss 蓄力窗口：整场战斗触发一次
    if (this.currentMonster.isBoss && !this.chargeConsumed && this.actionTick >= 2) {
      this.chargeTriggered = true;
      this.chargeConsumed = true;
      this.chargeRemaining = BOSS_CHARGE_SECONDS;
      this.phase = 'boss_charge';
      this.log.push(`${this.enemy.name} 正在蓄力！喊出入口令或点打断按钮！`);
      return;
    }
    if (this.stunTicks > 0) { this.stunTicks--; return; }
    this.enemyAttack();
    if (this.player.spirit <= 0) this.phase = 'defeated';
  }

  private gainMorale(amount: number): void {
    this.player.morale = Math.min(MAX_MORALE, this.player.morale + Math.round(amount * this.buffs.moraleGainMult));
  }

  private healPlayer(ratio: number): void {
    const amount = Math.round(this.player.maxSpirit * ratio * this.buffs.healMult);
    this.player.spirit = Math.min(this.player.maxSpirit, this.player.spirit + amount);
  }

  private autoAttack(): void {
    const dmg = calcDamage({
      attackerLevel: this.player.level,
      attackerElement: this.player.element,
      defenderElement: this.enemy.element,
      attackStat: this.player.stats.atk * this.buffs.atkMult,
      defenseStat: this.enemy.stats.def,
      power: 32,
      morale: this.player.morale,
    });
    this.enemy.spirit = Math.max(0, this.enemy.spirit - dmg.damage);
    this.gainMorale(4);
    if (dmg.superEffective) this.log.push('克制！');
  }

  /** 队列一个技能，在下一个行动点执行（含冷却校验） */
  queueSkill(poolId: string): boolean {
    if (this.phase !== 'fighting' && this.phase !== 'boss_stun') return false;
    const def = getSkillDef(poolId);
    if (!def) return false;
    if (!this.pet.skills.some(s => s.poolId === poolId)) return false;
    const cd = Math.max(0, (this.cooldowns[poolId] ?? 0) - this.buffs.cooldownReduction);
    if (cd > 0) return false;
    this.queuedSkillId = poolId;
    return true;
  }

  private useSkill(poolId: string): void {
    const def = getSkillDef(poolId);
    if (!def) return;
    const cd = Math.max(0, def.cooldown - this.buffs.cooldownReduction);
    if (cd > 0) this.cooldowns[poolId] = cd + 1;
    else this.cooldowns[poolId] = 0;
    this.gainMorale(def.moraleGain);
    if (def.healRatio) this.healPlayer(def.healRatio);
    if (def.power > 0) {
      const attackStat = def.category === 'special' ? this.player.stats.spa : this.player.stats.atk;
      const defenseStat = def.category === 'special' ? this.enemy.stats.spd : this.enemy.stats.def;
      const dmg = calcDamage({
        attackerLevel: this.player.level,
        attackerElement: this.player.element,
        defenderElement: this.enemy.element,
        attackStat: attackStat * this.buffs.atkMult,
        defenseStat,
        power: def.power,
        morale: this.player.morale,
      });
      this.enemy.spirit = Math.max(0, this.enemy.spirit - dmg.damage);
      this.log.push(`${def.name}！造成 ${dmg.damage} 点伤害${dmg.superEffective ? '，克制！' : ''}`);
    } else {
      this.log.push(`${def.name}！战意恢复`);
    }
    for (const key of Object.keys(this.cooldowns)) {
      if (this.cooldowns[key] > 0) this.cooldowns[key]--;
    }
  }

  private enemyAttack(): void {
    const power = this.currentMonster.isBoss ? 8 + this.city.difficulty
      : this.currentMonster.name === this.city.elite.name ? 11 + this.city.difficulty
      : 8 + this.city.difficulty;
    const dmg = calcDamage({
      attackerLevel: this.enemy.level,
      attackerElement: this.enemy.element,
      defenderElement: this.player.element,
      attackStat: this.enemy.stats.atk,
      defenseStat: this.player.stats.def * this.buffs.defMult,
      power,
      morale: 0,
    });
    const final = Math.max(1, Math.floor(dmg.damage * this.buffs.incomingMult));
    this.player.spirit = Math.max(0, this.player.spirit - final);
    this.log.push(`${this.enemy.name} 反击 ${final} 点`);
  }

  private onEnemyDefeated(): void {
    const kind = this.city.nodes[this.nodeIndex];
    this.gainMorale(10);
    if (this.nodeIndex >= this.city.nodes.length - 1 || kind === 'boss') {
      this.phase = 'victory';
      this.log.push(`击败 ${this.enemy.name}，通关${this.city.name}！`);
      return;
    }
    this.rewardOptions = rewardOptionsFor(this.nodeIndex, this.cityIndex);
    this.phase = 'reward';
    this.log.push(`${this.enemy.name} 退场，选一个本局增益`);
  }

  chooseReward(index: number): boolean {
    if (this.phase !== 'reward') return false;
    const option = this.rewardOptions[index];
    if (!option) return false;
    this.buffs = applyBuff(this.buffs, option.id);
    if (option.id === 'big_appetite') this.healPlayer(0.15);
    const maxSpirit = Math.max(1, Math.round(this.player.stats.hp * this.buffs.maxSpiritMult));
    this.player.spirit = Math.min(maxSpirit, this.player.spirit + (maxSpirit - this.player.maxSpirit));
    this.player.maxSpirit = maxSpirit;
    this.log.push(`获得增益：${option.name}`);
    this.enterNode(this.nodeIndex + 1);
    return true;
  }

  eatFood(): boolean {
    if (this.phase !== 'food') return false;
    this.healPlayer(this.city.food.healRatio);
    this.log.push(`吃下${this.city.food.name}，战意恢复`);
    this.enterNode(this.nodeIndex + 1);
    return true;
  }

  /** Boss 打断：语音与按钮等价，仅语音成功附带彩蛋 */
  attemptInterrupt(source: 'voice' | 'button'): InterruptResult {
    if (this.phase !== 'boss_charge') return { ok: false, reason: '当前不在打断窗口' };
    if (this.chargeTriggered === false) return { ok: false, reason: '无有效打断窗口' };
    this.chargeTriggered = false;
    this.chargeRemaining = 0;
    this.phase = 'boss_stun';
    this.stunTicks = 2;
    this.enemy.morale = 0;
    this.gainMorale(15);
    if (source === 'voice' && this.city.boss.interruptEasterEgg) {
      this.easterEgg = this.city.boss.interruptEasterEgg;
    }
    this.log.push(source === 'voice' ? '语音打断成功！Boss 眩晕' : '按钮打断成功！Boss 眩晕');
    return { ok: true };
  }

  /** 音量过小或超时：视为打断失败，承受一次重伤 */
  failInterrupt(): void {
    if (this.phase !== 'boss_charge') return;
    this.chargeTriggered = false;
    this.chargeRemaining = 0;
    this.phase = 'fighting';
    const ratio = this.city.boss.heavyHitRatio ?? 0.4;
    const damage = Math.round(this.player.maxSpirit * ratio * this.buffs.incomingMult);
    this.player.spirit = Math.max(0, this.player.spirit - damage);
    this.log.push(`${this.enemy.name} 大招命中！损失 ${damage} 点战意`);
    if (this.player.spirit <= 0) this.phase = 'defeated';
  }

  /** 看广告复活：每局最多 1 次，半血且士气清零 */
  revive(): boolean {
    if (this.phase !== 'defeated' || this.reviveUsed) return false;
    this.reviveUsed = true;
    this.player.spirit = Math.round(this.player.maxSpirit / 2);
    this.player.morale = 0;
    this.phase = 'fighting';
    this.log.push('复活！恢复一半战意，士气清零');
    return true;
  }

  isSuperEffectiveNow(): boolean {
    return isSuperEffective(this.player.element, this.enemy.element);
  }

  get chargeSecondsLeft(): number {
    return this.phase === 'boss_charge' ? Math.max(0, this.chargeRemaining) : 0;
  }
}
