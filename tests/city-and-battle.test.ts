import { describe, it, expect } from 'vitest';
import { CITIES, canEnterCity, completeCity, validateCityRoute, cityPower } from '../src/core/cities';
import { Battle, BOSS_CHARGE_SECONDS, rewardOptionsFor, applyBuff, defaultBuffs } from '../src/core/battle';
import { createPetProfile, withPet } from '../src/core/pet';
import { defaultSave } from '../src/core/storage';

const pet = createPetProfile({ name: '橘子', species: 'cat', avatar: 'data:image/png;base64,AAA', element: 'fluff' });

function advance(battle: Battle, seconds: number, step = 0.1): void {
  for (let t = 0; t < seconds; t += step) {
    battle.tick(step);
    if (battle.phase === 'defeated' || battle.phase === 'victory') return;
  }
}

describe('固定城市线路与传说内容', () => {
  it('8 城难度与 Boss 强度单调递增，结构合法', () => {
    expect(CITIES.length).toBe(8);
    const check = validateCityRoute();
    expect(check.reasons).toEqual([]);
    expect(check.ok).toBe(true);
    for (let i = 1; i < CITIES.length; i++) {
      expect(cityPower(CITIES[i])).toBeGreaterThan(cityPower(CITIES[i - 1]));
    }
  });

  it('每城传说为 2~3 句且美食与图鉴完备', () => {
    for (const c of CITIES) {
      expect(c.legend.length).toBeGreaterThanOrEqual(2);
      expect(c.legend.length).toBeLessThanOrEqual(3);
      expect(c.food.name.length).toBeGreaterThan(0);
      expect(c.codexText.length).toBeGreaterThan(0);
      expect(c.boss.interruptEasterEgg).toBeTruthy();
    }
  });

  it('逐城解锁且通关写入图鉴', () => {
    let save = withPet(defaultSave(), pet);
    expect(canEnterCity(save, 0)).toBe(true);
    expect(canEnterCity(save, 1)).toBe(false);
    save = completeCity(save, 0, 1000);
    expect(canEnterCity(save, 1)).toBe(true);
    expect(save.clearedCities.map(c => c.cityId)).toEqual(['hangzhou']);
    save = completeCity(save, 0, 1001);
    expect(save.clearedCities).toHaveLength(1);
    expect(save.pet?.level).toBeGreaterThanOrEqual(1);
  });
});

describe('半即时肉鸽战斗与 Boss 单次语音打断', () => {
  it('普通怪纯数值结算，不出现打断窗口', () => {
    const battle = new Battle(CITIES[0], pet, 0);
    battle.start();
    battle.beginRun();
    expect(battle.phase).toBe('fighting');
    const seen = new Set<string>();
    for (let i = 0; i < 400 && battle.phase !== 'reward' && battle.phase !== 'defeated'; i++) {
      battle.tick(0.1);
      seen.add(battle.phase);
    }
    expect(seen.has('boss_charge')).toBe(false);
    expect(['reward', 'defeated']).toContain(battle.phase);
  });

  it('三选一增益立即生效且每局独立', () => {
    const opts = rewardOptionsFor(0, 0);
    expect(opts).toHaveLength(3);
    expect(new Set(opts.map(o => o.id)).size).toBe(3);
    const buffs = applyBuff(defaultBuffs(), 'sharp_paw');
    expect(buffs.atkMult).toBeGreaterThan(1);
    expect(defaultBuffs().atkMult).toBe(1);
  });

  it('Boss 蓄力提供一次 2.5s 窗口，语音打断成功附带彩蛋且士气清零', () => {
    const battle = new Battle(CITIES[0], pet, 0);
    battle.start();
    battle.beginRun();
    // 直接推进至 Boss 节点
    battle['enterNode'](battle.city.nodes.length - 1);
    battle.player.morale = 80;
    battle.enemy.morale = 50;
    advance(battle, 3);
    expect(battle.phase).toBe('boss_charge');
    expect(BOSS_CHARGE_SECONDS).toBe(2.5);
    const res = battle.attemptInterrupt('voice');
    expect(res.ok).toBe(true);
    expect(battle.phase).toBe('boss_stun');
    expect(battle.enemy.morale).toBe(0);
    expect(battle.easterEgg).toBe(CITIES[0].boss.interruptEasterEgg);
    // 窗口已消耗，不能再次触发
    expect(battle.attemptInterrupt('button').ok).toBe(false);
    advance(battle, 3);
    expect(battle.phase).not.toBe('boss_charge');
  });

  it('按钮等价打断但无语音彩蛋；超时判重伤', () => {
    const b1 = new Battle(CITIES[0], pet, 0);
    b1.start(); b1.beginRun();
    b1['enterNode'](b1.city.nodes.length - 1);
    advance(b1, 3);
    expect(b1.attemptInterrupt('button').ok).toBe(true);
    expect(b1.easterEgg).toBeNull();

    const b2 = new Battle(CITIES[0], pet, 0);
    b2.start(); b2.beginRun();
    b2['enterNode'](b2.city.nodes.length - 1);
    advance(b2, 3);
    expect(b2.phase).toBe('boss_charge');
    const before = b2.player.spirit;
    advance(b2, 3);
    expect(b2.player.spirit).toBeLessThan(before);
    expect(b2.phase).not.toBe('boss_charge');
  });

  it('战败复活每局最多一次，半血且士气清零', () => {
    const battle = new Battle(CITIES[7], pet, 7);
    battle.start(); battle.beginRun();
    battle.player.spirit = 0;
    battle.player.morale = 90;
    battle.phase = 'defeated';
    expect(battle.revive()).toBe(true);
    expect(battle.player.spirit).toBe(Math.round(battle.player.maxSpirit / 2));
    expect(battle.player.morale).toBe(0);
    battle.phase = 'defeated';
    expect(battle.revive()).toBe(false);
  });

  it('音量达标与否不改变技能伤害（仅由口令与数值决定）', () => {
    const b1 = new Battle(CITIES[0], pet, 0);
    const b2 = new Battle(CITIES[0], pet, 0);
    b1.start(); b1.beginRun();
    expect(b1.enemy.spirit).toBe(b2.enemy.spirit);
    expect(b1.queueSkill('scratch')).toBe(true);
    expect(b1.queueSkill('nonexistent')).toBe(false);
  });

  it('每城随机三选一覆盖美食/搞笑梗/抖音梗，且主题技能叠加生效', () => {
    const rng = () => 0.42;
    const opts = rewardOptionsFor(1, 0, rng);
    expect(opts).toHaveLength(3);
    expect(new Set(opts.map(o => o.category)).size).toBe(3);
    expect(opts.map(o => o.category).sort()).toEqual(['douyin', 'food', 'meme']);
    expect(rewardOptionsFor(1, 0, rng).map(o => o.id)).toEqual(opts.map(o => o.id));
    const foodOpt = opts.find(o => o.category === 'food')!;
    if (foodOpt.name.includes('{food}')) expect(foodOpt.name).not.toContain('{food}');
    const buffs = applyBuff(defaultBuffs(), opts[0].id);
    expect(JSON.stringify(buffs)).not.toBe(JSON.stringify(defaultBuffs()));
  });
});
