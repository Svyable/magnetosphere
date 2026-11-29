/**
 * Renderer for the real sky (all science lives in src/lib/space/sky.ts).
 * Everything sits in a group tilted by the scene's solar declination, and each object is placed
 * at its RA offset from the Sun, so the Sun on +X lies among its true background stars.
 */
import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { sunGeometry } from "@/lib/space/model";
import {
  bvToKelvin, EARTH_RADIUS_KM, kelvinToRgb, MILKY_WAY_PATH, parseStarCatalog, relLon, skyBodies, STAR_CATALOG_PATH,
  starSprite, type StarCatalog,
} from "@/lib/space/sky";

const D2R = Math.PI / 180;
const SKY_R = 900;
const MOON_RADIUS_KM = 1737.4;
// Same convention as Scene.geoDir: lat/lon on a sphere, +X at lon 0, +Y north.
const dir = (lat: number, lon: number, r: number) => {
  const la = lat * D2R, lo = lon * D2R;
  return new THREE.Vector3(r * Math.cos(la) * Math.cos(lo), r * Math.sin(la), -r * Math.cos(la) * Math.sin(lo));
};
const base = () => (typeof import.meta !== "undefined" ? import.meta.env.BASE_URL : "/");

const STAR_VERT = /* glsl */ `
  attribute float aSize; attribute vec3 aColor; attribute float aAlpha;
  varying vec3 vColor; varying float vAlpha;
  uniform float uScale;
  void main() {
    vColor = aColor; vAlpha = aAlpha;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * uScale;
  }`;
// Round, soft stars: a bright Gaussian core plus a faint halo; nothing outside the disc.
const STAR_FRAG = /* glsl */ `
  varying vec3 vColor; varying float vAlpha;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float d2 = dot(p, p);
    if (d2 > 1.0) discard;
    float core = exp(-d2 * 9.0);
    float halo = exp(-d2 * 2.2) * 0.22;
    // Additive blending (src*alpha + dst): scale once, by brightness, with alpha fixed at 1.
    gl_FragColor = vec4(vColor * (core + halo) * vAlpha, 1.0);
  }`;
const MW_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
// Look up the HYG star-count glow by real RA/Dec (equirectangular texture, RA 0..360 left→right).
const MW_FRAG = /* glsl */ `
  uniform sampler2D uMap; uniform float uRaSun; uniform float uStrength;
  varying vec3 vDir;
  void main() {
    float dec = asin(clamp(vDir.y, -1.0, 1.0));
    float lon = atan(-vDir.z, vDir.x);
    float ra = lon + uRaSun;
    vec2 uv = vec2(fract(ra / 6.28318530718), dec / 3.14159265359 + 0.5);
    float g = texture2D(uMap, uv).r;
    vec3 tint = mix(vec3(0.55, 0.62, 0.85), vec3(0.95, 0.88, 0.78), g);
    gl_FragColor = vec4(tint * g * uStrength, 1.0);
  }`;

function glowTexture() {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,250,235,1)"); g.addColorStop(0.08, "rgba(255,240,200,0.95)");
  g.addColorStop(0.25, "rgba(255,200,120,0.35)"); g.addColorStop(1, "rgba(255,160,60,0)");
  ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export default function RealSky({ time, lowPower, labels, Label }: {
  time: number; lowPower: boolean; labels: boolean;
  Label: (p: { position: THREE.Vector3; children: React.ReactNode; tone?: "cyan" | "orange" | "blue" | "muted" }) => React.ReactElement;
}) {
  const [cat, setCat] = useState<StarCatalog | null>(null);
  const [mw, setMw] = useState<THREE.Texture | null>(null);
  useEffect(() => {
    let live = true;
    fetch(base() + STAR_CATALOG_PATH).then(r => (r.ok ? r.json() : Promise.reject(new Error("HTTP " + r.status))))
      .then(j => { if (live) setCat(parseStarCatalog(j)); })
      .catch(() => { /* no catalogue → no stars; never substitute random ones */ });
    const loader = new THREE.TextureLoader();
    loader.load(base() + MILKY_WAY_PATH, t => { if (!live) return; t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; setMw(t); });
    return () => { live = false; };
  }, []);

  const minute = Math.floor(time / 60_000);
  const bodies = useMemo(() => skyBodies(minute * 60_000), [minute]);
  const decl = sunGeometry(minute * 60_000).declDeg;
  const raSun = bodies.sun.ra;
  // Re-place the stars only when the Sun has moved in RA by more than ~0.02° (~30 min).
  const raKey = Math.round(raSun * 50);

  const starGeom = useMemo(() => {
    if (!cat) return null;
    const limit = lowPower ? 5.5 : 7.0;
    let n = 0; for (let i = 0; i < cat.count; i++) if (cat.mag[i]! <= limit) n++;
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), size = new Float32Array(n), alpha = new Float32Array(n);
    let k = 0;
    for (let i = 0; i < cat.count; i++) {
      const m = cat.mag[i]!; if (m > limit) continue;
      dir(cat.dec[i]!, relLon(cat.ra[i]!, raKey / 50), SKY_R).toArray(pos, k * 3);
      const [r, g, b] = kelvinToRgb(bvToKelvin(cat.ci[i]!));
      col[k * 3] = r; col[k * 3 + 1] = g; col[k * 3 + 2] = b;
      const s = starSprite(m); size[k] = s.size; alpha[k] = s.alpha; k++;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
    g.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
    g.setAttribute("aAlpha", new THREE.BufferAttribute(alpha, 1));
    return g;
  }, [cat, lowPower, raKey]);
  useEffect(() => () => starGeom?.dispose(), [starGeom]);

  const dpr = typeof window !== "undefined" ? Math.min(2, window.devicePixelRatio || 1) : 1;
  const starMat = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: STAR_VERT, fragmentShader: STAR_FRAG, uniforms: { uScale: { value: dpr } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }), [dpr]);
  const mwMat = useMemo(() => mw && new THREE.ShaderMaterial({
    vertexShader: MW_VERT, fragmentShader: MW_FRAG, side: THREE.BackSide, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, uniforms: { uMap: { value: mw }, uRaSun: { value: 0 }, uStrength: { value: lowPower ? 0.4 : 0.58 } },
  }), [mw, lowPower]);
  if (mwMat) mwMat.uniforms["uRaSun"]!.value = raSun * D2R;
  useEffect(() => () => { starMat.dispose(); mwMat?.dispose(); }, [starMat, mwMat]);

  const glow = useMemo(() => (typeof document !== "undefined" ? glowTexture() : null), []);
  const planetGeom = useMemo(() => {
    const pos = new Float32Array(bodies.planets.length * 3), col = new Float32Array(bodies.planets.length * 3);
    const size = new Float32Array(bodies.planets.length), alpha = new Float32Array(bodies.planets.length).fill(1);
    const tint: Record<string, [number, number, number]> = { Mercury: [0.85, 0.82, 0.78], Venus: [1, 0.97, 0.88], Mars: [1, 0.6, 0.42], Jupiter: [1, 0.93, 0.82], Saturn: [0.98, 0.9, 0.7] };
    bodies.planets.forEach((p, i) => {
      dir(p.dec, relLon(p.ra, raSun), SKY_R - 10).toArray(pos, i * 3);
      col.set(tint[p.name] ?? [1, 1, 1], i * 3);
      size[i] = Math.min(14, starSprite(p.mag ?? 3).size * 1.25);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
    g.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
    g.setAttribute("aAlpha", new THREE.BufferAttribute(alpha, 1));
    return g;
  }, [bodies, raSun]);
  useEffect(() => () => planetGeom.dispose(), [planetGeom]);

  const moonPos = dir(bodies.moon.dec, relLon(bodies.moon.ra, raSun), bodies.moon.distKm / EARTH_RADIUS_KM);
  const sunPos = dir(bodies.sun.dec, 0, SKY_R - 20);
  const named = useMemo(() => {
    if (!cat || !labels) return [];
    return [...cat.names.entries()].filter(([i]) => cat.mag[i]! <= 0.6).slice(0, 12)
      .map(([i, n]) => ({ n, p: dir(cat.dec[i]!, relLon(cat.ra[i]!, raSun), SKY_R - 30) }));
  }, [cat, labels, raSun]);

  return (
    <group rotation={[0, 0, -decl * D2R]}>
      {mwMat && <mesh material={mwMat} renderOrder={-3}><sphereGeometry args={[SKY_R + 40, 64, 32]} /></mesh>}
      {starGeom && <points geometry={starGeom} material={starMat} renderOrder={-2} frustumCulled={false} />}
      <points geometry={planetGeom} material={starMat} renderOrder={-1} frustumCulled={false} />
      {glow && <sprite position={sunPos} scale={[140, 140, 1]} renderOrder={-1}><spriteMaterial map={glow} transparent depthWrite={false} blending={THREE.AdditiveBlending} /></sprite>}
      <mesh position={moonPos}><sphereGeometry args={[MOON_RADIUS_KM / EARTH_RADIUS_KM, 48, 24]} /><meshStandardMaterial color="#b9b6ae" roughness={0.95} metalness={0} /></mesh>
      {labels && <Label position={moonPos.clone().add(new THREE.Vector3(0, 1.2, 0))} tone="muted">Moon · {Math.round(bodies.moon.distKm).toLocaleString()} km · real position</Label>}
      {labels && bodies.planets.map(p => <Label key={p.name} position={dir(p.dec + 1.2, relLon(p.ra, raSun), SKY_R - 40)} tone="muted">{p.name}</Label>)}
      {named.map(s => <Label key={s.n} position={s.p} tone="muted">{s.n}</Label>)}
    </group>
  );
}
