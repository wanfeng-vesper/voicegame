import type { CityConfig, PetProfile } from './types';

export interface ReportData {
  headline: string;
  petName: string;
  cityName: string;
  bossName: string;
  foodName: string;
  result: string;
  level: number;
  easterEgg: string | null;
}

/** 只构造公开展示字段，不包含照片原图、EXIF 或任何个人身份信息 */
export function buildReportData(pet: PetProfile, city: CityConfig, easterEgg: string | null = null): ReportData {
  return {
    headline: `带我家${pet.name}闯过${city.name}传说`,
    petName: pet.name,
    cityName: city.name,
    bossName: city.boss.name,
    foodName: city.food.name,
    result: '通关成功',
    level: pet.level,
    easterEgg,
  };
}

export function reportSummary(data: ReportData): string {
  return `通关！${data.headline}，击败${data.bossName}，奖励${data.foodName}`;
}
