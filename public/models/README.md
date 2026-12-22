# Phase 3 Rigged Faceless 3D Mannequin Assets (`public/models/`)

Place an optional rigged, faceless `.glb` mannequin at:

```
public/models/khushuk-mannequin.glb
```

Expected animation clip keys (matching `PrayerStep.model3DAnimationKey`):
- `qiyam`
- `ruku`
- `itidal`
- `sujud`
- `julus`
- `tasyahhud`

When no external `.glb` file is present, the lazy-loaded React Three Fiber viewport (`src/components/PostureViewport3D.tsx`) automatically renders the built-in articulated faceless kinematic mannequin powered by `src/engine/postureKinematics.ts`, including Male/Female posture toggles and the 7 Sujud anatomical grounding point markers.
