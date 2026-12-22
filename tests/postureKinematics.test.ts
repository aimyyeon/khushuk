import { describe, expect, it } from 'vitest';
import {
  SUJUD_SEVEN_POINTS,
  getMannequinPose,
  resolvePosturePoseKey,
} from '../src/engine/postureKinematics.js';

describe('Phase 3 Posture Kinematics Engine', () => {
  it('exposes all 7 Sujud anatomical grounding points', () => {
    expect(SUJUD_SEVEN_POINTS).toHaveLength(7);
    expect(SUJUD_SEVEN_POINTS.map((p) => p.number)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it('resolves pose keys from animationKey and diagramRef fallbacks', () => {
    expect(resolvePosturePoseKey('anim_ruku', 'qiyam')).toBe('ruku');
    expect(resolvePosturePoseKey(null, 'assets/sujud.svg')).toBe('sujud');
    expect(resolvePosturePoseKey(null, 'tahiyat_akhir')).toBe('tasyahhud');
    expect(resolvePosturePoseKey('itidal_pose', 'other')).toBe('itidal');
    expect(resolvePosturePoseKey(null, 'duduk_antara_dua_sujud')).toBe('julus');
    expect(resolvePosturePoseKey(null, 'unknown')).toBe('qiyam');
  });

  it('differentiates Male vs Female kinematic spacing across poses', () => {
    const maleSujud = getMannequinPose('sujud', 'male');
    const femaleSujud = getMannequinPose('sujud', 'female');
    // Male Sujud keeps wider arm/elbow spread and higher pelvis clearance than female Sujud
    expect(maleSujud.leftUpperArm.position[0]).toBeGreaterThan(femaleSujud.leftUpperArm.position[0]);
    expect(maleSujud.pelvis.position[1]).toBeGreaterThan(femaleSujud.pelvis.position[1]);

    const maleRuku = getMannequinPose('ruku', 'male');
    const femaleRuku = getMannequinPose('ruku', 'female');
    expect(maleRuku.leftUpperArm.rotation[2]).not.toEqual(femaleRuku.leftUpperArm.rotation[2]);

    const julus = getMannequinPose('julus', 'male');
    const tasyahhud = getMannequinPose('tasyahhud', 'female');
    expect(tasyahhud.rightForearm.position[2]).not.toEqual(julus.rightForearm.position[2]);

    const qiyamMale = getMannequinPose('qiyam', 'male', 'qabd');
    const qiyamFemale = getMannequinPose('qiyam', 'female', 'qabd');
    const qiyamSadl = getMannequinPose('qiyam', 'male', 'sadl');
    const itidal = getMannequinPose('itidal', 'male');
    expect(qiyamMale.leftUpperArm.rotation[2]).not.toEqual(qiyamFemale.leftUpperArm.rotation[2]);
    expect(qiyamSadl.leftForearm.position[2]).toBe(0);
    expect(qiyamSadl.elbowSpreadNoteEN).toContain('Sadl');
    expect(itidal.leftForearm.position[2]).toBe(0);
  });
});
