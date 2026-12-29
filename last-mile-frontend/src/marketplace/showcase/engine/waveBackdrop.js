// Onde GLSL isolee : plan de fond anime par un shader dedie (deplacement des sommets + degrade).
// Desactivable (setEnabled) et figee quand l'utilisateur prefere un mouvement reduit.
import { Color, Mesh, PlaneGeometry, ShaderMaterial } from 'three'

const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uAmplitude;
  varying float vWave;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec3 p = position;
    float wave = sin(p.x * 1.6 + uTime * 0.9) * 0.5
      + sin(p.y * 2.3 - uTime * 0.7) * 0.3
      + sin((p.x + p.y) * 3.1 + uTime * 1.3) * 0.2;
    p.z += wave * uAmplitude;
    vWave = wave;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`

const fragmentShader = /* glsl */ `
  uniform vec3 uAccent;
  uniform vec3 uBase;
  uniform float uOpacity;
  varying float vWave;
  varying vec2 vUv;

  void main() {
    // Crete des vagues teintee par l'accent, bords fondus pour ne jamais marquer de limite nette
    float crest = smoothstep(0.15, 0.95, vWave * 0.5 + 0.5);
    vec3 color = mix(uBase, uAccent, crest * 0.55);
    float edge = smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x)
      * smoothstep(0.0, 0.3, vUv.y) * smoothstep(1.0, 0.7, vUv.y);
    gl_FragColor = vec4(color, uOpacity * edge * (0.35 + crest * 0.65));
  }
`

export function createWaveBackdrop({ segments = 96 } = {}) {
  const geometry = new PlaneGeometry(11, 6.5, segments, Math.round(segments / 2))
  const material = new ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uTime: { value: 0 },
      uAmplitude: { value: 0.22 },
      uAccent: { value: new Color('#f59e0b') },
      uBase: { value: new Color('#111827') },
      uOpacity: { value: 0.55 },
    },
    transparent: true,
    depthWrite: false,
  })
  const mesh = new Mesh(geometry, material)
  mesh.name = 'wave_backdrop'
  mesh.position.set(0, -0.2, -2.6)
  mesh.renderOrder = -1

  return {
    mesh,
    update(dt, animate) {
      if (animate) material.uniforms.uTime.value += dt
    },
    setColors({ accent, base, opacity }) {
      material.uniforms.uAccent.value.set(accent)
      material.uniforms.uBase.value.set(base)
      material.uniforms.uOpacity.value = opacity
    },
    setEnabled(enabled) {
      mesh.visible = enabled
    },
  }
}
