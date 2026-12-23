import { Component, useMemo, useRef, useState, type ReactNode } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { Box, Users } from 'lucide-react';
import type { AppLanguage } from '../db/khusyukDb.js';
import {
  SUJUD_SEVEN_POINTS,
  getMannequinPose,
  resolvePosturePoseKey,
  type GenderPostureMode,
  type JointTransform,
  type MannequinPose,
  type SujudPointSpec,
} from '../engine/postureKinematics.js';
import type { StandingHandPosture } from '../engine/mazhabResolver.js';
import type { GenderNotes } from '../types/domain.js';
import sujudGlowVert from '../shaders/sujudGlow.vert.glsl?raw';
import sujudGlowFrag from '../shaders/sujudGlow.frag.glsl?raw';

export interface PostureViewport3DProps {
  animationKey: string | null;
  diagramRef: string;
  language: AppLanguage;
  handPosture?: StandingHandPosture;
  genderNotes?: GenderNotes;
}

function CapsuleLimb({
  transform,
  radius,
  length,
  color,
}: {
  transform: JointTransform;
  radius: number;
  length: number;
  color: string;
}) {
  return (
    <mesh position={transform.position} rotation={transform.rotation} castShadow receiveShadow>
      <capsuleGeometry args={[radius, length, 8, 16]} />
      <meshStandardMaterial color={color} roughness={0.55} metalness={0.08} />
    </mesh>
  );
}

function FacelessMannequinRig({ pose }: { pose: MannequinPose }) {
  const bodyColor = pose.gender === 'male' ? '#0F766E' : '#0E7490';
  const jointColor = '#CCFBF1';
  const headColor = '#E2E8F0';

  return (
    <group name="khusyuk-faceless-mannequin">
      {/* Faceless stylized head sphere */}
      <mesh position={pose.head.position} rotation={pose.head.rotation} castShadow>
        <sphereGeometry args={[0.115, 24, 24]} />
        <meshStandardMaterial color={headColor} roughness={0.45} metalness={0.05} />
      </mesh>

      {/* Torso */}
      <CapsuleLimb transform={pose.torso} radius={0.14} length={0.34} color={bodyColor} />

      {/* Pelvis */}
      <mesh position={pose.pelvis.position} rotation={pose.pelvis.rotation} castShadow>
        <boxGeometry args={[0.26, 0.16, 0.18]} />
        <meshStandardMaterial color={jointColor} roughness={0.6} />
      </mesh>

      {/* Arms */}
      <CapsuleLimb transform={pose.leftUpperArm} radius={0.052} length={0.22} color={bodyColor} />
      <CapsuleLimb transform={pose.rightUpperArm} radius={0.052} length={0.22} color={bodyColor} />
      <CapsuleLimb transform={pose.leftForearm} radius={0.044} length={0.22} color={jointColor} />
      <CapsuleLimb transform={pose.rightForearm} radius={0.044} length={0.22} color={jointColor} />

      {/* Legs */}
      <CapsuleLimb transform={pose.leftThigh} radius={0.068} length={0.32} color={bodyColor} />
      <CapsuleLimb transform={pose.rightThigh} radius={0.068} length={0.32} color={bodyColor} />
      <CapsuleLimb transform={pose.leftCalf} radius={0.054} length={0.32} color={jointColor} />
      <CapsuleLimb transform={pose.rightCalf} radius={0.054} length={0.32} color={jointColor} />
    </group>
  );
}

function SujudGlowMarker({
  point,
  isSelected,
  onSelect,
}: {
  point: SujudPointSpec;
  isSelected: boolean;
  onSelect: (id: string) => void;
}) {
  const matRef = useRef<THREE.ShaderMaterial | null>(null);
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(isSelected ? '#DC2626' : '#0F766E') },
      uHighlighted: { value: isSelected ? 1.0 : 0.25 },
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  useFrame(({ clock }) => {
    if (!matRef.current) return;
    matRef.current.uniforms.uTime!.value = clock.getElapsedTime();
    matRef.current.uniforms.uColor!.value.set(isSelected ? '#DC2626' : '#0F766E');
    matRef.current.uniforms.uHighlighted!.value = isSelected ? 1.0 : 0.25;
  });

  return (
    <mesh
      position={point.position}
      rotation={[-Math.PI / 2, 0, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(point.id);
      }}
    >
      <planeGeometry args={[0.16, 0.16]} />
      <shaderMaterial
        ref={matRef}
        vertexShader={sujudGlowVert}
        fragmentShader={sujudGlowFrag}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

function PrayerMatPlane() {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[1.15, 1.75]} />
        <meshStandardMaterial color="#F1F5F9" roughness={0.9} />
      </mesh>
      {/* Subtle emerald mat border */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.002, 0]}>
        <ringGeometry args={[0.52, 0.56, 32]} />
        <meshBasicMaterial color="#0F766E" opacity={0.18} transparent />
      </mesh>
    </group>
  );
}

class WebGLErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  constructor(props: { fallback: ReactNode; children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function isWebGLAvailable(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

export function PostureViewport3D({
  animationKey,
  diagramRef,
  language,
  handPosture = 'qabd',
  genderNotes,
}: PostureViewport3DProps) {
  const poseKey = resolvePosturePoseKey(animationKey, diagramRef);
  const [gender, setGender] = useState<GenderPostureMode>('male');
  const [activeSujudPointId, setActiveSujudPointId] = useState<string>(
    SUJUD_SEVEN_POINTS[0]!.id
  );
  const pose = useMemo(
    () => getMannequinPose(poseKey, gender, handPosture),
    [poseKey, gender, handPosture]
  );
  const showSujudPoints = poseKey === 'sujud';
  const activePoint =
    SUJUD_SEVEN_POINTS.find((p) => p.id === activeSujudPointId) ?? SUJUD_SEVEN_POINTS[0]!;

  const webglSupported = useMemo(() => isWebGLAvailable(), []);

  const fallbackBox = (
    <div className="flex h-40 flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-3 text-center text-xs text-slate-600 sm:h-48 lg:h-64 lg:p-4">
      <Box className="mb-2 h-7 w-7 text-teal-700" />
      <p className="font-semibold text-slate-800">
        {language === 'bm'
          ? 'Paparan WebGL 3D tidak tersedia pada pelayar ini'
          : '3D WebGL viewport unavailable in this browser environment'}
      </p>
      <p className="mt-1">
        {language === 'bm'
          ? 'Gunakan mod Diagram 2D SVG di atas untuk panduan postur.'
          : 'Switch to the 2D SVG Diagram tab above for full posture callouts.'}
      </p>
    </div>
  );

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-2.5 shadow-sm sm:p-3.5 lg:p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 lg:mb-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">
            {language === 'bm'
              ? 'Enjin Postur 3D (Manekin Tanpa Wajah)'
              : '3D Posture Engine (Faceless Mannequin)'}
          </p>
          <p className="text-[0.6875rem] text-slate-500">
            {language === 'bm'
              ? 'Seret untuk putar 360° • Cubit atau skrol untuk zum'
              : 'Drag to orbit 360° • Pinch or scroll to zoom'}
          </p>
        </div>

        {/* Male / Female Gender Posture Toggle (PRD Phase 3) */}
        <div
          className="inline-flex items-center rounded-lg bg-slate-100 p-0.5 text-xs font-semibold"
          role="group"
          aria-label={language === 'bm' ? 'Postur jantina' : 'Gender posture toggle'}
        >
          <Users className="mx-1.5 h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
          <button
            type="button"
            onClick={() => setGender('male')}
            className={`min-h-[34px] rounded-md px-3 py-1 transition ${
              gender === 'male'
                ? 'bg-white text-teal-800 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {language === 'bm' ? 'Lelaki' : 'Male'}
          </button>
          <button
            type="button"
            onClick={() => setGender('female')}
            className={`min-h-[34px] rounded-md px-3 py-1 transition ${
              gender === 'female'
                ? 'bg-white text-teal-800 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {language === 'bm' ? 'Wanita' : 'Female'}
          </button>
        </div>
      </div>

      {webglSupported ? (
        <WebGLErrorBoundary fallback={fallbackBox}>
          <div className="h-40 w-full touch-none overflow-hidden rounded-xl border border-slate-100 bg-gradient-to-b from-slate-50 to-slate-100 sm:h-48 lg:h-64">
            <Canvas shadows camera={{ position: [1.85, 1.35, 1.85], fov: 40 }}>
              <ambientLight intensity={0.7} />
              <directionalLight position={[3, 5, 3]} intensity={1.0} castShadow />
              <PrayerMatPlane />
              <FacelessMannequinRig pose={pose} />
              {showSujudPoints &&
                SUJUD_SEVEN_POINTS.map((point) => (
                  <SujudGlowMarker
                    key={point.id}
                    point={point}
                    isSelected={point.id === activePoint.id}
                    onSelect={setActiveSujudPointId}
                  />
                ))}
              <ContactShadows position={[0, 0.005, 0]} opacity={0.35} scale={3} blur={2} />
              <OrbitControls enablePan={false} minDistance={1.1} maxDistance={4.0} />
            </Canvas>
          </div>
        </WebGLErrorBoundary>
      ) : (
        fallbackBox
      )}

      {/* Kinematic Gender Posture Note */}
      <div className="mt-2.5 rounded-xl border border-teal-100 bg-teal-50/50 p-2.5 text-xs text-slate-700 lg:mt-3 lg:p-3">
        <p className="font-semibold text-teal-900">
          {language === 'bm' ? pose.elbowSpreadNoteBM : pose.elbowSpreadNoteEN}
        </p>
        {genderNotes && (
          <p className="mt-1 text-slate-600">
            {gender === 'male'
              ? language === 'bm'
                ? genderNotes.maleBM
                : genderNotes.maleEN
              : language === 'bm'
                ? genderNotes.femaleBM
                : genderNotes.femaleEN}
          </p>
        )}
      </div>

      {/* 7 Sujud Anatomical Grounding Points Inspector */}
      {showSujudPoints && (
        <div className="mt-3 rounded-xl border border-red-100 bg-red-50/50 p-3">
          <p className="text-xs font-bold text-red-900">
            {language === 'bm'
              ? '7 Titik Sentuhan Sujud (GLSL Interactive Markers)'
              : '7 Sujud Anatomical Grounding Points (GLSL Markers)'}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {SUJUD_SEVEN_POINTS.map((pt) => (
              <button
                key={pt.id}
                type="button"
                onClick={() => setActiveSujudPointId(pt.id)}
                className={`min-h-[34px] min-w-[38px] rounded-full px-3 py-1 text-xs font-bold transition active:scale-[0.97] ${
                  pt.id === activePoint.id
                    ? 'bg-red-600 text-white'
                    : 'bg-white text-slate-700 ring-1 ring-red-200 hover:bg-red-100'
                }`}
              >
                #{pt.number}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs font-bold text-slate-900">
            {language === 'bm' ? activePoint.labelBM : activePoint.labelEN}
          </p>
          <p className="mt-0.5 text-xs text-slate-700">
            {language === 'bm' ? activePoint.detailBM : activePoint.detailEN}
          </p>
        </div>
      )}
    </div>
  );
}

export default PostureViewport3D;
