import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { ROTAS_BRASIL } from "../../lib/rotas-brasil";
import styles from "./GlobeRotas.module.css";

// Globo da tela inicial, no estilo do exemplo "airline routes" do globe.gl:
// metade dia e metade noite, nuvens girando por cima e traços correndo pelas rotas.
// Sem viagem mostra as rotas que saem do Brasil; com viagem, só a da partida até o destino.

const IMG = "https://cdn.jsdelivr.net/npm/three-globe/example/img";
const DAY_TEX    = `${IMG}/earth-blue-marble.jpg`;
const NIGHT_TEX  = `${IMG}/earth-night.jpg`;
const CLOUDS_TEX = "https://globe.gl/example/clouds/clouds.png";

const R = 1;
const SEGMENTS = 48;

function toVec3(lat: number, lng: number, r: number): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lng + 180) * (Math.PI / 180);
  return new THREE.Vector3(-r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(theta));
}

// Arco pela superfície (slerp) que sobe mais quanto mais longa a rota
function arcPoints(a: THREE.Vector3, b: THREE.Vector3): THREE.Vector3[] {
  const angle = a.angleTo(b);
  const lift = 0.04 + angle * 0.22;
  const pts: THREE.Vector3[] = [];
  const qa = new THREE.Vector3(), qb = new THREE.Vector3();
  for (let i = 0; i <= SEGMENTS; i++) {
    const t = i / SEGMENTS;
    const s = Math.sin(angle);
    const wa = s > 1e-6 ? Math.sin((1 - t) * angle) / s : 1 - t;
    const wb = s > 1e-6 ? Math.sin(t * angle) / s : t;
    const p = qa.copy(a).multiplyScalar(wa).add(qb.copy(b).multiplyScalar(wb)).normalize();
    pts.push(p.multiplyScalar(R * (1.004 + lift * Math.sin(Math.PI * t))).clone());
  }
  return pts;
}

function dotTexture(): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = c.height = 32;
  const g = c.getContext("2d");
  if (g) {
    const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.5, "rgba(255,255,255,0.8)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 32, 32);
  }
  return new THREE.CanvasTexture(c);
}

const isLight = () => document.documentElement.dataset.theme === "light";

interface LatLng { lat: number; lng: number }

interface Props {
  // Quanto o desenho passa para cima e para baixo do espaço do globo (px), para as rotas não serem cortadas
  bleed?: number;
  // Com a rota da viagem, o globo mostra só ela e vira a câmera para o meio do caminho
  route?: { from: LatLng; to: LatLng };
}

// Ponto do meio do arco, em graus: é para onde a câmera olha
function midpoint(a: THREE.Vector3, b: THREE.Vector3): LatLng {
  const m = a.clone().add(b);
  // Partida e destino em lados opostos do planeta: qualquer ponto do meio serve
  if (m.lengthSq() < 1e-6) m.set(0, 0, 1);
  m.normalize();
  return { lat: Math.asin(m.y) * 180 / Math.PI, lng: Math.atan2(m.z, -m.x) * 180 / Math.PI - 180 };
}

// Sol fixo em relação à câmera: a linha entre dia e noite corta o globo de cima a baixo
const SUN_DIR = new THREE.Vector3(1, 0.15, 0.4).normalize();

export function GlobeRotas({ bleed = 0, route }: Props) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  // Números e não o objeto: um objeto novo a cada render recriaria o globo inteiro
  const fromLat = route?.from.lat, fromLng = route?.from.lng, toLat = route?.to.lat, toLng = route?.to.lng;

  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const trip = fromLat !== undefined && fromLng !== undefined && toLat !== undefined && toLng !== undefined
      ? { a: toVec3(fromLat, fromLng, R), b: toVec3(toLat, toLng, R), raw: [fromLat, fromLng, toLat, toLng, 1] as [number, number, number, number, 0 | 1] }
      : null;
    // Sem rota, olha para o Brasil um pouco ao sul do equador
    const center = trip ? midpoint(trip.a, trip.b) : { lat: -14, lng: -52 };
    // Viagem curta (Cuiabá → Rio) chega mais perto para o arco aparecer; longa vê o globo inteiro
    const span = trip ? trip.a.angleTo(trip.b) : Math.PI;
    const distance = Math.min(2.85, Math.max(1.9, 1.75 + span * 1.5));

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(wrapper.clientWidth, wrapper.clientHeight);
    renderer.setClearColor(0x000000, 0);
    wrapper.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    // Canvas mais alto que o espaço do globo: aumenta o campo de visão na mesma proporção
    // para o globo continuar do mesmo tamanho e no mesmo lugar
    const fovFor = (h: number) => {
      const slot = Math.max(1, h - 2 * bleed);
      return (2 * Math.atan(Math.tan((45 / 2) * Math.PI / 180) * (h / slot)) * 180) / Math.PI;
    };
    const camera = new THREE.PerspectiveCamera(fovFor(wrapper.clientHeight), wrapper.clientWidth / wrapper.clientHeight, 0.1, 100);
    const tilt = (center.lat * Math.PI) / 180;
    camera.position.set(0, distance * Math.sin(tilt), distance * Math.cos(tilt));
    camera.lookAt(0, 0, 0);

    const group = new THREE.Group();
    group.rotation.y = (-(center.lng + 90) * Math.PI) / 180;
    scene.add(group);

    // ── Terra ──
    const loader = new THREE.TextureLoader();
    const globeGeo = new THREE.SphereGeometry(R, 96, 96);
    const globeMat = new THREE.ShaderMaterial({
      uniforms: {
        dayMap: { value: null },
        nightMap: { value: null },
        sunDir: { value: SUN_DIR.clone() },
        ready: { value: 0 },
      },
      vertexShader: `
        varying vec2 vUv; varying vec3 vNormalW;
        void main(){
          vUv = uv;
          vNormalW = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      // Lado do sol com a foto de dia; o outro lado com as luzes das cidades; transição suave no meio
      fragmentShader: `
        uniform sampler2D dayMap; uniform sampler2D nightMap; uniform vec3 sunDir; uniform float ready;
        varying vec2 vUv; varying vec3 vNormalW;
        void main(){
          float d = dot(normalize(vNormalW), sunDir);
          float k = smoothstep(-0.12, 0.22, d);
          vec3 day = texture2D(dayMap, vUv).rgb * (0.45 + 0.8 * max(d, 0.0));
          vec3 night = texture2D(nightMap, vUv).rgb * 1.6 + vec3(0.01, 0.02, 0.05);
          vec3 c = mix(night, day, k);
          gl_FragColor = vec4(mix(vec3(0.06, 0.12, 0.25), c, ready), 1.0);
          #include <colorspace_fragment>
        }`,
    });
    group.add(new THREE.Mesh(globeGeo, globeMat));

    const textures: THREE.Texture[] = [];
    let dayTex: THREE.Texture | null = null;
    let nightTex: THREE.Texture | null = null;
    const load = (url: string, done: (t: THREE.Texture) => void, color = true) =>
      loader.load(url, t => { if (color) t.colorSpace = THREE.SRGBColorSpace; textures.push(t); done(t); });

    // ── Nuvens ──
    const cloudsGeo = new THREE.SphereGeometry(R * 1.006, 80, 80);
    const cloudsMat = new THREE.MeshPhongMaterial({ transparent: true, opacity: 0, depthWrite: false });
    const clouds = new THREE.Mesh(cloudsGeo, cloudsMat);
    group.add(clouds);

    // ── Halo ──
    const atmoGeo = new THREE.SphereGeometry(R * 1.09, 64, 64);
    const atmoMat = new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: "varying vec3 vN; void main(){ vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: "varying vec3 vN; void main(){ float i = pow(0.7 - dot(vN, vec3(0.0,0.0,1.0)), 3.0); gl_FragColor = vec4(0.3, 0.65, 1.0, clamp(i * 1.5, 0.0, 1.0)); }",
    });
    scene.add(new THREE.Mesh(atmoGeo, atmoMat));

    // ── Luzes: no dia o sol ilumina; à noite a textura já traz as cidades acesas ──
    // Iluminam só as nuvens; ficam apagadas do lado da noite
    const ambient = new THREE.AmbientLight(0xffffff, 0.12);
    const sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.position.copy(SUN_DIR).multiplyScalar(5);
    scene.add(ambient, sun);

    // ── Rotas: uma geometria só, com a posição ao longo do arco (u) e um atraso por rota ──
    const pos: number[] = [], us: number[] = [], offs: number[] = [], intl: number[] = [];
    const airports = new Map<string, THREE.Vector3>();
    for (const [la1, ln1, la2, ln2, isIntl] of trip ? [trip.raw] : ROTAS_BRASIL) {
      const a = toVec3(la1, ln1, R), b = toVec3(la2, ln2, R);
      airports.set(`${la1},${ln1}`, a); airports.set(`${la2},${ln2}`, b);
      const pts = arcPoints(a, b);
      const off = trip ? 0 : Math.random();
      for (let i = 0; i < SEGMENTS; i++) {
        const p = pts[i], q = pts[i + 1];
        pos.push(p.x, p.y, p.z, q.x, q.y, q.z);
        us.push(i / SEGMENTS, (i + 1) / SEGMENTS);
        offs.push(off, off);
        intl.push(isIntl, isIntl);
      }
    }
    const arcsGeo = new THREE.BufferGeometry();
    arcsGeo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    arcsGeo.setAttribute("u", new THREE.Float32BufferAttribute(us, 1));
    arcsGeo.setAttribute("offset", new THREE.Float32BufferAttribute(offs, 1));
    arcsGeo.setAttribute("intl", new THREE.Float32BufferAttribute(intl, 1));
    const arcsMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { time: { value: 0 }, light: { value: isLight() ? 1 : 0 }, focus: { value: trip ? 1 : 0 } },
      vertexShader: `
        attribute float u; attribute float offset; attribute float intl;
        varying float vU; varying float vOff; varying float vIntl;
        void main(){ vU = u; vOff = offset; vIntl = intl; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      // Traço de 1/5 do arco correndo da origem (Brasil) para o destino, como arcDashLength 0.25 / gap 1
      fragmentShader: `
        uniform float time; uniform float light; uniform float focus;
        varying float vU; varying float vOff; varying float vIntl;
        void main(){
          float p = fract((vU - time - vOff) / 1.25);
          float dash = smoothstep(0.0, 0.03, p) * (1.0 - smoothstep(0.17, 0.2, p));
          vec3 from = mix(vec3(0.27, 0.78, 1.0), vec3(0.55, 0.85, 1.0), light);
          vec3 to   = mix(vec3(1.0, 0.78, 0.38), vec3(1.0, 0.82, 0.3), light);
          vec3 c = mix(from, to, vU);
          // A rota da viagem é a única linha: fica bem mais forte que as rotas de fundo
          float base = mix(mix(0.22, 0.4, light) * (0.6 + 0.4 * vIntl), 0.8, focus);
          gl_FragColor = vec4(c, min(1.0, base + dash));
        }`,
    });
    group.add(new THREE.LineSegments(arcsGeo, arcsMat));

    // ── Aeroportos ──
    const apPos: number[] = [];
    for (const v of airports.values()) { const p = v.clone().multiplyScalar(1.004); apPos.push(p.x, p.y, p.z); }
    const apGeo = new THREE.BufferGeometry();
    apGeo.setAttribute("position", new THREE.Float32BufferAttribute(apPos, 3));
    const apTex = dotTexture();
    const apMat = new THREE.PointsMaterial({ size: trip ? 0.05 : 0.022, map: apTex, color: 0xffc861, transparent: true, depthWrite: false });
    group.add(new THREE.Points(apGeo, apMat));

    // O tema muda só as cores das rotas e dos aeroportos; o globo é sempre metade dia, metade noite
    const applyTheme = () => {
      const light = isLight();
      arcsMat.uniforms.light.value = light ? 1 : 0;
      apMat.color.set(light ? 0xd98e0b : 0xffc861);
      if (cloudsMat.map) cloudsMat.opacity = 0.85;
    };
    const texturesReady = () => {
      globeMat.uniforms.dayMap.value = dayTex;
      globeMat.uniforms.nightMap.value = nightTex;
      globeMat.uniforms.ready.value = dayTex && nightTex ? 1 : 0;
    };

    load(DAY_TEX, t => { dayTex = t; texturesReady(); });
    load(NIGHT_TEX, t => { nightTex = t; texturesReady(); });
    load(CLOUDS_TEX, t => { cloudsMat.map = t; cloudsMat.needsUpdate = true; applyTheme(); });
    applyTheme();

    const themeObserver = new MutationObserver(applyTheme);
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    // ── Controles ──
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.enableZoom = false;
    controls.enablePan = false;
    renderer.domElement.style.touchAction = "pan-y";
    let spin = true;
    let resume: ReturnType<typeof setTimeout> | null = null;
    const onStart = () => { spin = false; if (resume) clearTimeout(resume); };
    const onEnd = () => { resume = setTimeout(() => { spin = true; }, 2500); };
    const homeCamera = camera.position.clone();
    controls.addEventListener("start", onStart);
    controls.addEventListener("end", onEnd);

    const onResize = () => {
      const w = wrapper.clientWidth, h = wrapper.clientHeight;
      camera.aspect = w / h;
      camera.fov = fovFor(h);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", onResize);

    // Gira devagar indo e voltando em torno do centro; com a rota, quase parado para ela não sair da tela
    const startY = group.rotation.y;
    const sway = trip ? 0.06 : 0.3;
    let raf = 0;
    const t0 = performance.now();
    function animate() {
      raf = requestAnimationFrame(animate);
      const now = performance.now();
      if (!reduceMotion) {
        arcsMat.uniforms.time.value = ((now - t0) % 4000) / 4000 * 1.25;
        if (spin) {
          group.rotation.y += (startY + Math.sin((now - t0) * 0.00015) * sway - group.rotation.y) * 0.02;
          // Depois que a pessoa solta, a câmera volta devagar para a posição inicial
          camera.position.lerp(homeCamera, 0.03);
        }
        clouds.rotation.y -= 0.0002;
      }
      controls.update();
      // Sol preso à câmera: a divisão dia/noite fica sempre no mesmo lugar da tela
      const sunWorld = SUN_DIR.clone().applyQuaternion(camera.quaternion);
      globeMat.uniforms.sunDir.value.copy(sunWorld);
      sun.position.copy(sunWorld).multiplyScalar(5);
      renderer.render(scene, camera);
    }
    animate();

    return () => {
      cancelAnimationFrame(raf);
      if (resume) clearTimeout(resume);
      themeObserver.disconnect();
      window.removeEventListener("resize", onResize);
      controls.removeEventListener("start", onStart);
      controls.removeEventListener("end", onEnd);
      controls.dispose();
      renderer.dispose();
      textures.forEach(t => t.dispose());
      globeGeo.dispose(); globeMat.dispose();
      cloudsGeo.dispose(); cloudsMat.dispose();
      atmoGeo.dispose(); atmoMat.dispose();
      arcsGeo.dispose(); arcsMat.dispose();
      apGeo.dispose(); apMat.dispose(); apTex.dispose();
      if (wrapper.contains(renderer.domElement)) wrapper.removeChild(renderer.domElement);
    };
  }, [bleed, fromLat, fromLng, toLat, toLng]);

  return <div ref={wrapperRef} className={styles.wrapper} style={{ top: -bleed, bottom: -bleed }} role="img" aria-label={route ? "Globo com a rota da viagem, da partida até o destino" : "Globo com as rotas de voo que saem do Brasil"} />;
}
