import type { SaveData } from './types';
import { refreshTimers } from './storage';

export type FoodSource = 'free' | 'ad';

/** 体力足够即可开局，绝不弹强制广告 */
export function canStartRun(save: SaveData, now = Date.now()): boolean {
  return refreshTimers(save, now).stamina >= 1;
}

export function consumeStamina(save: SaveData, now = Date.now()): SaveData {
  const fresh = refreshTimers(save, now);
  if (fresh.stamina < 1) return fresh;
  const before = fresh.stamina;
  return {
    ...fresh,
    stamina: before - 1,
    staminaUpdatedAt: before === fresh.maxStamina ? now : fresh.staminaUpdatedAt,
  };
}

/** 免费或看广告领取当地美食补充体力；不提供内购 */
export function grantFood(save: SaveData, source: FoodSource, now = Date.now()): { save: SaveData; ok: boolean; reason?: string } {
  const fresh = refreshTimers(save, now);
  if (fresh.stamina >= fresh.maxStamina) return { save: fresh, ok: false, reason: '体力已满' };
  if (source === 'free' && fresh.dailyFreeMeals <= 0) {
    return { save: fresh, ok: false, reason: '今日免费美食已领完' };
  }
  return {
    save: {
      ...fresh,
      stamina: Math.min(fresh.maxStamina, fresh.stamina + 1),
      dailyFreeMeals: source === 'free' ? fresh.dailyFreeMeals - 1 : fresh.dailyFreeMeals,
      staminaUpdatedAt: fresh.stamina + 1 >= fresh.maxStamina ? now : fresh.staminaUpdatedAt,
    },
    ok: true,
  };
}

export function canClaimFreeFood(save: SaveData, now = Date.now()): boolean {
  const fresh = refreshTimers(save, now);
  return fresh.stamina < fresh.maxStamina && fresh.dailyFreeMeals > 0;
}
