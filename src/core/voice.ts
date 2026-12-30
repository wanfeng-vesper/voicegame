import type { PetProfile } from './types';

export const VOLUME_THRESHOLD = 0.025;

export type VoiceCommand =
  | { kind: 'skill'; poolId: string; phrase: string }
  | { kind: 'reward'; index: number }
  | { kind: 'interrupt' }
  | null;

export type CommandContext = 'battle' | 'reward' | 'boss_charge';

/** 音量下限闸门：达标即放行，不因更大音量提供任何加成 */
export function passesVolumeGate(rms: number): boolean {
  return Number.isFinite(rms) && rms >= VOLUME_THRESHOLD;
}

export function normalizePhrase(text: string): string {
  return text.replace(/[\s，。！？、,.!?~～"'"'：:]/g, '').toLowerCase();
}

const REWARD_WORDS: Array<[string[], number]> = [
  [['第一个', '一号', '选一', '1', '一'], 0],
  [['第二个', '二号', '选二', '2', '二'], 1],
  [['第三个', '三号', '选三', '3', '三'], 2],
];

const DEFAULT_INTERRUPT_WORDS = ['打断', '住手', '别打', '停'];

/** 短词表匹配：仅根据玩家自定义口令与固定选项词映射指令 */
export function matchCommand(text: string, pet: PetProfile, context: CommandContext): VoiceCommand {
  const normalized = normalizePhrase(text);
  if (!normalized) return null;

  if (context === 'reward') {
    for (const [words, index] of REWARD_WORDS) {
      if (words.some(w => normalized.includes(normalizePhrase(w)))) return { kind: 'reward', index };
    }
    return null;
  }

  if (context === 'boss_charge') {
    const interruptWords = [pet.interruptPhrase || '打断', ...DEFAULT_INTERRUPT_WORDS,
      ...pet.skills.map(s => s.phrase)];
    if (interruptWords.some(w => normalized.includes(normalizePhrase(w)))) return { kind: 'interrupt' };
    return null;
  }

  for (const skill of pet.skills) {
    if (normalized.includes(normalizePhrase(skill.phrase))) {
      return { kind: 'skill', poolId: skill.poolId, phrase: skill.phrase };
    }
  }
  return null;
}
