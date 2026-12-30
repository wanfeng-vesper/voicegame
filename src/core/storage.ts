import type { SaveData } from './types';

export const SAVE_VERSION = 1;
export const SAVE_KEY = 'save';
export const MAX_STAMINA = 3;
export const DAILY_FREE_MEALS = 2;
export const STAMINA_RECOVER_MS = 15 * 60 * 1000;

export function dayKey(now: number): string {
  const d = new Date(now);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

export function defaultSave(now: number = Date.now()): SaveData {
  return {
    version: SAVE_VERSION,
    pet: null,
    unlockedCityIndex: 0,
    clearedCities: [],
    stamina: MAX_STAMINA,
    maxStamina: MAX_STAMINA,
    staminaUpdatedAt: now,
    dailyFreeMeals: DAILY_FREE_MEALS,
    dailyResetDay: dayKey(now),
    adsEnabled: true,
    muteMode: false,
  };
}

/** 恢复体力并执行每日刷新；对本地时间回拨做保守修正 */
export function refreshTimers(save: SaveData, now: number = Date.now()): SaveData {
  const next: SaveData = { ...save };
  if (next.dailyResetDay !== dayKey(now)) {
    next.dailyResetDay = dayKey(now);
    next.dailyFreeMeals = DAILY_FREE_MEALS;
  }
  if (next.stamina >= next.maxStamina) {
    next.staminaUpdatedAt = now;
    return next;
  }
  if (now < next.staminaUpdatedAt) {
    // 检测到时间回拨：不发放体力，重置计时起点
    next.staminaUpdatedAt = now;
    return next;
  }
  const gained = Math.floor((now - next.staminaUpdatedAt) / STAMINA_RECOVER_MS);
  if (gained > 0) {
    const before = next.stamina;
    next.stamina = Math.min(next.maxStamina, next.stamina + gained);
    const used = next.stamina - before;
    next.staminaUpdatedAt = used === gained ? next.staminaUpdatedAt + gained * STAMINA_RECOVER_MS : now;
  }
  return next;
}

/** 读取并规范化存档，兼容旧版本与损坏数据 */
export function parseSave(raw: string | null, now: number = Date.now()): SaveData {
  const base = defaultSave(now);
  if (!raw) return base;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return base;
    const merged: SaveData = {
      ...base,
      ...parsed,
      version: SAVE_VERSION,
      maxStamina: MAX_STAMINA,
      clearedCities: Array.isArray(parsed.clearedCities) ? parsed.clearedCities : [],
    };
    const idx = Number(merged.unlockedCityIndex);
    merged.unlockedCityIndex = Number.isFinite(idx) && idx >= 0 ? Math.floor(idx) : 0;
    merged.stamina = Math.max(0, Math.min(MAX_STAMINA, Number(merged.stamina) || 0));
    merged.staminaUpdatedAt = Number(merged.staminaUpdatedAt) || now;
    merged.dailyFreeMeals = Math.max(0, Number(merged.dailyFreeMeals) || 0);
    merged.adsEnabled = merged.adsEnabled !== false;
    merged.muteMode = merged.muteMode === true;
    if (merged.pet && !merged.pet.interruptPhrase) {
      merged.pet = { ...merged.pet, interruptPhrase: '打断' };
    }
    return refreshTimers(merged, now);
  } catch {
    return base;
  }
}

export function loadSave(readRaw: (key: string) => string | null, now?: number): SaveData {
  return parseSave(readRaw(SAVE_KEY), now);
}

export function persistSave(writeRaw: (key: string, value: string) => void, save: SaveData): void {
  writeRaw(SAVE_KEY, JSON.stringify(save));
}
