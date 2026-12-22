uniform float uTime;
uniform vec3 uColor;
uniform float uHighlighted;

varying vec2 vUv;

void main() {
  vec2 centered = vUv - vec2(0.5);
  float dist = length(centered) * 2.0;

  // Soft concentric pulse ring for the 7 Sujud anatomical grounding points
  float pulse = 0.5 + 0.5 * sin(uTime * 3.0);
  float core = smoothstep(0.62, 0.18, dist);
  float ringRadius = mix(0.68, 0.86, pulse);
  float ring = smoothstep(0.12, 0.0, abs(dist - ringRadius));

  float alpha = clamp(core * 0.85 + ring * (0.45 + 0.35 * uHighlighted), 0.0, 1.0);
  if (dist > 1.0) {
    discard;
  }

  vec3 finalColor = mix(uColor, vec3(1.0, 0.92, 0.72), core * 0.35 * uHighlighted);
  gl_FragColor = vec4(finalColor, alpha);
}
