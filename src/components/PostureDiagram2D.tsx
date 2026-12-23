import { useState } from 'react';
import type { AppLanguage } from '../db/khusyukDb.js';
import type { StandingHandPosture } from '../engine/mazhabResolver.js';

export type PostureViewMode = 'side' | 'front';

interface PostureHotspot {
  id: string;
  number: number;
  cx: number;
  cy: number;
  titleBM: string;
  titleEN: string;
  detailBM: string;
  detailEN: string;
}

interface PostureSpec {
  key: string;
  labelBM: string;
  labelEN: string;
  sideHotspots: PostureHotspot[];
  frontHotspots: PostureHotspot[];
}

function normalizeDiagramKey(diagramRef: string): string {
  const lower = diagramRef.toLowerCase();
  if (lower.includes('tasyahhud') || lower.includes('tahiyat')) return 'tasyahhud';
  if (lower.includes('julus') || lower.includes('duduk')) return 'julus';
  if (lower.includes('ruku')) return 'ruku';
  if (lower.includes('sujud')) return 'sujud';
  if (lower.includes('itidal') || lower.includes('iktidal')) return 'itidal';
  return 'qiyam';
}

const POSTURE_SPECS: Record<string, PostureSpec> = {
  qiyam: {
    key: 'qiyam',
    labelBM: 'Postur Berdiri (Qiyam)',
    labelEN: 'Standing Posture (Qiyam)',
    sideHotspots: [
      {
        id: 'qiyam_gaze',
        number: 1,
        cx: 138,
        cy: 42,
        titleBM: 'Pandangan ke Tempat Sujud',
        titleEN: 'Gaze Toward Place of Sujud',
        detailBM: 'Kepala tunduk sedikit menghala ke tempat sujud bagi membantu fokus dan khusyuk.',
        detailEN: 'Keep the gaze directed toward the place of prostration to support focus.',
      },
      {
        id: 'qiyam_spine',
        number: 2,
        cx: 118,
        cy: 95,
        titleBM: 'Tulang Belakang Tegak',
        titleEN: 'Upright Spinal Alignment',
        detailBM: 'Berdiri betul dan tegak menghadap kiblat bagi yang berkemampuan.',
        detailEN: 'Stand upright facing the Qibla with balanced posture.',
      },
      {
        id: 'qiyam_feet',
        number: 3,
        cx: 122,
        cy: 190,
        titleBM: 'Kedudukan Kaki Menghala Kiblat',
        titleEN: 'Feet Aligned Toward Qibla',
        detailBM: 'Kedua-dua kaki direnggangkan secara semula jadi dengan jari kaki menghala kiblat.',
        detailEN: 'Position both feet naturally apart with toes pointing toward the Qibla.',
      },
    ],
    frontHotspots: [
      {
        id: 'qiyam_hands',
        number: 1,
        cx: 120,
        cy: 92,
        titleBM: 'Kedudukan Tangan (Qabd)',
        titleEN: 'Hand Placement (Qabd)',
        detailBM: 'Tapak tangan kanan diletakkan di atas belakang tangan/pergelangan kiri.',
        detailEN: 'Place the right hand over the left hand/wrist cleanly without tension.',
      },
      {
        id: 'qiyam_stance',
        number: 2,
        cx: 120,
        cy: 186,
        titleBM: 'Keseimbangan Dua Kaki',
        titleEN: 'Balanced Two-Foot Stance',
        detailBM: 'Berat badan diagih seimbang pada kedua-dua tapak kaki.',
        detailEN: 'Distribute weight evenly across both feet.',
      },
    ],
  },
  ruku: {
    key: 'ruku',
    labelBM: 'Postur Ruku\' (Tulang Belakang Rata)',
    labelEN: 'Ruku\' Posture (Horizontal Spine)',
    sideHotspots: [
      {
        id: 'ruku_spine',
        number: 1,
        cx: 122,
        cy: 90,
        titleBM: 'Tulang Belakang Rata 90°',
        titleEN: 'Flat Horizontal Spinal Alignment (90°)',
        detailBM: 'Belakang dan leher diluruskan selari secara mendatar dengan tenang (Tuma\'ninah).',
        detailEN: 'Keep the back and neck flat and horizontal with stillness (Tuma\'ninah).',
      },
      {
        id: 'ruku_palms',
        number: 2,
        cx: 152,
        cy: 132,
        titleBM: 'Tapak Tangan Mencapai Lutut',
        titleEN: 'Palms Gripping Both Knees',
        detailBM: 'Kedua-dua tapak tangan diletakkan pada lutut dengan jari direnggangkan sedikit.',
        detailEN: 'Rest both palms firmly on the knees with fingers slightly spread.',
      },
      {
        id: 'ruku_head',
        number: 3,
        cx: 170,
        cy: 90,
        titleBM: 'Kepala Selari dengan Belakang',
        titleEN: 'Head Level with Spine',
        detailBM: 'Elakkan mendongak atau menundukkan kepala terlalu rendah dari paras belakang.',
        detailEN: 'Avoid lifting the head above or dropping it far below the spinal plane.',
      },
    ],
    frontHotspots: [
      {
        id: 'ruku_front_knees',
        number: 1,
        cx: 120,
        cy: 132,
        titleBM: 'Sokongan Lutut Simetri',
        titleEN: 'Symmetrical Knee Support',
        detailBM: 'Kedua-dua tangan menyokong lutut dengan bahu rata dan seimbang.',
        detailEN: 'Both hands grip the knees symmetrically with level shoulders.',
      },
    ],
  },
  itidal: {
    key: 'itidal',
    labelBM: 'Postur I\'tidal (Bangkit Tegak)',
    labelEN: 'I\'tidal Posture (Upright Return)',
    sideHotspots: [
      {
        id: 'itidal_upright',
        number: 1,
        cx: 120,
        cy: 88,
        titleBM: 'Kembali Tegak Sempurna & Tuma\'ninah',
        titleEN: 'Full Upright Return & Tuma\'ninah',
        detailBM: 'Pastikan tulang belakang kembali lurus sepenuhnya dan berhenti seketika sebelum turun sujud.',
        detailEN: 'Return completely upright and pause briefly in stillness before moving to sujud.',
      },
    ],
    frontHotspots: [
      {
        id: 'itidal_arms',
        number: 1,
        cx: 120,
        cy: 108,
        titleBM: 'Kedudukan Stabil',
        titleEN: 'Settled Upright Stance',
        detailBM: 'Berdiri tenang sehingga setiap sendi kembali pada kedudukannya.',
        detailEN: 'Stand steadily until every joint settles in place.',
      },
    ],
  },
  sujud: {
    key: 'sujud',
    labelBM: 'Postur Sujud (7 Titik Anggota)',
    labelEN: 'Sujud Posture (7 Grounding Points)',
    sideHotspots: [
      {
        id: 'sujud_forehead',
        number: 1,
        cx: 186,
        cy: 176,
        titleBM: 'Titik 1: Dahi (Sentuhan Terbuka)',
        titleEN: 'Point 1: Forehead (Bare Skin Contact)',
        detailBM: 'Sebahagian dahi wajib menyentuh tempat sujud secara terbuka dengan tekanan sederhana.',
        detailEN: 'The bare forehead must make firm contact with the prayer surface.',
      },
      {
        id: 'sujud_palms',
        number: 2,
        cx: 162,
        cy: 180,
        titleBM: 'Titik 2 & 3: Kedua-dua Tapak Tangan',
        titleEN: 'Points 2 & 3: Both Palms',
        detailBM: 'Kedua-dua tapak tangan diratakan ke lantai dengan jari menghala kiblat.',
        detailEN: 'Both palms rest flat on the ground with fingers pointing toward Qibla.',
      },
      {
        id: 'sujud_knees',
        number: 3,
        cx: 114,
        cy: 180,
        titleBM: 'Titik 4 & 5: Kedua-dua Lutut',
        titleEN: 'Points 4 & 5: Both Knees',
        detailBM: 'Kedua-dua lutut diletakkan stabil di atas tempat sujud dengan Tuma\'ninah.',
        detailEN: 'Both knees remain grounded steadily with Tuma\'ninah.',
      },
      {
        id: 'sujud_toes',
        number: 4,
        cx: 60,
        cy: 180,
        titleBM: 'Titik 6 & 7: Perut Jari Kedua-dua Kaki',
        titleEN: 'Points 6 & 7: Underside of Both Feet\'s Toes',
        detailBM: 'Perut jari kedua-dua kaki dilipat dan ditekan menghadap ke arah kiblat.',
        detailEN: 'The underside of the toes of both feet are flexed toward the Qibla.',
      },
    ],
    frontHotspots: [
      {
        id: 'sujud_front_head',
        number: 1,
        cx: 120,
        cy: 152,
        titleBM: 'Dahi di Tengah Antara Dua Tapak Tangan',
        titleEN: 'Forehead Centered Between Both Palms',
        detailBM: 'Titik 1 (dahi) berada di antara Titik 2 & 3 (dua tapak tangan).',
        detailEN: 'Point 1 (forehead) rests centered between Points 2 & 3 (both palms).',
      },
      {
        id: 'sujud_front_palms',
        number: 2,
        cx: 76,
        cy: 166,
        titleBM: 'Tapak Tangan Kiri & Kanan (Titik 2 & 3)',
        titleEN: 'Left & Right Palms (Points 2 & 3)',
        detailBM: 'Siku diangkat dari lantai (tidak dihamparkan seperti lengan mendatar).',
        detailEN: 'Keep forearms lifted off the ground while palms stay grounded.',
      },
      {
        id: 'sujud_front_knees',
        number: 3,
        cx: 164,
        cy: 176,
        titleBM: 'Lutut & Jari Kaki (Titik 4–7)',
        titleEN: 'Knees & Flexed Toes (Points 4–7)',
        detailBM: 'Lengkapkan kesemua 7 anggota sujud menyentuh lantai dengan tenang.',
        detailEN: 'Ensure all 7 grounding points remain in steady contact with the floor.',
      },
    ],
  },
  julus: {
    key: 'julus',
    labelBM: 'Duduk Antara Dua Sujud',
    labelEN: 'Sitting Between Two Sujuds',
    sideHotspots: [
      {
        id: 'julus_back',
        number: 1,
        cx: 120,
        cy: 96,
        titleBM: 'Duduk Tegak & Tuma\'ninah',
        titleEN: 'Upright Sitting & Tuma\'ninah',
        detailBM: 'Tegakkan badan dengan tenang sebelum sujud kedua.',
        detailEN: 'Sit upright with brief stillness before the second prostration.',
      },
      {
        id: 'julus_hands',
        number: 2,
        cx: 150,
        cy: 144,
        titleBM: 'Tangan di Atas Peha',
        titleEN: 'Hands Resting on Thighs',
        detailBM: 'Letakkan kedua-dua tapak tangan berhampiran lutut dengan jari menghala kiblat.',
        detailEN: 'Rest both palms near the knees with fingers facing forward.',
      },
    ],
    frontHotspots: [
      {
        id: 'julus_front_knees',
        number: 1,
        cx: 120,
        cy: 152,
        titleBM: 'Keseimbangan Peha & Lutut',
        titleEN: 'Balanced Knees & Hands',
        detailBM: 'Duduk tenang dengan kedua-dua tangan di atas peha.',
        detailEN: 'Maintain a calm upright seated posture with hands on thighs.',
      },
    ],
  },
  tasyahhud: {
    key: 'tasyahhud',
    labelBM: 'Duduk Tasyahhud & Susunan Jari',
    labelEN: 'Tasyahhud Sitting & Finger Arrangement',
    sideHotspots: [
      {
        id: 'tasyahhud_posture',
        number: 1,
        cx: 118,
        cy: 96,
        titleBM: 'Duduk Tenang Menghadap Kiblat',
        titleEN: 'Steady Seated Posture Facing Qibla',
        detailBM: 'Duduk tegak dan fokus sepanjang bacaan Tasyahhud dan Selawat.',
        detailEN: 'Sit upright with steady focus throughout Tasyahhud and Selawat.',
      },
      {
        id: 'tasyahhud_finger',
        number: 2,
        cx: 162,
        cy: 142,
        titleBM: 'Isyarat Jari Telunjuk Tangan Kanan',
        titleEN: 'Right Index Finger Arrangement',
        detailBM: 'Genggam jari manis, kelingking, dan jari tengah kanan serta isyaratkan jari telunjuk pada kalimah tauhid.',
        detailEN: 'Fold the remaining right-hand fingers and raise the index finger in the designated Tasyahhud arrangement.',
      },
    ],
    frontHotspots: [
      {
        id: 'tasyahhud_front_hand',
        number: 1,
        cx: 88,
        cy: 148,
        titleBM: 'Susunan Jari Tangan Kanan',
        titleEN: 'Right Hand Finger Arrangement',
        detailBM: 'Tapak tangan kiri kekal terhampar di atas peha kiri; jari telunjuk kanan digunakan untuk isyarat Tasyahhud.',
        detailEN: 'Left palm stays flat on left thigh while right index finger performs the Tasyahhud point.',
      },
    ],
  },
};

function renderPostureFigure(
  key: string,
  view: PostureViewMode,
  handPosture: StandingHandPosture
) {
  const stroke = '#0F766E';
  const fillSoft = '#CCFBF1';
  const floor = '#CBD5E1';

  if (view === 'front') {
    if (key === 'sujud') {
      return (
        <g>
          <line x1="24" y1="186" x2="216" y2="186" stroke={floor} strokeWidth="2" />
          {/* Raised shoulders & back silhouette */}
          <path d="M84 150 Q120 100 156 150 Z" fill={fillSoft} stroke={stroke} strokeWidth="2.5" />
          {/* Head touching floor */}
          <circle cx="120" cy="156" r="14" fill="#FFFFFF" stroke={stroke} strokeWidth="2.5" />
          {/* Left & right palms */}
          <ellipse cx="76" cy="176" rx="14" ry="5" fill={fillSoft} stroke={stroke} strokeWidth="2" />
          <ellipse cx="164" cy="176" rx="14" ry="5" fill={fillSoft} stroke={stroke} strokeWidth="2" />
          {/* Forearms lifted */}
          <path d="M86 142 L76 172 M154 142 L164 172" stroke={stroke} strokeWidth="3" strokeLinecap="round" />
        </g>
      );
    }

    if (key === 'ruku') {
      return (
        <g>
          <line x1="24" y1="196" x2="216" y2="196" stroke={floor} strokeWidth="2" />
          <rect x="86" y="82" width="68" height="32" rx="14" fill={fillSoft} stroke={stroke} strokeWidth="2.5" />
          <circle cx="120" cy="96" r="14" fill="#FFFFFF" stroke={stroke} strokeWidth="2.5" />
          <path d="M98 114 L98 194 M142 114 L142 194" stroke={stroke} strokeWidth="5" strokeLinecap="round" />
          <path d="M90 106 L98 136 M150 106 L142 136" stroke={stroke} strokeWidth="3" strokeLinecap="round" />
        </g>
      );
    }

    if (key === 'julus' || key === 'tasyahhud') {
      return (
        <g>
          <line x1="24" y1="186" x2="216" y2="186" stroke={floor} strokeWidth="2" />
          <circle cx="120" cy="58" r="15" fill="#FFFFFF" stroke={stroke} strokeWidth="2.5" />
          <path d="M94 84 C94 76 146 76 146 84 L150 144 L90 144 Z" fill={fillSoft} stroke={stroke} strokeWidth="2.5" />
          {/* Knees & seated base */}
          <path d="M74 178 Q120 156 166 178" fill="none" stroke={stroke} strokeWidth="6" strokeLinecap="round" />
          {/* Hands resting on thighs */}
          <circle cx="88" cy="148" r="7" fill="#FFFFFF" stroke={stroke} strokeWidth="2" />
          <circle cx="152" cy="148" r="7" fill="#FFFFFF" stroke={stroke} strokeWidth="2" />
          {key === 'tasyahhud' && (
            <line x1="88" y1="148" x2="88" y2="134" stroke="#DC2626" strokeWidth="2.5" strokeLinecap="round" />
          )}
        </g>
      );
    }

    // Default Front: Qiyam / I'tidal
    return (
      <g>
        <line x1="24" y1="196" x2="216" y2="196" stroke={floor} strokeWidth="2" />
        <circle cx="120" cy="40" r="15" fill="#FFFFFF" stroke={stroke} strokeWidth="2.5" />
        <path d="M94 64 C94 58 146 58 146 64 L142 126 L98 126 Z" fill={fillSoft} stroke={stroke} strokeWidth="2.5" />
        {key === 'qiyam' && handPosture === 'qabd' ? (
          <path d="M94 70 L84 96 L120 94 L156 96 L146 70" fill="none" stroke={stroke} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        ) : (
          <path d="M94 70 L86 122 M146 70 L154 122" stroke={stroke} strokeWidth="3.5" strokeLinecap="round" />
        )}
        <path d="M108 126 L106 192 M132 126 L134 192" stroke={stroke} strokeWidth="5" strokeLinecap="round" />
      </g>
    );
  }

  // Sagittal (Side) views
  if (key === 'ruku') {
    return (
      <g>
        <line x1="24" y1="196" x2="216" y2="196" stroke={floor} strokeWidth="2" />
        {/* Flat horizontal alignment guide */}
        <line x1="76" y1="74" x2="184" y2="74" stroke="#D97706" strokeWidth="1.5" strokeDasharray="4 4" />
        {/* Head */}
        <circle cx="174" cy="90" r="13" fill="#FFFFFF" stroke={stroke} strokeWidth="2.5" />
        {/* Flat torso */}
        <path d="M92 86 L158 86 L158 102 L92 106 Z" fill={fillSoft} stroke={stroke} strokeWidth="2.5" />
        {/* Legs */}
        <path d="M98 104 L106 142 L104 192" fill="none" stroke={stroke} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        {/* Arm to knee */}
        <path d="M150 96 L150 132 L114 138" fill="none" stroke={stroke} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    );
  }

  if (key === 'sujud') {
    return (
      <g>
        <line x1="24" y1="186" x2="216" y2="186" stroke={floor} strokeWidth="2" />
        {/* 7-point grounding highlight line */}
        <line x1="56" y1="186" x2="194" y2="186" stroke="#DC2626" strokeWidth="3" strokeDasharray="6 4" />
        {/* Feet & flexed toes */}
        <path d="M60 182 L68 158 L112 180" fill="none" stroke={stroke} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        {/* Thighs rising to hips */}
        <path d="M112 180 L102 126" stroke={stroke} strokeWidth="5.5" strokeLinecap="round" />
        {/* Torso sloping down to head */}
        <path d="M102 126 L168 158 L160 172 L96 140 Z" fill={fillSoft} stroke={stroke} strokeWidth="2.5" />
        {/* Forehead touching floor */}
        <circle cx="182" cy="172" r="12" fill="#FFFFFF" stroke={stroke} strokeWidth="2.5" />
        {/* Arm with lifted elbow and flat palm */}
        <path d="M152 154 L148 168 L166 182" fill="none" stroke={stroke} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    );
  }

  if (key === 'julus' || key === 'tasyahhud') {
    return (
      <g>
        <line x1="24" y1="186" x2="216" y2="186" stroke={floor} strokeWidth="2" />
        <circle cx="120" cy="54" r="14" fill="#FFFFFF" stroke={stroke} strokeWidth="2.5" />
        {/* Upright seated torso */}
        <path d="M106 74 L132 74 L128 144 L104 144 Z" fill={fillSoft} stroke={stroke} strokeWidth="2.5" />
        {/* Seated legs folded */}
        <path d="M112 146 L158 168 L94 180 L76 180" fill="none" stroke={stroke} strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
        {/* Arm to thigh */}
        <path d="M122 86 L132 126 L158 142" fill="none" stroke={stroke} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        {key === 'tasyahhud' && (
          <line x1="158" y1="142" x2="174" y2="136" stroke="#DC2626" strokeWidth="2.5" strokeLinecap="round" />
        )}
      </g>
    );
  }

  // Default Side: Qiyam / I'tidal
  return (
    <g>
      <line x1="24" y1="196" x2="216" y2="196" stroke={floor} strokeWidth="2" />
      <circle cx="122" cy="38" r="14" fill="#FFFFFF" stroke={stroke} strokeWidth="2.5" />
      <path d="M108 58 L134 58 L130 124 L110 124 Z" fill={fillSoft} stroke={stroke} strokeWidth="2.5" />
      {key === 'qiyam' && handPosture === 'qabd' ? (
        <path d="M122 70 L114 96 L136 94" fill="none" stroke={stroke} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <path d="M120 70 L118 120" stroke={stroke} strokeWidth="3.5" strokeLinecap="round" />
      )}
      <path d="M118 124 L118 192 L134 192" fill="none" stroke={stroke} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
}

export interface PostureDiagram2DProps {
  diagramRef: string;
  language: AppLanguage;
  handPosture?: StandingHandPosture;
}

export function PostureDiagram2D({
  diagramRef,
  language,
  handPosture = 'qabd',
}: PostureDiagram2DProps) {
  const normalizedKey = normalizeDiagramKey(diagramRef);
  const spec = POSTURE_SPECS[normalizedKey] ?? POSTURE_SPECS.qiyam!;
  const [view, setView] = useState<PostureViewMode>('side');
  const hotspots = view === 'side' ? spec.sideHotspots : spec.frontHotspots;
  const [activeId, setActiveId] = useState<string>(hotspots[0]?.id ?? '');

  const currentHotspot = hotspots.find((h) => h.id === activeId) ?? hotspots[0];

  const handleViewChange = (nextView: PostureViewMode) => {
    setView(nextView);
    const nextList = nextView === 'side' ? spec.sideHotspots : spec.frontHotspots;
    setActiveId(nextList[0]?.id ?? '');
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-2.5 shadow-sm sm:p-3 lg:p-4">
      <div className="mb-2 flex items-center justify-between gap-2 lg:mb-3">
        <div className="min-w-0">
          <p className="text-[0.6875rem] font-semibold uppercase tracking-wide text-teal-700 lg:text-xs">
            {language === 'bm' ? 'Diagram Postur 2D' : '2D Posture Diagram'}
          </p>
          <h3 className="truncate text-xs font-bold text-slate-900 sm:text-sm">
            {language === 'bm' ? spec.labelBM : spec.labelEN}
          </h3>
        </div>
        <div
          className="inline-flex shrink-0 rounded-lg bg-slate-100 p-0.5 text-xs font-medium"
          role="group"
          aria-label={language === 'bm' ? 'Pandangan postur' : 'Posture view angle'}
        >
          <button
            type="button"
            onClick={() => handleViewChange('side')}
            className={`min-h-[30px] rounded-md px-2.5 py-0.5 transition lg:min-h-[34px] lg:px-3 lg:py-1 ${
              view === 'side' ? 'bg-white text-teal-800 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {language === 'bm' ? 'Sisi' : 'Side'}
          </button>
          <button
            type="button"
            onClick={() => handleViewChange('front')}
            className={`min-h-[30px] rounded-md px-2.5 py-0.5 transition lg:min-h-[34px] lg:px-3 lg:py-1 ${
              view === 'front' ? 'bg-white text-teal-800 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {language === 'bm' ? 'Depan' : 'Front'}
          </button>
        </div>
      </div>

      {/* Compact side-by-side posture strip on phone; full stacked layout on desktop */}
      <div className="flex items-center gap-2.5 sm:gap-3 lg:block">
        <div className="relative flex shrink-0 items-center justify-center rounded-xl border border-slate-100 bg-slate-50/70 p-1.5 lg:p-2">
          <svg
            viewBox="0 0 240 212"
            className="h-28 w-32 sm:h-32 sm:w-36 lg:h-56 lg:w-full lg:max-w-[260px]"
            role="img"
            aria-label={language === 'bm' ? spec.labelBM : spec.labelEN}
          >
            {renderPostureFigure(spec.key, view, handPosture)}
            {hotspots.map((spot) => {
              const isSelected = currentHotspot?.id === spot.id;
              return (
                <g
                  key={spot.id}
                  role="button"
                  tabIndex={0}
                  aria-label={language === 'bm' ? spot.titleBM : spot.titleEN}
                  onClick={() => setActiveId(spot.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setActiveId(spot.id);
                    }
                  }}
                  className="cursor-pointer focus:outline-none"
                >
                  {/* Invisible enlarged hit area for phone touch ergonomics */}
                  <circle cx={spot.cx} cy={spot.cy} r={18} fill="transparent" />
                  <circle
                    cx={spot.cx}
                    cy={spot.cy}
                    r={isSelected ? 11 : 9}
                    fill={isSelected ? '#DC2626' : '#0F766E'}
                    stroke="#FFFFFF"
                    strokeWidth="2"
                  />
                  <text
                    x={spot.cx}
                    y={spot.cy + 3.5}
                    textAnchor="middle"
                    fill="#FFFFFF"
                    fontSize="10"
                    fontWeight="700"
                  >
                    {spot.number}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {currentHotspot && (
          <div className="min-w-0 flex-1 rounded-xl border border-teal-100 bg-teal-50/60 p-2.5 lg:mt-3 lg:p-3">
            <div className="mb-1.5 flex flex-wrap items-center gap-1 lg:mb-2 lg:gap-1.5">
              {hotspots.map((spot) => {
                const isSelected = spot.id === currentHotspot.id;
                return (
                  <button
                    key={spot.id}
                    type="button"
                    onClick={() => setActiveId(spot.id)}
                    className={`min-h-[28px] min-w-[30px] rounded-full px-2 py-0.5 text-[0.6875rem] font-semibold transition active:scale-[0.97] lg:min-h-[34px] lg:min-w-[36px] lg:px-3 lg:py-1 lg:text-xs ${
                      isSelected
                        ? 'bg-red-600 text-white'
                        : 'bg-white text-teal-800 ring-1 ring-teal-200 hover:bg-teal-100'
                    }`}
                  >
                    #{spot.number}
                  </button>
                );
              })}
            </div>
            <p className="text-xs font-semibold text-slate-900 lg:text-sm">
              {language === 'bm' ? currentHotspot.titleBM : currentHotspot.titleEN}
            </p>
            <p className="mt-0.5 text-[0.6875rem] leading-snug text-slate-700 lg:text-xs lg:leading-relaxed">
              {language === 'bm' ? currentHotspot.detailBM : currentHotspot.detailEN}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
