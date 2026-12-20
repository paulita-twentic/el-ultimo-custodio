/**
 * Aspecto del mago en 3D: repintado de la textura, sombrero, capa, estatura y arma en la mano.
 * Funciona con cualquier personaje creado con createCharacter("mage"), tanto el héroe de la
 * partida como el de la vista previa del campamento.
 */
import { CanvasTexture } from "three";
import { BufferAttribute, Matrix4 } from "three";
import { HAIR_BASE_COLOR, LOOK_GROUPS, LOOK_OPTIONS, TEX_GRID, WITCH_REGIONS, WIZARD_BEARD_REGION, lookOption, witchOption } from "../data/look.js";
import { DEFAULT_WEAPON } from "../data/weapons.js";
import { modelPart, modelRegions, witchHandScale } from "../core/models.js";
import { buildHair } from "./hairModels.js";
import { buildWeaponModel } from "./weaponModels.js";
import { WITCH_HAIR_CUT, buildWitchHair, buildWizardHair } from "./witchHair.js";

const textureCache = new Map();

const lum = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

function cellRect(img, [cx, cy]) {
  const w = img.width / TEX_GRID.cols;
  const h = img.height / TEX_GRID.rows;
  return { x: Math.round(cx * w), y: Math.round(cy * h), w: Math.round(w), h: Math.round(h) };
}

function cellMeanLum(data, width, rect) {
  let sum = 0;
  let n = 0;
  for (let y = rect.y; y < rect.y + rect.h; y += 2) {
    for (let x = rect.x; x < rect.x + rect.w; x += 2) {
      const i = (y * width + x) * 4;
      sum += lum(data[i], data[i + 1], data[i + 2]);
      n++;
    }
  }
  return sum / Math.max(1, n) || 1;
}

// Pinta las casillas del grupo con el color pedido, conservando el degradado original
function paintGroup(data, width, img, group, color) {
  const tr = (color >> 16) & 255;
  const tg = (color >> 8) & 255;
  const tb = color & 255;
  const refLum = cellMeanLum(data, width, cellRect(img, group.ref));
  for (const cell of group.cells) {
    const rect = cellRect(img, cell);
    for (let y = rect.y; y < rect.y + rect.h; y++) {
      for (let x = rect.x; x < rect.x + rect.w; x++) {
        const i = (y * width + x) * 4;
        const k = lum(data[i], data[i + 1], data[i + 2]) / refLum;
        // Por encima del brillo de referencia, se aclara hacia el blanco en lugar de saturar
        const over = Math.max(0, k - 1);
        const base = Math.min(k, 1);
        data[i] = Math.min(255, tr * base + (255 - tr * base) * over * 0.6);
        data[i + 1] = Math.min(255, tg * base + (255 - tg * base) * over * 0.6);
        data[i + 2] = Math.min(255, tb * base + (255 - tb * base) * over * 0.6);
      }
    }
  }
}

function lookTextureKey(look) {
  return Object.keys(LOOK_GROUPS)
    .map((g) => look[g])
    .join("|");
}

function lookTexture(original, look) {
  const isDefault = Object.keys(LOOK_GROUPS).every((g) => lookOption(g, look[g]).color === null);
  if (isDefault || !original?.image) {
    return original;
  }
  const key = lookTextureKey(look);
  let tex = textureCache.get(key);
  if (tex) {
    return tex;
  }
  const img = original.image;
  const canvas = document.createElement("canvas");
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  for (const [name, group] of Object.entries(LOOK_GROUPS)) {
    const opt = lookOption(name, look[name]);
    if (opt.color !== null) {
      paintGroup(imageData.data, canvas.width, img, group, opt.color);
    }
  }
  ctx.putImageData(imageData, 0, 0);
  tex = new CanvasTexture(canvas);
  tex.flipY = original.flipY;
  tex.colorSpace = original.colorSpace;
  tex.wrapS = original.wrapS;
  tex.wrapT = original.wrapT;
  tex.magFilter = original.magFilter;
  tex.minFilter = original.minFilter;
  tex.anisotropy = original.anisotropy;
  textureCache.set(key, tex);
  return tex;
}

/**
 * Aplica el aspecto y el arma a un personaje "mage". Se puede llamar las veces que haga falta.
 */
export function applyLook(ch, look, weaponId = DEFAULT_WEAPON) {
  if (ch.key === "maga" || ch.key === "mago") {
    applyWitchLook(ch, look, weaponId);
    return;
  }
  if (!ch.lookInit) {
    ch.lookInit = true;
    ch.scale0 = ch.root.scale.x;
    ch.parts = {};
    ch.root.traverse((obj) => {
      if (obj.isMesh) {
        ch.parts[obj.name] = obj;
        if (!obj.name.includes("Staff")) {
          ch.origMap = obj.material.map;
          // Material propio para no repintar a otros personajes que compartan el original
          obj.material = obj.material.clone();
        }
      } else {
        // GLTFLoader quita los puntos de los nombres de nodo ("handslot.r" → "handslotr")
        const name = obj.name.replace(".", "");
        if (name === "handslotr" || name === "handslotl") {
          ch.parts[name === "handslotr" ? "handslot.r" : "handslot.l"] = obj;
        }
      }
    });
  }
  const map = lookTexture(ch.origMap, look);
  for (const [name, mesh] of Object.entries(ch.parts)) {
    if (mesh.isMesh && !name.includes("Staff") && mesh.material.map !== map) {
      mesh.material.map = map;
      mesh.material.needsUpdate = true;
    }
  }
  if (ch.parts.Mage_Hat) {
    ch.parts.Mage_Hat.visible = look.hat;
  }
  applyHair(ch, look);
  if (ch.parts.Mage_Cape) {
    ch.parts.Mage_Cape.visible = look.cape;
  }
  ch.root.scale.setScalar(ch.scale0 * look.size);
  ch.base = ch.root.scale.x;
  if (ch.weaponId !== weaponId) {
    ch.weaponId = weaponId;
    if (ch.weaponModel) {
      ch.weaponModel.removeFromParent();
      ch.weaponModel.traverse((o) => {
        if (o.isMesh) {
          o.geometry.dispose();
          o.material.dispose();
        }
      });
      ch.weaponModel = null;
    }
    const isStaff = weaponId === DEFAULT_WEAPON;
    if (ch.parts["2H_Staff"]) {
      ch.parts["2H_Staff"].visible = isStaff;
    }
    if (!isStaff) {
      const built = buildWeaponModel(weaponId);
      const slot = ch.parts[built.hand === "left" ? "handslot.l" : "handslot.r"];
      if (slot) {
        slot.add(built.group);
        ch.weaponModel = built.group;
      }
    }
  }
}

// Celda de la textura que usa el pelo original del modelo (ver LOOK_GROUPS.hair)
const HAIR_CELL = [1, 0];

// Tono medio de la piel original del modelo (casilla 0,0 de la textura)
const SKIN_BASE_COLOR = 0xf2b994;

// Geometría de la cabeza sin los triángulos del pelo original
function headWithoutHair(geo) {
  if (geo.userData.noHair) {
    return geo.userData.noHair;
  }
  const uv = geo.attributes.uv;
  const index = geo.index;
  const inHair = (v) =>
    Math.min(TEX_GRID.cols - 1, Math.floor(uv.getX(v) * TEX_GRID.cols)) === HAIR_CELL[0] &&
    Math.min(TEX_GRID.rows - 1, Math.floor(uv.getY(v) * TEX_GRID.rows)) === HAIR_CELL[1];
  const kept = [];
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i);
    const b = index.getX(i + 1);
    const c = index.getX(i + 2);
    if (!(inHair(a) && inHair(b) && inHair(c))) {
      kept.push(a, b, c);
    }
  }
  const out = geo.clone();
  out.setIndex(new BufferAttribute(new Uint32Array(kept), 1));
  geo.userData.noHair = out;
  return out;
}

function applyHair(ch, look) {
  const head = ch.parts.Mage_Head;
  if (!head) {
    return;
  }
  const style = look.hairStyle ?? "original";
  const color = lookOption("hair", look.hair).color ?? HAIR_BASE_COLOR;
  const skinColor = lookOption("skin", look.skin).color ?? SKIN_BASE_COLOR;
  if (!ch.hairInit) {
    ch.hairInit = true;
    ch.headGeo = head.geometry;
    const bones = head.skeleton.bones;
    const idx = bones.findIndex((b) => b.name === "head");
    ch.headBone = bones[idx];
    // Pasa del espacio del modelo en reposo al espacio local del hueso de la cabeza
    ch.hairMatrix = new Matrix4().multiplyMatrices(head.skeleton.boneInverses[idx], head.bindMatrix);
  }
  head.geometry = style === "original" ? ch.headGeo : headWithoutHair(ch.headGeo);
  const key = style + "|" + color + "|" + skinColor;
  if (ch.hairKey === key) {
    return;
  }
  ch.hairKey = key;
  if (ch.hairModel) {
    ch.hairModel.removeFromParent();
    ch.hairModel.traverse((o) => {
      if (o.isMesh) {
        o.geometry.dispose();
        o.material.dispose();
      }
    });
    ch.hairModel = null;
  }
  if (style !== "original" && ch.headBone) {
    const hair = buildHair(style, color, skinColor);
    hair.applyMatrix4(ch.hairMatrix);
    ch.headBone.add(hair);
    ch.hairModel = hair;
  }
}

// ---------------------------------------------------------------------------
// Maga (maga.glb): textura pintada a mano; cada zona (túnica, pelo, piel, sombrero, cuero,
// adornos y ojos) se repinta según el mapa de zonas. El bastón por defecto es el de KayKit.
// ---------------------------------------------------------------------------

const witchTextureCache = new Map();

// Color "piel" de las zonas que se vuelven piel (mago calvo o afeitado): se usa la media de la piel
const SKIN_TARGET = -1;

// Repinta cada zona de la textura de la maga o del mago con el color elegido, conservando luces y sombras
function witchTexture(original, look, key) {
  const regions = modelRegions(key);
  const wizard = key === "mago";
  const colors = Object.keys(WITCH_REGIONS).map((group) => witchOption(group, look[group]).color);
  // Zonas que pasan a ser piel: sus luces y sombras se suavizan para que no quede la textura del pelo
  const soft = new Set();
  if (wizard) {
    const hairColor = colors[WITCH_REGIONS.hair];
    const skinColor = colors[WITCH_REGIONS.skin] ?? SKIN_TARGET;
    colors[7] = null;
    colors[WIZARD_BEARD_REGION] = hairColor;
    if (look.hairStyleM === "bald") {
      colors[WITCH_REGIONS.hair] = skinColor;
      soft.add(WITCH_REGIONS.hair);
    }
    if (look.beard === "shaved") {
      colors[WIZARD_BEARD_REGION] = skinColor;
      soft.add(WIZARD_BEARD_REGION);
    }
  }
  const cut = wizard ? null : WITCH_HAIR_CUT[look.hairStyle] ?? null;
  if (!original?.image || !regions || (cut === null && colors.every((c) => c === null))) {
    return original;
  }
  const cacheKey = key + "|" + colors.join(",") + "|" + (wizard ? "" : look.hairStyle);
  // Alturas de corte del pelo en la escala del mapa (0 → y 0.8, 255 → y 1.7): detrás y delante
  const level = (y) => ((y - 0.8) / 0.9) * 255;
  const cutBack = cut === null ? -1 : level(cut.back);
  const cutFront = cut === null ? -1 : level(cut.front);
  const hairLabel = WITCH_REGIONS.hair;
  let tex = witchTextureCache.get(cacheKey);
  if (tex) {
    // La más reciente pasa al final, para no descartar nunca la que está en uso
    witchTextureCache.delete(cacheKey);
    witchTextureCache.set(cacheKey, tex);
    return tex;
  }
  const img = original.image;
  const canvas = document.createElement("canvas");
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;
  const labels = regions.labels;
  const sameSize = regions.width === canvas.width && regions.height === canvas.height;
  const mapIndex = (p) =>
    sameSize
      ? p
      : Math.floor(((p / canvas.width) | 0) * (regions.height / canvas.height)) * regions.width +
        Math.floor((p % canvas.width) * (regions.width / canvas.width));
  const labelAt = (p) => labels[mapIndex(p)];
  // Brillo medio de cada zona
  const n = colors.length;
  const sum = new Float64Array(n);
  const cnt = new Float64Array(n);
  for (let p = 0, i = 0; i < data.length; p++, i += 4) {
    const r = labelAt(p);
    if (r < n && colors[r] !== null) {
      sum[r] += lum(data[i], data[i + 1], data[i + 2]);
      cnt[r]++;
    }
  }
  const ref = Array.from(sum, (v, r) => v / Math.max(1, cnt[r]) || 1);
  if (colors.includes(SKIN_TARGET)) {
    // Color medio de la piel original
    const acc = [0, 0, 0, 0];
    const skinLabel = WITCH_REGIONS.skin;
    for (let p = 0, i = 0; i < data.length; p++, i += 4) {
      if (labelAt(p) === skinLabel) {
        acc[0] += data[i];
        acc[1] += data[i + 1];
        acc[2] += data[i + 2];
        acc[3]++;
      }
    }
    const n3 = Math.max(1, acc[3]);
    const avg = (Math.round(acc[0] / n3) << 16) | (Math.round(acc[1] / n3) << 8) | Math.round(acc[2] / n3);
    for (let r = 0; r < colors.length; r++) {
      if (colors[r] === SKIN_TARGET) {
        colors[r] = avg;
      }
    }
  }
  for (let p = 0, i = 0; i < data.length; p++, i += 4) {
    const r = labelAt(p);
    if (r === hairLabel && regions.heights[mapIndex(p)] < (regions.front[mapIndex(p)] ? cutFront : cutBack)) {
      // Pelo recortado por el peinado: transparente (el material usa alphaTest)
      data[i + 3] = 0;
      continue;
    }
    const color = r < n ? colors[r] : null;
    if (color === null) {
      continue;
    }
    let k = lum(data[i], data[i + 1], data[i + 2]) / ref[r];
    if (soft.has(r)) {
      k = 1 + (k - 1) * 0.3;
    }
    // En el pelo los brillos se aclaran menos, para que no queden mechones casi blancos
    const over = Math.min(1.5, Math.max(0, k - 1)) * (r === hairLabel ? 0.3 : 0.6);
    const base = Math.min(k, 1);
    const tr = (color >> 16) & 255;
    const tg = (color >> 8) & 255;
    const tb = color & 255;
    data[i] = Math.min(255, tr * base + (255 - tr * base) * over);
    data[i + 1] = Math.min(255, tg * base + (255 - tg * base) * over);
    data[i + 2] = Math.min(255, tb * base + (255 - tb * base) * over);
  }
  ctx.putImageData(imageData, 0, 0);
  tex = new CanvasTexture(canvas);
  tex.flipY = original.flipY;
  tex.colorSpace = original.colorSpace;
  tex.wrapS = original.wrapS;
  tex.wrapT = original.wrapT;
  tex.magFilter = original.magFilter;
  tex.minFilter = original.minFilter;
  tex.anisotropy = original.anisotropy;
  // Pocas combinaciones guardadas: cada textura ocupa memoria de vídeo
  if (witchTextureCache.size >= 6) {
    const oldest = witchTextureCache.keys().next().value;
    witchTextureCache.get(oldest)?.dispose();
    witchTextureCache.delete(oldest);
  }
  witchTextureCache.set(cacheKey, tex);
  return tex;
}

function disposeWeapon(ch) {
  if (!ch.weaponModel) {
    return;
  }
  ch.weaponModel.removeFromParent();
  if (!ch.weaponModel.userData.shared) {
    ch.weaponModel.traverse((o) => {
      if (o.isMesh) {
        o.geometry.dispose();
        o.material.dispose();
      }
    });
  }
  ch.weaponModel = null;
}

const WITCH_HAIR_BASE = 0x9a4418;
// Color medio de la túnica original, para la capucha
const WITCH_ROBE_BASE = 0x175a64;

function disposeGroup(group) {
  group?.removeFromParent();
  group?.traverse((o) => {
    if (o.isMesh) {
      o.material.dispose();
      // Esferas y conos son compartidos entre piezas; el resto de geometrías son propias
      if (o.geometry.type !== "SphereGeometry" && o.geometry.type !== "ConeGeometry") {
        o.geometry.dispose();
      }
    }
  });
}

// Piezas del peinado (en el hueso de la cabeza) y capucha caída (en el del pecho)
// Pelo y barba del mago (en el hueso de la cabeza)
const WIZARD_HAIR_BASE = 0x3e2618;

function applyWizardHair(ch, look) {
  const hairOpt = witchOption("hair", look.hair);
  const trimOpt = witchOption("trim", look.trim);
  const color = hairOpt.color ?? WIZARD_HAIR_BASE;
  const tieColor = trimOpt.color ?? 0xc89a3a;
  const key = `${look.hairStyleM}|${look.beard}|${color}|${tieColor}`;
  if (ch.hairKey === key || !ch.parts.head) {
    return;
  }
  ch.hairKey = key;
  disposeGroup(ch.hairModel);
  ch.hairModel = null;
  const head = buildWizardHair(look.hairStyleM, look.beard, color, tieColor);
  if (head.children.length) {
    head.applyMatrix4(ch.hairMatrix);
    ch.parts.head.add(head);
    ch.hairModel = head;
  }
}

function applyWitchHair(ch, look) {
  if (ch.key === "mago") {
    applyWizardHair(ch, look);
    return;
  }
  const style = look.hairStyle;
  const hairOpt = witchOption("hair", look.hair);
  const trimOpt = witchOption("trim", look.trim);
  const robeOpt = witchOption("robe", look.robe);
  // El pelo original de la textura es más oscuro de media que su muestra en el campamento
  const color = hairOpt.color ?? WITCH_HAIR_BASE;
  const tieColor = trimOpt.color ?? trimOpt.swatch;
  const robeColor = robeOpt.color ?? WITCH_ROBE_BASE;
  const key = `${style}|${color}|${tieColor}|${robeColor}`;
  if (ch.hairKey === key || !ch.parts.head || !ch.parts.chest) {
    return;
  }
  ch.hairKey = key;
  disposeGroup(ch.hairModel);
  disposeGroup(ch.hoodModel);
  ch.hairModel = null;
  ch.hoodModel = null;
  const { head, body } = buildWitchHair(style, color, tieColor, robeColor);
  if (head.children.length) {
    head.applyMatrix4(ch.hairMatrix);
    ch.parts.head.add(head);
    ch.hairModel = head;
  }
  if (body.children.length) {
    body.applyMatrix4(ch.chestMatrix);
    ch.parts.chest.add(body);
    ch.hoodModel = body;
  }
}

function applyWitchLook(ch, look, weaponId) {
  if (!ch.lookInit) {
    ch.lookInit = true;
    ch.scale0 = ch.root.scale.x;
    ch.parts = {};
    ch.root.traverse((obj) => {
      if (obj.isMesh) {
        ch.parts.body = obj;
        ch.origMap = obj.material.map;
        obj.material = obj.material.clone();
        // Los peinados cortos dejan transparente el pelo largo de la textura
        obj.material.alphaTest = 0.5;
      } else if (obj.name === "handslotr" || obj.name === "handslotl") {
        ch.parts[obj.name] = obj;
      }
    });
    const body = ch.parts.body;
    if (body?.skeleton) {
      const bones = body.skeleton.bones;
      const head = bones.findIndex((b) => b.name === "head");
      const chest = bones.findIndex((b) => b.name === "chest");
      if (head >= 0 && chest >= 0) {
        ch.parts.head = bones[head];
        ch.hairMatrix = body.skeleton.boneInverses[head].clone();
        ch.parts.chest = bones[chest];
        ch.chestMatrix = body.skeleton.boneInverses[chest].clone();
      }
    }
  }
  const body = ch.parts.body;
  const map = witchTexture(ch.origMap, look, ch.key);
  if (body && body.material.map !== map) {
    body.material.map = map;
    body.material.needsUpdate = true;
  }
  applyWitchHair(ch, look);
  ch.root.scale.setScalar(ch.scale0 * look.size);
  ch.base = ch.root.scale.x;
  if (ch.weaponId === weaponId) {
    return;
  }
  ch.weaponId = weaponId;
  disposeWeapon(ch);
  if (weaponId === DEFAULT_WEAPON) {
    // El bastón del mago clásico, en la misma posición respecto a la mano derecha
    const staff = modelPart("mage", "2H_Staff");
    if (staff && ch.parts.handslotr) {
      const copy = staff.clone();
      copy.userData.shared = true;
      copy.scale.multiplyScalar(witchHandScale(ch.key));
      ch.parts.handslotr.add(copy);
      ch.weaponModel = copy;
    }
    return;
  }
  const built = buildWeaponModel(weaponId);
  built.group.scale.multiplyScalar(witchHandScale(ch.key));
  const slot = ch.parts[built.hand === "left" ? "handslotl" : "handslotr"];
  if (slot) {
    slot.add(built.group);
    ch.weaponModel = built.group;
  }
}

export const LOOK_GROUP_NAMES = Object.keys(LOOK_OPTIONS);
