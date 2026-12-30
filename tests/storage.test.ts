import { describe, it, expect } from 'vitest';
import { defaultSave, parseSave, refreshTimers, STAMINA_RECOVER_MS, DAILY_FREE_MEALS } from '../src/core/storage';

describe('本地存档', () => {
  const NOW = new Date(2026, 11, 30, 12, 0, 0).getTime();

  it('首次读取返回默认存档', () => {
    const save = parseSave(null, NOW);
    expect(save.version).toBe(1);
    expect(save.pet).toBeNull();
    expect(save.unlockedCityIndex).toBe(0);
    expect(save.dailyFreeMeals).toBe(DAILY_FREE_MEALS);
  });

  it('兼容旧版本字段并忽略损坏 JSON', () => {
    const legacy = JSON.stringify({ version: 0, unlockedCityIndex: 3, stamina: 2 });
    expect(parseSave(legacy, NOW).unlockedCityIndex).toBe(3);
    expect(parseSave(legacy, NOW).version).toBe(1);
    expect(parseSave('{broken', NOW).unlockedCityIndex).toBe(0);
  });

  it('按自然时间恢复体力且不超过上限', () => {
    const save = { ...defaultSave(NOW), stamina: 1, staminaUpdatedAt: NOW };
    const later = refreshTimers(save, NOW + STAMINA_RECOVER_MS * 2);
    expect(later.stamina).toBe(3);
    const muchLater = refreshTimers(save, NOW + STAMINA_RECOVER_MS * 99);
    expect(muchLater.stamina).toBe(save.maxStamina);
  });

  it('时间回拨不发放体力并修正计时起点', () => {
    const save = { ...defaultSave(NOW), stamina: 1, staminaUpdatedAt: NOW };
    const rolledBack = refreshTimers(save, NOW - 3600_000);
    expect(rolledBack.stamina).toBe(1);
    expect(rolledBack.staminaUpdatedAt).toBe(NOW - 3600_000);
  });

  it('跨日重置每日免费美食', () => {
    const save = { ...defaultSave(NOW), dailyFreeMeals: 0, dailyResetDay: '2026-11-30' };
    const nextDay = refreshTimers(save, new Date(2026, 11, 31, 1, 0, 0).getTime());
    expect(nextDay.dailyFreeMeals).toBe(DAILY_FREE_MEALS);
  });
});
