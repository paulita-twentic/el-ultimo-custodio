/**
 * Modelos 3D animados (GLB): carga, creación de personajes y reproducción de animaciones.
 */
import { AnimationMixer, Box3, DoubleSide, LoopOnce, LoopRepeat, TextureLoader } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone as skeletonClone } from "three/addons/utils/SkeletonUtils.js";

// Modelos de KayKit (Kay Lousberg, CC0). Vite los incrusta en el HTML final.
// maga.glb: la maga generada con Tripo AI y riggeada con el esqueleto de KayKit (usa sus animaciones).
import magaModelUrl from "../assets/models/maga.glb?url";
// Mapa de zonas de la textura de la maga (túnica, pelo, piel, sombrero, cuero, adornos, ojos)
import magaRegionsUrl from "../assets/models/maga_regions.png?url";
// mago.glb: el mago generado con Meshy (concepto) y TRELLIS (3D), riggeado igual que la maga
import magoModelUrl from "../assets/models/mago.glb?url";
import magoRegionsUrl from "../assets/models/mago_regions.png?url";
import mageModelUrl from "../assets/models/mage.glb?url";
import minionModelUrl from "../assets/models/minion.glb?url";
import skeletonMageModelUrl from "../assets/models/skeleton-mage.glb?url";
import warriorModelUrl from "../assets/models/warrior.glb?url";

const MODEL_URLS = {
  mage: mageModelUrl,
  maga: magaModelUrl,
  mago: magoModelUrl,
  minion: minionModelUrl,
  smage: skeletonMageModelUrl,
  warrior: warriorModelUrl,
};

const ANIMATIONS = {
  mage: {
    idle: "Idle",
    run: "Running_A",
    attack: "Spellcast_Shoot",
    cast: "Spellcast_Long",
    die: "Death_A",
  },
  maga: {
    idle: "Idle",
    run: "Running_A",
    attack: "Spellcast_Shoot",
    cast: "Spellcast_Long",
    die: "Death_A",
  },
  mago: {
    idle: "Idle",
    run: "Running_A",
    attack: "Spellcast_Shoot",
    cast: "Spellcast_Long",
    die: "Death_A",
  },
  minion: {
    idle: "Idle_Combat",
    run: "Running_A",
    attack: "Unarmed_Melee_Attack_Punch_A",
    die: "Death_A",
    spawn: "Spawn_Ground_Skeletons",
  },
  smage: {
    idle: "Idle_Combat",
    run: "Running_A",
    attack: "Spellcast_Shoot",
    die: "Death_A",
    spawn: "Spawn_Ground_Skeletons",
  },
  warrior: {
    idle: "Idle_Combat",
    run: "Running_A",
    attack: "Unarmed_Melee_Attack_Punch_B",
    chop: "2H_Melee_Attack_Chop",
    cast: "Spellcast_Summon",
    die: "Death_A",
    spawn: "Spawn_Ground_Skeletons",
  },
};

const loadedModels = {};
const regionMaps = {};
const REGION_URLS = { maga: magaRegionsUrl, mago: magoRegionsUrl };

async function loadRegionMap(url) {
  const blob = new Blob([await fetchBuffer(url)], { type: "image/png" });
  const bmp = await createImageBitmap(blob, { colorSpaceConversion: "none", premultiplyAlpha: "none" });
  const canvas = document.createElement("canvas");
  canvas.width = bmp.width;
  canvas.height = bmp.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(bmp, 0, 0);
  const px = ctx.getImageData(0, 0, bmp.width, bmp.height).data;
  const labels = new Uint8Array(bmp.width * bmp.height);
  const heights = new Uint8Array(bmp.width * bmp.height);
  const front = new Uint8Array(bmp.width * bmp.height);
  for (let i = 0; i < labels.length; i++) {
    labels[i] = Math.round(px[i * 4] / 30);
    heights[i] = px[i * 4 + 1];
    front[i] = px[i * 4 + 2] > 127 ? 1 : 0;
  }
  return { width: bmp.width, height: bmp.height, labels, heights, front };
}

/**
 * Zona de cada píxel de la textura de la maga o del mago (ver WITCH_REGIONS en data/look.js), o null.
 * heights: en el pelo, altura del píxel en el modelo en reposo (0 → y 0.8, 255 → y 1.7),
 * y front: 1 si ese pelo está por delante (mechones junto a la cara), para recortarlo según el peinado.
 */
export const modelRegions = (key) => regionMaps[key] ?? null;
export const magaRegions = () => modelRegions("maga");

// Los modelos van incrustados como data: URL en dist/index.html. Se decodifican a mano en vez de
// con fetch(), porque algunos visores (p. ej. la vista previa de HTML de la app de Claude) bloquean
// fetch con su política de seguridad y el juego fallaba con "Failed to fetch".
async function fetchBuffer(url) {
  const m = /^data:[^,]*?(;base64)?,/.exec(url);
  if (m) {
    const data = url.slice(m[0].length);
    if (!m[1]) {
      return new TextEncoder().encode(decodeURIComponent(data)).buffer;
    }
    const bin = atob(data);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes.buffer;
  }
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`No se pudo cargar ${url} (${res.status})`);
  }
  return res.arrayBuffer();
}

export async function loadModels() {
  const loader = new GLTFLoader();
  // Texturas con <img> (TextureLoader) en vez de ImageBitmapLoader, que usa fetch() y también
  // lo bloquean esos visores. Es el mismo camino que ya usa Safari.
  loader.register((parser) => {
    parser.textureLoader = new TextureLoader(parser.options.manager);
    return { name: "force_image_textures" };
  });
  for (const [key, url] of Object.entries(REGION_URLS)) {
    try {
      regionMaps[key] = await loadRegionMap(url);
    } catch (err) {
      console.warn("Sin mapa de zonas de " + key, err);
    }
  }
  for (const key of Object.keys(MODEL_URLS)) {
    const gltf = await loader.parseAsync(await fetchBuffer(MODEL_URLS[key]), "");
    gltf.scene.traverse((obj) => {
      const mesh = obj;
      if (!mesh.isMesh) {
        return;
      }
      mesh.castShadow = true;
      mesh.frustumCulled = false;
      if (key === "maga") {
        // Las mangas anchas dejan ver su interior
        mesh.material.side = DoubleSide;
      }
      // Los ojos brillan
      if (mesh.name.includes("Eyes")) {
        const mat = mesh.material.clone();
        mat.emissive.set(0xff5a2a);
        mat.emissiveIntensity = 3;
        mesh.material = mat;
      }
    });
    const box = new Box3().setFromObject(gltf.scene);
    loadedModels[key] = {
      scene: gltf.scene,
      clips: gltf.animations,
      height: box.max.y - box.min.y,
    };
  }
}

export function createCharacter(key, height, tint) {
  const model = loadedModels[key];
  const root = skeletonClone(model.scene);
  root.scale.setScalar(height / model.height);
  if (tint) {
    root.traverse((obj) => {
      const mesh = obj;
      if (mesh.isMesh && !mesh.name.includes("Eyes")) {
        const mat = mesh.material.clone();
        mat.color.set(tint.color);
        mat.emissive.set(tint.emissive);
        mat.emissiveIntensity = 0.5;
        mesh.material = mat;
      }
    });
  }
  const mixer = new AnimationMixer(root);
  const actions = {};
  for (const [anim, clipName] of Object.entries(ANIMATIONS[key])) {
    const clip = model.clips.find((c) => c.name === clipName);
    if (clip) {
      actions[anim] = mixer.clipAction(clip);
    }
  }
  const ch = {
    key: key,
    root: root,
    mixer: mixer,
    acts: actions,
    cur: "",
    lock: 0,
    base: root.scale.x,
  };
  playAnim(ch, "idle");
  return ch;
}

// Altura con la que se crea el héroe según el modelo: la maga no lleva bastón en la malla
export const HERO_HEIGHT = { mage: 2.7, maga: 2.5, mago: 2.65 };

/**
 * Cuánto hay que escalar un objeto pensado para la mano del mago clásico (bastón, armas)
 * para que tenga el mismo tamaño en pantalla en la mano de la maga.
 */
export function witchHandScale(key = "maga") {
  const mage = loadedModels.mage;
  const hero = loadedModels[key];
  if (!mage || !hero) {
    return 1;
  }
  return (HERO_HEIGHT.mage / mage.height) / (HERO_HEIGHT[key] / hero.height);
}

/** Clave del modelo del héroe: la maga o el mago (el mago clásico ya no se puede elegir). */
export function heroModelKey(look) {
  return look?.model === "wizard" ? "mago" : "maga";
}

/** Una pieza (sin animar) de un modelo cargado, por ejemplo el bastón del mago. */
export function modelPart(key, name) {
  let found = null;
  loadedModels[key]?.scene.traverse((obj) => {
    if (!found && obj.name === name) {
      found = obj;
    }
  });
  return found;
}

export function playAnim(ch, name, once = false, speed = 1) {
  if (ch.cur === name && !once) {
    return;
  }
  const next = ch.acts[name];
  if (!next) {
    return;
  }
  const prev = ch.cur ? ch.acts[ch.cur] : void 0;
  next.reset();
  next.timeScale = speed;
  next.setLoop(once ? LoopOnce : LoopRepeat, Infinity);
  next.clampWhenFinished = once;
  if (prev && prev !== next) {
    prev.fadeOut(0.12);
    next.fadeIn(0.12);
  }
  next.play();
  ch.cur = name;
  ch.lock = once ? (next.getClip().duration / speed) * 0.85 : 0;
}

export function turnTowards(obj, angle, dt, rate = 14) {
  let diff = angle - obj.rotation.y;
  diff = Math.atan2(Math.sin(diff), Math.cos(diff));
  obj.rotation.y += diff * Math.min(1, rate * dt);
}
