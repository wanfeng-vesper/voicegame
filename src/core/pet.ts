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

export function updatePetSkills(pet: PetProfile, skills: PetProfile['skills']): PetProfile {
  const check = validateEquippedSkills(skills);
  if (!check.ok) throw new Error(check.reason);
  return { ...pet, skills: skills.map(s => ({ ...s, name: s.name.trim(), phrase: s.phrase.trim() })) };
}

export function withPet(save: SaveData, pet: PetProfile): SaveData {
  return { ...save, pet };
}
