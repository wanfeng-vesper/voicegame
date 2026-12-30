import { describe, it, expect } from 'vitest';
import { passesVolumeGate, matchCommand, VOLUME_THRESHOLD } from '../src/core/voice';
import { canStartRun, consumeStamina, grantFood, canClaimFreeFood } from '../src/core/stamina';
import { buildReportData, reportSummary } from '../src/core/report';
import { createPetProfile, updatePetSkills } from '../src/core/pet';
import { CITIES } from '../src/core/cities';
import { defaultSave } from '../src/core/storage';

const NOW = new Date(2026, 11, 30, 10, 0, 0).getTime();
const pet = updatePetSkills(
  createPetProfile({ name: '橘子', species: 'cat', avatar: 'data:image/png;base64,AAA', element: 'fluff' }),
  [
    { poolId: 'scratch', name: '喵喵拳', phrase: '喵喵拳' },
    { poolId: 'hiss', name: '哈气', phrase: '哈气' },
  ],
);

describe('语音闸门与短词表匹配', () => {
  it('低于阈值判无效，达标后更大音量不改变判定', () => {
    expect(passesVolumeGate(VOLUME_THRESHOLD - 0.001)).toBe(false);
    expect(passesVolumeGate(VOLUME_THRESHOLD)).toBe(true);
    expect(passesVolumeGate(0.95)).toBe(true);
  });

  it('匹配自定义技能、三选一与打断口令', () => {
    expect(matchCommand('喵喵拳！', pet, 'battle')).toEqual({ kind: 'skill', poolId: 'scratch', phrase: '喵喵拳' });
    expect(matchCommand('哈气', pet, 'boss_charge')).toEqual({ kind: 'interrupt' });
    expect(matchCommand('打断！', pet, 'boss_charge')).toEqual({ kind: 'interrupt' });
    expect(matchCommand('第二个', pet, 'reward')).toEqual({ kind: 'reward', index: 1 });
    expect(matchCommand('今天天气不错', pet, 'battle')).toBeNull();
  });
});

describe('美食体力软门槛', () => {
  it('体力充足开局不弹广告', () => {
    const save = defaultSave(NOW);
    expect(canStartRun(save, NOW)).toBe(true);
    expect(consumeStamina(save, NOW).stamina).toBe(save.stamina - 1);
  });

  it('体力不足时免费美食与广告两条路径都可用', () => {
    let save = { ...defaultSave(NOW), stamina: 0 };
    expect(canStartRun(save, NOW)).toBe(false);
    expect(canClaimFreeFood(save, NOW)).toBe(true);
    const free = grantFood(save, 'free', NOW);
    expect(free.ok).toBe(true);
    expect(free.save.stamina).toBe(1);
    expect(free.save.dailyFreeMeals).toBe(save.dailyFreeMeals - 1);
    const ad = grantFood(save, 'ad', NOW);
    expect(ad.ok).toBe(true);
    expect(ad.save.stamina).toBe(1);
    save = free.save;
    const free2 = grantFood({ ...save, stamina: 0 }, 'free', NOW);
    expect(free2.ok).toBe(true);
    expect(grantFood({ ...free2.save, stamina: 0 }, 'free', NOW).ok).toBe(false);
    expect(grantFood({ ...save, stamina: 0 }, 'ad', NOW).ok).toBe(true);
  });

  it('体力满时不需要领取美食', () => {
    expect(grantFood(defaultSave(NOW), 'ad', NOW).ok).toBe(false);
  });
});

describe('战报卡数据隐私', () => {
  it('只包含公开展示字段，不含 EXIF 或个人身份信息', () => {
    const data = buildReportData(pet, CITIES[0], CITIES[0].boss.interruptEasterEgg ?? null);
    const json = JSON.stringify(data);
    expect(data.petName).toBe('橘子');
    expect(data.cityName).toBe('杭州');
    expect(data.bossName).toBe('西湖醋鱼精');
    expect(json).not.toContain('Exif');
    expect(json).not.toContain('base64');
    expect(json).not.toContain('avatar');
    expect(reportSummary(data)).toContain('通关');
  });
});
