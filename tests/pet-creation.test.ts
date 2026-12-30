import { describe, it, expect } from 'vitest';
import { validatePhoto, computeSquareCrop, createCircularAvatar, MAX_PHOTO_BYTES } from '../src/core/photo';
import { effectiveness, computeStats, applyExp, calcDamage, getNature, expForLevel } from '../src/core/stats';
import { SKILL_POOL, validateEquippedSkills, defaultEquippedSkills, getSkillDef } from '../src/core/skills';
import { createPetProfile, createDefaultPartner, DEFAULT_PARTNERS, updatePetSkills, withPet } from '../src/core/pet';
import { defaultSave } from '../src/core/storage';

describe('照片校验与 EXIF 剥离', () => {
  it('拒绝非图片与超限文件', () => {
    expect(validatePhoto('cat.txt', 100, 'text/plain').ok).toBe(false);
    expect(validatePhoto('cat.png', MAX_PHOTO_BYTES + 1, 'image/png').ok).toBe(false);
    expect(validatePhoto('cat.png', 0, 'image/png').ok).toBe(false);
  });

  it('接受合法图片', () => {
    expect(validatePhoto('cat.JPG', 1024, 'image/jpeg').ok).toBe(true);
    expect(validatePhoto('dog.webp', 2048, 'image/webp').ok).toBe(true);
  });

  it('居中正方形裁剪', () => {
    expect(computeSquareCrop(400, 200)).toEqual({ sx: 100, sy: 0, size: 200 });
    expect(computeSquareCrop(200, 400)).toEqual({ sx: 0, sy: 100, size: 200 });
  });

  it('重绘输出圆形 PNG 且不携带 EXIF', () => {
    const calls: string[] = [];
    const fakeCanvas = (size: number) => ({
      width: size,
      height: size,
      getContext: () => ({
        clearRect: () => {}, save: () => {}, restore: () => {},
        beginPath: () => {}, arc: () => calls.push('arc'), closePath: () => {}, clip: () => calls.push('clip'),
        drawImage: () => calls.push('draw'),
      }),
      toDataURL: (type?: string) => `data:${type};base64,PURE_PIXELS`,
    });
    const url = createCircularAvatar({} as unknown, 300, 200, fakeCanvas);
    expect(url).toBe('data:image/png;base64,PURE_PIXELS');
    expect(url).not.toContain('Exif');
    expect(calls).toEqual(['arc', 'clip', 'draw']);
  });
});

describe('后台经典六维数值', () => {
  it('4 系循环克制', () => {
    expect(effectiveness('fluff', 'bold')).toBe(1.3);
    expect(effectiveness('bold', 'sly')).toBe(1.3);
    expect(effectiveness('sly', 'calm')).toBe(1.3);
    expect(effectiveness('calm', 'fluff')).toBe(1.3);
    expect(effectiveness('bold', 'fluff')).toBeLessThan(1);
    expect(effectiveness('fluff', 'fluff')).toBe(1);
  });

  it('性格修正 +-10%', () => {
    const base = { hp: 60, atk: 50, def: 50, spa: 50, spd: 50, spe: 50 };
    const brave = computeStats(base, 'brave', 10);
    const gentle = computeStats(base, 'gentle', 10);
    expect(brave.atk).toBeGreaterThan(gentle.atk);
    expect(brave.spd).toBeLessThan(gentle.spd);
    expect(brave.hp).toBe(computeStats(base, 'gentle', 10).hp);
  });

  it('按经验曲线升级', () => {
    expect(expForLevel(2)).toBeGreaterThan(expForLevel(1));
    const r = applyExp(1, 0, 100);
    expect(r.level).toBeGreaterThan(1);
    expect(r.leveledUp).toBe(true);
    expect(applyExp(30, 99999, 1000).level).toBe(30);
  });

  it('伤害随士气与克制提升且可复现', () => {
    const base = { attackerLevel: 5, attackStat: 30, defenseStat: 25, power: 40, morale: 0 };
    const normal = calcDamage({ ...base, attackerElement: 'fluff', defenderElement: 'fluff' });
    const superEff = calcDamage({ ...base, attackerElement: 'fluff', defenderElement: 'bold' });
    const highMorale = calcDamage({ ...base, attackerElement: 'fluff', defenderElement: 'fluff', morale: 100 });
    expect(superEff.damage).toBeGreaterThan(normal.damage);
    expect(superEff.superEffective).toBe(true);
    expect(highMorale.damage).toBeGreaterThan(normal.damage);
    expect(calcDamage({ ...base, attackerElement: 'fluff', defenderElement: 'fluff' })).toEqual(normal);
    expect(getNature('unknown').id).toBe('brave');
  });
});

describe('梗技能装配与伙伴档案', () => {
  it('技能池包含猫狗行为梗', () => {
    expect(SKILL_POOL.length).toBeGreaterThanOrEqual(8);
    expect(getSkillDef('scratch')?.name).toBe('抓挠');
  });

  it('拒绝空口令、重复口令与非法数量', () => {
    const ok = defaultEquippedSkills('cat');
    expect(validateEquippedSkills(ok).ok).toBe(true);
    expect(validateEquippedSkills(ok.slice(0, 1)).ok).toBe(false);
    expect(validateEquippedSkills([{ ...ok[0], phrase: '' }, ok[1]]).ok).toBe(false);
    expect(validateEquippedSkills([ok[0], { ...ok[1], phrase: ok[0].phrase }]).ok).toBe(false);
    expect(validateEquippedSkills([ok[0], { ...ok[1], poolId: 'nope' }]).ok).toBe(false);
  });

  it('创建伙伴并保存自定义口令与档案', () => {
    const pet = createPetProfile({ name: '橘子', species: 'cat', avatar: 'data:image/png;base64,AAA', element: 'fluff' });
    const edited = updatePetSkills(pet, [
      { ...pet.skills[0], name: '喵喵拳', phrase: '喵喵拳' },
      pet.skills[1],
    ]);
    expect(edited.skills[0].phrase).toBe('喵喵拳');
    const save = withPet(defaultSave(), edited);
    expect(save.pet?.name).toBe('橘子');
    expect(save.pet?.skills).toHaveLength(2);
    expect(() => updatePetSkills(pet, [pet.skills[0], { ...pet.skills[0] }])).toThrow();
  });

  it('系统默认伙伴无需照片即可生成完整档案', () => {
    expect(DEFAULT_PARTNERS.length).toBeGreaterThanOrEqual(3);
    const ids = new Set(DEFAULT_PARTNERS.map(p => p.id));
    expect(ids.size).toBe(DEFAULT_PARTNERS.length);
    for (const seed of DEFAULT_PARTNERS) {
      const partner = createDefaultPartner(seed.id);
      expect(partner.name).toBe(seed.name);
      expect(partner.species).toBe(seed.species);
      expect(partner.element).toBe(seed.element);
      expect(partner.avatar).toBe('');
      expect(partner.natureId).toBe(seed.natureId);
      expect(validateEquippedSkills(partner.skills).ok).toBe(true);
      expect(partner.interruptPhrase).toBe('打断');
    }
    expect(createDefaultPartner('unknown').name).toBe(DEFAULT_PARTNERS[0].name);
  });
});
