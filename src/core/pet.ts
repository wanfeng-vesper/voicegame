import type { Element, PetProfile, SaveData, Species, Stats } from './types';
import { BASE_STATS_BY_ELEMENT, NATURES } from './stats';
import { defaultEquippedSkills, validateEquippedSkills } from './skills';

export interface CreatePetInput {
  name: string;
  species: Species;
  avatar: string;
  bodyId?: string;
  accessoryId?: string;
  element: Element;
  natureId?: string;
  baseStats?: Stats;
}

export function createPetProfile(input: CreatePetInput): PetProfile {
  const natureId = input.natureId ?? NATURES[0].id;
  const skills = defaultEquippedSkills(input.species);
  return {
    id: `pet_${Date.now().toString(36)}`,
    name: input.name.trim() || '小基米',
    species: input.species,
    avatar: input.avatar,
    bodyId: input.bodyId ?? 'round',
    accessoryId: input.accessoryId ?? 'none',
    element: input.element,
    natureId,
    baseStats: input.baseStats ?? { ...BASE_STATS_BY_ELEMENT[input.element] },
    level: 1,
    exp: 0,
    skills,
    interruptPhrase: '打断',
  };
}

export interface DefaultPartner {
  id: string;
  name: string;
  species: Species;
  element: Element;
  accessoryId: string;
  natureId: string;
  tagline: string;
}

export const DEFAULT_PARTNERS: DefaultPartner[] = [
  { id: 'orange', name: '橘子', species: 'cat', element: 'fluff', accessoryId: 'bow', natureId: 'hearty', tagline: '爱晒太阳的橘猫' },
  { id: 'shiba', name: '阿柴', species: 'dog', element: 'bold', accessoryId: 'scarf', natureId: 'brave', tagline: '精神满满的柴犬' },
  { id: 'tuanzi', name: '团子', species: 'cat', element: 'sly', accessoryId: 'glasses', natureId: 'clever', tagline: '机灵的奶牛猫' },
  { id: 'nuomi', name: '糯米', species: 'dog', element: 'calm', accessoryId: 'bow', natureId: 'gentle', tagline: '慢悠悠的小白狗' },
];

export function createDefaultPartner(id: string): PetProfile {
  const seed = DEFAULT_PARTNERS.find(p => p.id === id) ?? DEFAULT_PARTNERS[0];
  return createPetProfile({
    name: seed.name,
    species: seed.species,
    element: seed.element,
    avatar: '',
    accessoryId: seed.accessoryId,
    natureId: seed.natureId,
  });
}

export function updatePetSkills(pet: PetProfile, skills: PetProfile['skills']): PetProfile {
  const check = validateEquippedSkills(skills);
  if (!check.ok) throw new Error(check.reason);
  return { ...pet, skills: skills.map(s => ({ ...s, name: s.name.trim(), phrase: s.phrase.trim() })) };
}

export function withPet(save: SaveData, pet: PetProfile): SaveData {
  return { ...save, pet };
}
