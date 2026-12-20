/**
 * Modelos 3D del escenario generados con Tripo AI (como la maga): árbol, arbusto, muro y pilar.
 * Van optimizados para móvil (pocos triángulos y textura de 512 px) e incrustados en el HTML.
 *
 * Cada modelo se deja con la base en y = 0, centrado y con 1 unidad de alto, para escalarlo fácil.
 * Se dibujan con InstancedMesh y el color de cada instancia:
 *  - "leaf": solo las zonas verdes de la textura toman el color del tema (copas rosas, otoñales,
 *    nevadas...); el tronco, las flores y la piedra conservan su color pintado.
 *  - "stone": la piedra se tiñe suavemente con el color de los muros del tema.
 * Si un modelo no carga, el escenario usa las formas generadas por código (decor.js, props.js).
 */
import { Box3, Color, MeshLambertMaterial, TextureLoader, Vector3 } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
// Todos los .glb de assets/models/env, por nombre de archivo (tree, bush, wall, pillar)
const FILES = import.meta.glob("../assets/models/env/*.glb", { query: "?url", import: "default", eager: true });
const URLS = Object.fromEntries(
  Object.entries(FILES).map(([path, url]) => [path.split("/").pop().replace(".glb", ""), url]),
);
const MODES = { tree: "leaf", bush: "leaf", wall: "stone", pillar: "stone", floor: "stone" };

const models = {};

/** { geometry, map, size } de un modelo cargado, o null. size: ancho/fondo relativos al alto (1). */
export const envModel = (key) => models[key] ?? null;

// Igual que en core/models.js: los data: URL se decodifican a mano, sin fetch()
async function bufferFromUrl(url) {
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
  return res.arrayBuffer();
}

export async function loadEnvModels() {
  const loader = new GLTFLoader();
  loader.register((parser) => {
    parser.textureLoader = new TextureLoader(parser.options.manager);
    return { name: "force_image_textures" };
  });
  await Promise.all(
    Object.entries(URLS).map(async ([key, url]) => {
      try {
        const gltf = await loader.parseAsync(await bufferFromUrl(url), "");
        let mesh = null;
        gltf.scene.traverse((o) => {
          if (o.isMesh && !mesh) {
            mesh = o;
          }
        });
        if (!mesh) {
          return;
        }
        mesh.updateWorldMatrix(true, false);
        const geometry = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
        // Base en el suelo, centrado y con alto 1
        const box = new Box3().setFromBufferAttribute(geometry.getAttribute("position"));
        const size = box.getSize(new Vector3());
        geometry.translate(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
        geometry.scale(1 / size.y, 1 / size.y, 1 / size.y);
        if (!geometry.getAttribute("normal")) {
          geometry.computeVertexNormals();
        }
        const map = mesh.material.map;
        models[key] = {
          geometry,
          map,
          size: { x: size.x / size.y, z: size.z / size.y },
          mode: MODES[key],
        };
      } catch (err) {
        console.warn(`Sin modelo de escenario ${key}`, err);
      }
    }),
  );
}

/**
 * Material para un modelo del escenario: su textura pintada, recolor según el modo y un
 * leve brillo cálido en los bordes (como los materiales pintados de painted.js).
 * Comparte textura y geometría entre niveles (no se liberan al cambiar de nivel).
 */
export function envMaterial(key, rim = 0.3) {
  const model = models[key];
  const mat = new MeshLambertMaterial({ map: model.map });
  mat.userData.keepMap = true;
  const rimColor = new Color(0xfff2d0).multiplyScalar(rim);
  const leaf = model.mode === "leaf";
  // En el árbol simplificado algunas hojas caen sobre texels de corteza: por encima
  // del tronco todo se trata como copa.
  const canopy = key === "tree" ? 0.42 : 2.0;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRim = { value: rimColor };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying float vLocalY;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvLocalY = position.y;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uRim;\nvarying float vLocalY;")
      .replace(
        "#include <color_fragment>",
        leaf
          ? `#if defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )
              // Solo las hojas (verde dominante) toman el color de la instancia
              float leafMask = smoothstep(0.015, 0.09, diffuseColor.g - max(diffuseColor.r, diffuseColor.b));
              leafMask = max(leafMask, smoothstep(${canopy.toFixed(2)}, ${(canopy + 0.08).toFixed(2)}, vLocalY));
              float lum = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
              diffuseColor.rgb = mix(diffuseColor.rgb, lum * vColor * 2.3, leafMask);
            #endif`
          : `#if defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )
              // La piedra de Tripo sale muy anaranjada: se apaga un poco y se tiñe con el color del muro
              float stoneLum = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
              vec3 stone = mix(vec3(stoneLum), diffuseColor.rgb, ${key === "floor" ? "0.25" : "0.45"});
              vec3 tinted = stone * vColor * ${key === "floor" ? "2.2" : "1.35"};
              // El musgo de las juntas (verde dominante) se queda verde
              float mossMask = ${key === "floor" ? "smoothstep(0.02, 0.1, diffuseColor.g - max(diffuseColor.r, diffuseColor.b))" : "0.0"};
              diffuseColor.rgb = mix(tinted, diffuseColor.rgb * 0.9, mossMask);
            #endif`,
      )
      .replace(
        "#include <opaque_fragment>",
        `float rimF = 1.0 - max(dot(normalize(vViewPosition), normal), 0.0);
        outgoingLight += uRim * pow(rimF, 2.5) * diffuseColor.rgb * 2.0;
        // Oclusión: la base de muros, pilares y arbustos queda en penumbra
        outgoingLight *= mix(${key === "floor" ? "1.0" : "0.5"}, 1.0, smoothstep(0.0, ${key === "tree" ? "0.3" : "0.55"}, vLocalY));
        #include <opaque_fragment>`,
      );
  };
  mat.customProgramCacheKey = () => `env-${key}-${rim}`;
  return mat;
}

/** Las geometrías de los modelos se comparten entre niveles. */
export const isEnvGeometry = (g) => Object.values(models).some((m) => m.geometry === g);
