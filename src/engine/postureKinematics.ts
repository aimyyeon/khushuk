import type { StandingHandPosture } from './mazhabResolver.js';

export type GenderPostureMode = 'male' | 'female';
export type PosturePoseKey = 'qiyam' | 'ruku' | 'itidal' | 'sujud' | 'julus' | 'tasyahhud';

export type Vec3 = [number, number, number];

export interface JointTransform {
  position: Vec3;
  rotation: Vec3;
}

export interface MannequinPose {
  poseKey: PosturePoseKey;
  gender: GenderPostureMode;
  pelvis: JointTransform;
  torso: JointTransform;
  head: JointTransform;
  leftUpperArm: JointTransform;
  rightUpperArm: JointTransform;
  leftForearm: JointTransform;
  rightForearm: JointTransform;
  leftThigh: JointTransform;
  rightThigh: JointTransform;
  leftCalf: JointTransform;
  rightCalf: JointTransform;
  elbowSpreadNoteBM: string;
  elbowSpreadNoteEN: string;
}

export interface SujudPointSpec {
  id: string;
  number: number;
  position: Vec3;
  labelBM: string;
  labelEN: string;
  detailBM: string;
  detailEN: string;
}

export const SUJUD_SEVEN_POINTS: ReadonlyArray<SujudPointSpec> = [
  {
    id: 'forehead',
    number: 1,
    position: [0, 0.015, 0.52],
    labelBM: 'Titik 1: Dahi',
    labelEN: 'Point 1: Forehead',
    detailBM: 'Dahi terbuka menyentuh lantai dengan tekanan sederhana dan Tuma\'ninah.',
    detailEN: 'Bare forehead contacts the prayer surface steadily with Tuma\'ninah.',
  },
  {
    id: 'right_palm',
    number: 2,
    position: [-0.26, 0.015, 0.36],
    labelBM: 'Titik 2: Tapak Tangan Kanan',
    labelEN: 'Point 2: Right Palm',
    detailBM: 'Tapak tangan kanan diletakkan rata menghala kiblat sejajar bahu.',
    detailEN: 'Right palm rests flat facing Qibla aligned near shoulder level.',
  },
  {
    id: 'left_palm',
    number: 3,
    position: [0.26, 0.015, 0.36],
    labelBM: 'Titik 3: Tapak Tangan Kiri',
    labelEN: 'Point 3: Left Palm',
    detailBM: 'Tapak tangan kiri diletakkan rata menghala kiblat sejajar bahu.',
    detailEN: 'Left palm rests flat facing Qibla aligned near shoulder level.',
  },
  {
    id: 'right_knee',
    number: 4,
    position: [-0.15, 0.015, -0.08],
    labelBM: 'Titik 4: Lutut Kanan',
    labelEN: 'Point 4: Right Knee',
    detailBM: 'Lutut kanan menampung berat badan dengan stabil di atas sejadah.',
    detailEN: 'Right knee grounded steadily on the prayer mat.',
  },
  {
    id: 'left_knee',
    number: 5,
    position: [0.15, 0.015, -0.08],
    labelBM: 'Titik 5: Lutut Kiri',
    labelEN: 'Point 5: Left Knee',
    detailBM: 'Lutut kiri menampung berat badan dengan stabil di atas sejadah.',
    detailEN: 'Left knee grounded steadily on the prayer mat.',
  },
  {
    id: 'right_toes',
    number: 6,
    position: [-0.13, 0.015, -0.52],
    labelBM: 'Titik 6: Perut Jari Kaki Kanan',
    labelEN: 'Point 6: Right Foot Toes',
    detailBM: 'Perut jari kaki kanan dilipat dan ditekan menghala arah kiblat.',
    detailEN: 'Underside of right foot toes flexed firmly toward Qibla.',
  },
  {
    id: 'left_toes',
    number: 7,
    position: [0.13, 0.015, -0.52],
    labelBM: 'Titik 7: Perut Jari Kaki Kiri',
    labelEN: 'Point 7: Left Foot Toes',
    detailBM: 'Perut jari kaki kiri dilipat dan ditekan menghala arah kiblat.',
    detailEN: 'Underside of left foot toes flexed firmly toward Qibla.',
  },
];

export function resolvePosturePoseKey(
  animationKey: string | null | undefined,
  diagramRef: string
): PosturePoseKey {
  const source = `${animationKey ?? ''} ${diagramRef}`.toLowerCase();
  if (source.includes('tasyahhud') || source.includes('tahiyat')) return 'tasyahhud';
  if (source.includes('julus') || source.includes('duduk')) return 'julus';
  if (source.includes('ruku')) return 'ruku';
  if (source.includes('sujud')) return 'sujud';
  if (source.includes('itidal') || source.includes('iktidal')) return 'itidal';
  return 'qiyam';
}

/**
 * Computes articulated joint transforms for the faceless procedural mannequin,
 * including Mazhab Syafi'i male vs. female posture spacing adjustments.
 */
export function getMannequinPose(
  poseKey: PosturePoseKey,
  gender: GenderPostureMode,
  handPosture: StandingHandPosture = 'qabd'
): MannequinPose {
  const isMale = gender === 'male';
  const hipHalfWidth = isMale ? 0.12 : 0.105;
  const shoulderHalfWidth = isMale ? 0.21 : 0.17;

  if (poseKey === 'ruku') {
    const elbowOut = isMale ? 0.22 : 0.08;
    return {
      poseKey,
      gender,
      pelvis: { position: [0, 0.92, -0.1], rotation: [0.1, 0, 0] },
      torso: { position: [0, 0.96, 0.16], rotation: [Math.PI / 2, 0, 0] },
      head: { position: [0, 0.97, 0.56], rotation: [0.05, 0, 0] },
      leftUpperArm: { position: [shoulderHalfWidth, 0.84, 0.34], rotation: [0.15, 0, -elbowOut] },
      rightUpperArm: { position: [-shoulderHalfWidth, 0.84, 0.34], rotation: [0.15, 0, elbowOut] },
      leftForearm: { position: [hipHalfWidth + 0.04, 0.58, 0.2], rotation: [-0.35, 0, 0] },
      rightForearm: { position: [-(hipHalfWidth + 0.04), 0.58, 0.2], rotation: [-0.35, 0, 0] },
      leftThigh: { position: [hipHalfWidth, 0.68, -0.06], rotation: [-0.08, 0, 0] },
      rightThigh: { position: [-hipHalfWidth, 0.68, -0.06], rotation: [-0.08, 0, 0] },
      leftCalf: { position: [hipHalfWidth, 0.25, -0.08], rotation: [0.04, 0, 0] },
      rightCalf: { position: [-hipHalfWidth, 0.25, -0.08], rotation: [0.04, 0, 0] },
      elbowSpreadNoteBM: isMale
        ? 'Lelaki: Siku direnggangkan sedikit dari rusuk sambil mengekalkan belakang rata 90°.'
        : 'Wanita: Siku dirapatkan ke sisi badan sambil mengekalkan belakang rata 90°.',
      elbowSpreadNoteEN: isMale
        ? 'Male posture: Elbows slightly distanced from the ribs while maintaining a flat 90° spine.'
        : 'Female posture: Elbows kept tucked closer to the sides while maintaining a flat 90° spine.',
    };
  }

  if (poseKey === 'sujud') {
    const elbowFlare = isMale ? 0.52 : 0.14;
    const armX = isMale ? 0.29 : 0.21;
    const pelvisY = isMale ? 0.44 : 0.34;
    return {
      poseKey,
      gender,
      pelvis: { position: [0, pelvisY, -0.12], rotation: [0.7, 0, 0] },
      torso: { position: [0, pelvisY - 0.13, 0.16], rotation: [2.05, 0, 0] },
      head: { position: [0, 0.12, 0.5], rotation: [0.55, 0, 0] },
      leftUpperArm: { position: [armX, 0.24, 0.34], rotation: [0.85, 0, -elbowFlare] },
      rightUpperArm: { position: [-armX, 0.24, 0.34], rotation: [0.85, 0, elbowFlare] },
      leftForearm: { position: [0.26, 0.12, 0.36], rotation: [0.25, 0, 0] },
      rightForearm: { position: [-0.26, 0.12, 0.36], rotation: [0.25, 0, 0] },
      leftThigh: { position: [0.15, 0.22, -0.1], rotation: [-0.35, 0, 0] },
      rightThigh: { position: [-0.15, 0.22, -0.1], rotation: [-0.35, 0, 0] },
      leftCalf: { position: [0.14, 0.08, -0.32], rotation: [1.38, 0, 0] },
      rightCalf: { position: [-0.14, 0.08, -0.32], rotation: [1.38, 0, 0] },
      elbowSpreadNoteBM: isMale
        ? 'Lelaki (Mazhab Syafi\'i): Siku direnggangkan dari rusuk dan perut diangkat jauh dari peha.'
        : 'Wanita (Mazhab Syafi\'i): Siku dan anggota dirapatkan secara kemas bagi memelihara kesopanan postur.',
      elbowSpreadNoteEN: isMale
        ? 'Male posture (Syafi\'i): Elbows flared away from ribs and abdomen lifted clear of the thighs.'
        : 'Female posture (Syafi\'i): Elbows and limbs kept compactly tucked for modesty.',
    };
  }

  if (poseKey === 'julus' || poseKey === 'tasyahhud') {
    const isTasyahhud = poseKey === 'tasyahhud';
    return {
      poseKey,
      gender,
      pelvis: { position: [0, 0.28, -0.06], rotation: [0, 0, 0] },
      torso: { position: [0, 0.56, -0.06], rotation: [0.04, 0, 0] },
      head: { position: [0, 0.94, -0.02], rotation: [0.2, 0, 0] },
      leftUpperArm: { position: [shoulderHalfWidth, 0.58, 0.0], rotation: [-0.45, 0, -0.08] },
      rightUpperArm: { position: [-shoulderHalfWidth, 0.58, 0.0], rotation: [-0.45, 0, 0.08] },
      leftForearm: { position: [hipHalfWidth + 0.03, 0.38, 0.16], rotation: [-1.25, 0, 0] },
      rightForearm: {
        position: [-(hipHalfWidth + 0.03), 0.38, isTasyahhud ? 0.2 : 0.16],
        rotation: [isTasyahhud ? -1.42 : -1.25, 0, 0],
      },
      leftThigh: { position: [hipHalfWidth, 0.24, 0.16], rotation: [-1.42, 0, 0] },
      rightThigh: { position: [-hipHalfWidth, 0.24, 0.16], rotation: [-1.42, 0, 0] },
      leftCalf: { position: [hipHalfWidth, 0.1, -0.04], rotation: [1.45, 0, 0] },
      rightCalf: { position: [-hipHalfWidth, 0.1, -0.04], rotation: [1.45, 0, 0] },
      elbowSpreadNoteBM: isTasyahhud
        ? 'Duduk Tasyahhud: Belakang tegak tenang, tangan kiri terhampar, jari telunjuk kanan bersedia untuk isyarat.'
        : 'Duduk Antara Dua Sujud: Tegakkan badan dengan tenang dan Tuma\'ninah.',
      elbowSpreadNoteEN: isTasyahhud
        ? 'Tasyahhud sitting: Upright calm torso, left palm flat on thigh, right index finger ready for the pointing gesture.'
        : 'Sitting between two sujuds: Upright settled torso with Tuma\'ninah.',
    };
  }

  // Qiyam (Qabd vs. Sadl) & I'tidal
  const isFoldedQabd = poseKey === 'qiyam' && handPosture === 'qabd';
  const isSadl = poseKey === 'qiyam' && handPosture === 'sadl';
  return {
    poseKey,
    gender,
    pelvis: { position: [0, 0.94, 0], rotation: [0, 0, 0] },
    torso: { position: [0, 1.24, 0], rotation: [0, 0, 0] },
    head: { position: [0, 1.64, 0.02], rotation: [0.18, 0, 0] },
    leftUpperArm: {
      position: [shoulderHalfWidth, 1.24, 0],
      rotation: [isFoldedQabd ? -0.35 : 0.05, 0, isMale ? -0.08 : -0.03],
    },
    rightUpperArm: {
      position: [-shoulderHalfWidth, 1.24, 0],
      rotation: [isFoldedQabd ? -0.35 : 0.05, 0, isMale ? 0.08 : 0.03],
    },
    leftForearm: {
      position: [
        isFoldedQabd ? 0.06 : shoulderHalfWidth + 0.02,
        isFoldedQabd ? 1.08 : 0.92,
        isFoldedQabd ? 0.14 : 0,
      ],
      rotation: [isFoldedQabd ? -1.45 : 0, 0, isFoldedQabd ? 0.9 : 0],
    },
    rightForearm: {
      position: [
        isFoldedQabd ? -0.06 : -(shoulderHalfWidth + 0.02),
        isFoldedQabd ? 1.1 : 0.92,
        isFoldedQabd ? 0.16 : 0,
      ],
      rotation: [isFoldedQabd ? -1.45 : 0, 0, isFoldedQabd ? -0.9 : 0],
    },
    leftThigh: { position: [hipHalfWidth, 0.68, 0], rotation: [0, 0, 0] },
    rightThigh: { position: [-hipHalfWidth, 0.68, 0], rotation: [0, 0, 0] },
    leftCalf: { position: [hipHalfWidth, 0.25, 0], rotation: [0, 0, 0] },
    rightCalf: { position: [-hipHalfWidth, 0.25, 0], rotation: [0, 0, 0] },
    elbowSpreadNoteBM: isFoldedQabd
      ? 'Berdiri Qiyam (Qabd): Bahu tenang menghadap kiblat dengan tangan diletakkan di bawah dada / atas pusat.'
      : isSadl
        ? 'Berdiri Qiyam (Sadl — Mazhab Maliki): Kedua-dua tangan dilepaskan lurus dengan tenang di sisi badan.'
        : "Berdiri I'tidal: Kembali tegak sepenuhnya dengan kedua-dua tangan di sisi dan Tuma'ninah.",
    elbowSpreadNoteEN: isFoldedQabd
      ? 'Standing Qiyam (Qabd): Calm upright posture facing Qibla with hands folded cleanly.'
      : isSadl
        ? 'Standing Qiyam (Sadl — Mazhab Maliki): Both arms rest naturally relaxed at the sides.'
        : "Standing I'tidal: Full upright return with arms relaxed and Tuma'ninah.",
  };
}
