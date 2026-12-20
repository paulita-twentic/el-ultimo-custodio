/**
 * Escena 3D de Three.js: renderizador, cámara, luces, materiales reutilizables y render de cada frame.
 */
import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  Color,
  DirectionalLight,
  DoubleSide,
  Fog,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  NormalBlending,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PointLight,
  RingGeometry,
  Scene,
  Vector3,
  WebGLRenderer,
} from "three";
import { IS_TOUCH } from "./utils.js";

const renderer = new WebGLRenderer({
  antialias: true,
});

// Resolución inicial: en móvil se limita a 1.5x; la calidad adaptativa puede bajarla (ver adaptQuality)
const BASE_PIXEL_RATIO = Math.min(devicePixelRatio, IS_TOUCH ? 1.5 : 2);

renderer.setPixelRatio(BASE_PIXEL_RATIO);

renderer.shadowMap.enabled = true;

renderer.shadowMap.type = PCFSoftShadowMap;

renderer.toneMapping = ACESFilmicToneMapping;

renderer.toneMappingExposure = 1.25;

export const canvas = renderer.domElement;

export const scene = new Scene();

scene.background = new Color(0x070b14);

scene.fog = new Fog(0x070b14, 42, 80);

export const camera = new PerspectiveCamera(40, 1, 0.1, 200);

const CAMERA_OFFSET = new Vector3(0, 19, 12.5).multiplyScalar(IS_TOUCH ? 0.85 : 1);

// En móvil más contraste (menos luz de relleno, sol más fuerte) para que no se vea plano
export const hemiLight = new HemisphereLight(0xbfd4ff, 0x2a1c40, IS_TOUCH ? 1.15 : 1.5);

const sunLight = new DirectionalLight(0xfff0d0, IS_TOUCH ? 3.2 : 2.6);

sunLight.castShadow = true;

sunLight.shadow.mapSize.set(IS_TOUCH ? 1024 : 2048, IS_TOUCH ? 1024 : 2048);

Object.assign(sunLight.shadow.camera, {
  // En móvil la cámara está más cerca: un área de sombra menor da sombras más nítidas con el mapa de 1024
  left: IS_TOUCH ? -17 : -24,
  right: IS_TOUCH ? 17 : 24,
  top: IS_TOUCH ? 17 : 24,
  bottom: IS_TOUCH ? -17 : -24,
  near: 1,
  far: 80,
});

sunLight.shadow.bias = -0.0015;

export const rimLight = new DirectionalLight(0x58e6ff, 1.1);

const heroLight = new PointLight(0x9fdcff, 14, 9, 2);

scene.add(hemiLight, sunLight, sunLight.target, rimLight, rimLight.target, heroLight);

export const glowMaterial = (color, opacity = 1, additive = false) =>
  new MeshBasicMaterial({
    color: color,
    transparent: true,
    opacity: opacity,
    depthWrite: false,
    side: DoubleSide,
    blending: additive ? AdditiveBlending : NormalBlending,
  });

export const solidMaterial = (color, glow = 0) =>
  new MeshLambertMaterial({
    color: color,
    emissive: glow ? color : 0,
    emissiveIntensity: glow,
  });

const heroRing = new Mesh(new RingGeometry(0.8, 0.95, 32), glowMaterial(0x58ffb0, 0.85, true));

heroRing.rotation.x = -Math.PI / 2;

scene.add(heroRing);

export function resizeRenderer() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}

/**
 * Calidad adaptativa: si el juego va lento durante unos segundos, baja la resolución por pasos
 * (hasta 1x) y, solo si sigue muy lento, quita las sombras. Nunca sube, para no ir oscilando.
 * `quality` queda expuesto en window.__game.quality para depurar.
 */
const QUALITY_STEPS = [BASE_PIXEL_RATIO, 1.25, 1, 0.85]
  .filter((pr, idx, arr) => idx === 0 || (pr < arr[0] && pr >= Math.min(1, arr[0]) - 0.15))
  .map((pr) => ({ pr: pr, shadows: true }));

QUALITY_STEPS.push({ pr: QUALITY_STEPS[QUALITY_STEPS.length - 1].pr, shadows: false });

export const quality = {
  step: 0,
  fps: 0,
  get pixelRatio() {
    return renderer.getPixelRatio();
  },
  get shadows() {
    return renderer.shadowMap.enabled;
  },
};

let sampleTime = 0;
let sampleFrames = 0;
let slowSamples = 0;

function applyQualityStep(step) {
  quality.step = step;
  const { pr, shadows } = QUALITY_STEPS[step];
  renderer.setPixelRatio(pr);
  resizeRenderer();
  if (!shadows && renderer.shadowMap.enabled) {
    renderer.shadowMap.enabled = false;
    sunLight.castShadow = false;
    scene.traverse((obj) => {
      for (const mat of [].concat(obj.material ?? [])) {
        mat.needsUpdate = true;
      }
    });
  }
}

// rawDt: segundos reales entre frames. active: solo se mide durante la partida
export function adaptQuality(rawDt, active) {
  if (!active || rawDt <= 0 || rawDt > 0.5 || document.hidden) {
    sampleTime = sampleFrames = 0;
    return;
  }
  sampleTime += rawDt;
  sampleFrames++;
  if (sampleTime < 2) {
    return;
  }
  quality.fps = Math.round(sampleFrames / sampleTime);
  sampleTime = sampleFrames = 0;
  const next = QUALITY_STEPS[quality.step + 1];
  if (!next) {
    return;
  }
  // Quitar sombras solo si va muy lento (así un móvil limitado a 30 fps por ahorro de batería las conserva)
  const limit = next.shadows ? 42 : 27;
  slowSamples = quality.fps < limit ? slowSamples + 1 : 0;
  if (slowSamples >= 2) {
    slowSamples = 0;
    applyQualityStep(quality.step + 1);
  }
}

export function renderFrame(focus) {
  camera.position.set(focus.x + CAMERA_OFFSET.x, CAMERA_OFFSET.y, focus.z + CAMERA_OFFSET.z);
  camera.lookAt(focus.x, 1, focus.z);
  sunLight.position.set(focus.x + 10, 26, focus.z + 9);
  sunLight.target.position.copy(focus);
  rimLight.position.set(focus.x - 8, 12, focus.z - 16);
  rimLight.target.position.copy(focus);
  heroLight.position.set(focus.x, 2.6, focus.z + 0.5);
  heroRing.position.set(focus.x, 0.05, focus.z);
  renderer.render(scene, camera);
}
