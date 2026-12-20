/**
 * Peinados de la maga (maga.glb).
 *
 * El pelo largo con flequillo forma parte del modelo. Los demás peinados quitan ese pelo por
 * debajo de una altura (se hace transparente en la textura, ver heroLook.js) y añaden piezas
 * suaves de Three.js con formas distintas: corto, bob, rizos, coleta, moño, trenzas...
 *
 * Debajo del pelo largo el modelo no tiene nuca ni espalda alta, así que los peinados cortos
 * llevan también una capucha caída sobre los hombros (del color de la túnica), que tapa ese hueco.
 *
 * Las piezas se construyen en el espacio del modelo en reposo (en pie, mirando hacia +Z,
 * cabeza centrada en y ≈ 1.45, z ≈ -0.035; nuca en z ≈ -0.2). Las de la cabeza se cuelgan del
 * hueso "head" y la capucha del hueso "chest".
 */
import {
  CanvasTexture,
  CatmullRomCurve3,
  ConeGeometry,
  DoubleSide,
  Group,
  LatheGeometry,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  RepeatWrapping,
  SRGBColorSpace,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
} from "three";

// Alturas por debajo de las cuales se quita el pelo del modelo, por detrás y en los mechones
// delanteros (null = no se recorta). Con front 1.4 quedan el flequillo y las patillas.
export const WITCH_HAIR_CUT = {
  long: null,
  medium: { back: 1.0, front: 1.12 },
  bob: { back: 1.47, front: 1.4 },
  pixie: { back: 1.47, front: 1.4 },
  curly: { back: 1.47, front: 1.4 },
  ponytail: { back: 1.47, front: 1.4 },
  bun: { back: 1.47, front: 1.4 },
  braids: { back: 1.47, front: 1.4 },
};

export const WITCH_HAIR_STYLES = Object.keys(WITCH_HAIR_CUT);

const HEAD_Z = -0.035;

function mesh(geo, mat) {
  const m = new Mesh(geo, mat);
  m.castShadow = true;
  m.frustumCulled = false;
  return m;
}

const sphereGeo = new SphereGeometry(1, 16, 12);
const coneGeo = new ConeGeometry(1, 1, 6);

// Textura de mechones (gris, se tiñe con el color del material), compartida por todas las piezas
let strandTexture = null;
function strandMap() {
  if (strandTexture) {
    return strandTexture;
  }
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#c8c8c8";
  ctx.fillRect(0, 0, 128, 64);
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 90; k++) {
    const x = rnd() * 128;
    const v = Math.round(120 + rnd() * 135);
    ctx.strokeStyle = `rgb(${v},${v},${v})`;
    ctx.lineWidth = 1 + rnd() * 2.5;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + (rnd() - 0.5) * 6, 64);
    ctx.stroke();
  }
  strandTexture = new CanvasTexture(canvas);
  strandTexture.colorSpace = SRGBColorSpace;
  strandTexture.wrapS = RepeatWrapping;
  strandTexture.wrapT = RepeatWrapping;
  return strandTexture;
}

/**
 * Casco de pelo alrededor de la cabeza (LatheGeometry; phi = 0 apunta a la cara).
 * profile: pares [radio, altura]; gap: medio ángulo libre delante para la cara.
 */
function shell(g, mat, profile, gap, z = HEAD_Z) {
  const pts = profile.map(([r, y]) => new Vector2(r, y));
  const m = mesh(new LatheGeometry(pts, 36, gap, Math.PI * 2 - 2 * gap), mat);
  m.position.z = z;
  g.add(m);
}

// Puntas que cuelgan del borde de un casco (para que no acabe en un corte recto)
function fringeTips(g, mat, radius, y, gap, count, len, width, z = HEAD_Z) {
  for (let k = 0; k < count; k++) {
    const phi = gap + ((k + 0.5) / count) * (Math.PI * 2 - 2 * gap);
    const tip = mesh(coneGeo, mat);
    tip.position.set(Math.sin(phi) * radius, y - len / 2 + 0.005, z + Math.cos(phi) * radius);
    tip.rotation.set(Math.PI, -phi, 0);
    tip.scale.set(width, len * (0.8 + (0.4 * ((k * 7) % 5)) / 4), width * 0.7);
    g.add(tip);
  }
}

// Base de los peinados recogidos y del corto: pelo pegado a la cabeza hasta la nuca
function pixieBase(g, mat) {
  shell(
    g,
    mat,
    [
      [0.15, 1.535],
      [0.177, 1.48],
      [0.186, 1.42],
      [0.18, 1.37],
      [0.165, 1.335],
    ],
    1.0,
  );
}

/**
 * Mechón hecho con esferas alargadas a lo largo de una curva. radii: radio en cada punto de
 * control; twist: desplazamiento lateral alterno (para el dibujo de la trenza).
 */
function strand(g, mat, points, radii, count, twist = 0) {
  const curve = new CatmullRomCurve3(points.map(([x, y, z]) => new Vector3(x, y, z)));
  const up = new Vector3(0, 1, 0);
  const side = new Vector3();
  for (let k = 0; k < count; k++) {
    const t = k / (count - 1);
    const p = curve.getPointAt(t);
    const tan = curve.getTangentAt(t);
    const f = t * (radii.length - 1);
    const i = Math.min(radii.length - 2, Math.floor(f));
    const r = radii[i] + (radii[i + 1] - radii[i]) * (f - i);
    if (twist) {
      side.crossVectors(tan, new Vector3(0, 0, 1)).normalize();
      p.addScaledVector(side, (k % 2 ? 1 : -1) * twist);
    }
    const m = mesh(sphereGeo, mat);
    m.position.copy(p);
    m.quaternion.copy(new Quaternion().setFromUnitVectors(up, tan));
    m.scale.set(r, r * (twist ? 1.5 : 2.2), r * 0.9);
    g.add(m);
  }
}

// Goma o cinta; facing "y": rodea un mechón vertical; "z": uno que sale hacia atrás
function tie(g, mat, pos, radius, facing = "y") {
  const m = mesh(new TorusGeometry(radius, radius * 0.35, 8, 16), mat);
  m.position.set(...pos);
  if (facing === "y") {
    m.rotation.x = Math.PI / 2;
  }
  g.add(m);
}

const BUILDERS = {
  // Corto: pegado a la cabeza, con puntas en la nuca
  pixie(g, mat) {
    pixieBase(g, mat);
    fringeTips(g, mat, 0.168, 1.345, 1.05, 14, 0.06, 0.03);
  },
  // Bob: melena recta por la barbilla que enmarca la cara
  bob(g, mat) {
    shell(
      g,
      mat,
      [
        [0.15, 1.535],
        [0.18, 1.48],
        [0.192, 1.41],
        [0.198, 1.34],
        [0.205, 1.28],
        [0.2, 1.255],
        [0.185, 1.25],
      ],
      0.8,
    );
  },
  // Rizos: mucho volumen alrededor de la cabeza hasta los hombros
  curly(g, mat) {
    pixieBase(g, mat);
    let seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let ring = 0; ring < 5; ring++) {
      const y = 1.47 - ring * 0.055;
      const radius = 0.19 + ring * 0.012;
      const count = 11 + ring;
      for (let k = 0; k < count; k++) {
        const phi = 0.95 + ((k + (ring % 2) * 0.5) / count) * (Math.PI * 2 - 1.9);
        const curl = mesh(sphereGeo, mat);
        const r = 0.04 + rnd() * 0.018;
        curl.position.set(Math.sin(phi) * radius, y + (rnd() - 0.5) * 0.02, HEAD_Z + Math.cos(phi) * radius);
        curl.scale.setScalar(r);
        g.add(curl);
      }
    }
  },
  // Coleta alta que sale por debajo del ala del sombrero y cae por la espalda
  ponytail(g, mat, tieMat) {
    pixieBase(g, mat);
    const pts = [
      [0, 1.43, -0.2],
      [0, 1.41, -0.27],
      [0, 1.33, -0.3],
      [0, 1.2, -0.3],
      [0, 1.06, -0.285],
      [0, 0.94, -0.27],
    ];
    strand(g, mat, pts, [0.05, 0.062, 0.062, 0.054, 0.042, 0.014], 24);
    tie(g, tieMat, [0, 1.43, -0.225], 0.045, "z");
  },
  // Moño grande en la nuca
  bun(g, mat, tieMat) {
    pixieBase(g, mat);
    const bun = mesh(sphereGeo, mat);
    bun.position.set(0, 1.37, -0.27);
    bun.scale.set(0.11, 0.1, 0.095);
    g.add(bun);
    tie(g, tieMat, [0, 1.37, -0.205], 0.075, "z");
  },
  // Dos trenzas que caen por delante de los hombros
  braids(g, mat, tieMat) {
    pixieBase(g, mat);
    for (const s of [-1, 1]) {
      const pts = [
        [s * 0.165, 1.4, -0.03],
        [s * 0.175, 1.3, 0.05],
        [s * 0.16, 1.18, 0.14],
        [s * 0.14, 1.06, 0.18],
        [s * 0.13, 0.96, 0.185],
      ];
      strand(g, mat, pts, [0.042, 0.044, 0.042, 0.036, 0.028], 16, 0.011);
      tie(g, tieMat, [s * 0.13, 0.955, 0.185], 0.028);
      const tuft = mesh(sphereGeo, mat);
      tuft.position.set(s * 0.13, 0.915, 0.185);
      tuft.scale.set(0.032, 0.05, 0.03);
      g.add(tuft);
    }
  },
};

// Capucha caída sobre la espalda y los hombros (tapa la nuca y la espalda alta del modelo)
function hood(g, robeMat, trimMat) {
  const profile = [
    [0.105, 1.39],
    [0.15, 1.35],
    [0.2, 1.28],
    [0.222, 1.2],
    [0.218, 1.13],
    [0.195, 1.085],
    [0.17, 1.075],
  ].map(([r, y]) => new Vector2(r, y));
  const gap = 1.15;
  const m = mesh(new LatheGeometry(profile, 36, gap, Math.PI * 2 - 2 * gap), robeMat);
  m.position.z = -0.025;
  g.add(m);
  // Ribete en el borde de abajo (el toro se dibuja en XY: se tumba y se gira hacia atrás)
  const rim = mesh(new TorusGeometry(0.172, 0.012, 6, 40, Math.PI * 2 - 2 * gap), trimMat);
  rim.position.set(0, 1.078, -0.025);
  rim.rotation.set(Math.PI / 2, 0, Math.PI / 2 + gap);
  g.add(rim);
}

/**
 * Piezas del peinado: { head, body } (grupos vacíos si no lleva). head va en el hueso de la
 * cabeza y body (la capucha) en el del pecho. tieColor: gomas y ribete; robeColor: capucha.
 */
export function buildWitchHair(style, color, tieColor, robeColor) {
  const head = new Group();
  head.name = "witchHair_" + style;
  const body = new Group();
  body.name = "witchHood";
  const builder = BUILDERS[style];
  if (!builder) {
    return { head, body };
  }
  const mat = new MeshStandardMaterial({ color, map: strandMap(), roughness: 0.75, metalness: 0, side: DoubleSide });
  const tieMat = new MeshStandardMaterial({ color: tieColor, roughness: 0.45, metalness: 0.35 });
  builder(head, mat, tieMat);
  const robeMat = new MeshStandardMaterial({ color: robeColor, roughness: 0.85, metalness: 0, side: DoubleSide });
  hood(body, robeMat, tieMat);
  return { head, body };
}

// ---------------------------------------------------------------------------
// Mago (mago.glb): el sombrero tapa la cabeza, así que el pelo sale por debajo del ala
// (y ≈ 1.3). Cabeza centrada en z ≈ 0.01, cara hacia +Z; barbilla en y ≈ 1.22, z ≈ 0.075.
// ---------------------------------------------------------------------------

export const WIZARD_HAIR_STYLES = ["short", "long", "ponytail", "bald"];
export const WIZARD_BEARDS = ["beard", "long", "shaved"];

const WIZ_Z = 0.01;

const WIZARD_BUILDERS = {
  // Melena hasta los hombros por detrás y a los lados
  long(g, mat) {
    // Por fuera de la capucha (que sobresale por la nuca hasta z ≈ -0.13)
    const profile = [
      [0.083, 1.31],
      [0.105, 1.27],
      [0.135, 1.225],
      [0.158, 1.175],
      [0.168, 1.12],
      [0.17, 1.07],
      [0.164, 1.05],
    ];
    shell(g, mat, profile, 1.3, WIZ_Z);
    fringeTips(g, mat, 0.168, 1.055, 1.3, 18, 0.05, 0.026, WIZ_Z);
  },
  // Coleta baja en la nuca que cae por la espalda
  ponytail(g, mat, tieMat) {
    const pts = [
      [0, 1.27, -0.075],
      [0, 1.235, -0.125],
      [0, 1.16, -0.158],
      [0, 1.06, -0.165],
      [0, 0.97, -0.158],
    ];
    strand(g, mat, pts, [0.03, 0.036, 0.034, 0.028, 0.01], 20);
    tie(g, tieMat, [0, 1.238, -0.118], 0.026, "y");
  },
};

// Barba larga que cae desde la barbilla sobre el pecho
function longBeard(g, mat) {
  strand(
    g,
    mat,
    [
      [0, 1.228, 0.078],
      [0, 1.17, 0.105],
      [0, 1.1, 0.115],
      [0, 1.03, 0.11],
    ],
    [0.04, 0.042, 0.03, 0.01],
    16,
  );
  for (const s of [-1, 1]) {
    strand(
      g,
      mat,
      [
        [s * 0.03, 1.235, 0.07],
        [s * 0.032, 1.18, 0.095],
        [s * 0.022, 1.12, 0.105],
      ],
      [0.026, 0.028, 0.012],
      10,
    );
  }
}

/** Piezas de pelo y barba del mago (en el hueso de la cabeza). */
export function buildWizardHair(style, beard, color, tieColor) {
  const head = new Group();
  head.name = "wizardHair_" + style + "_" + beard;
  const builder = WIZARD_BUILDERS[style];
  if (!builder && beard !== "long") {
    return head;
  }
  const mat = new MeshStandardMaterial({ color, map: strandMap(), roughness: 0.75, metalness: 0, side: DoubleSide });
  const tieMat = new MeshStandardMaterial({ color: tieColor, roughness: 0.45, metalness: 0.35 });
  builder?.(head, mat, tieMat);
  if (beard === "long") {
    longBeard(head, mat);
  }
  return head;
}
