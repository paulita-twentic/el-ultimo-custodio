/**
 * Sombras de contacto "pintadas": manchas oscuras y suaves bajo arbustos, árboles y rocas,
 * algo desplazadas hacia donde cae la sombra del sol. Son baratas (una malla instanciada) y
 * se ven siempre, también en móviles que han tenido que apagar las sombras reales.
 * También: charcos de luz aditivos bajo cada fuente de brillo (antorchas, cristales, gemas).
 */
import { AdditiveBlending, CanvasTexture, Color, InstancedMesh, MeshBasicMaterial, Object3D, PlaneGeometry } from "three";

let blobTex = null;
let lightTex = null;

function radial(inner, outer) {
  const S = 64;
  const cv = document.createElement("canvas");
  cv.width = cv.height = S;
  const ctx = cv.getContext("2d");
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, inner);
  g.addColorStop(0.55, outer);
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  return new CanvasTexture(cv);
}

const dummy = new Object3D();

/** items: [{ x, z, r }] (r = radio de la copa o de la roca, en unidades del mundo). */
export function addBlobShadows(group, items, opacity = 0.42) {
  if (!items.length) {
    return;
  }
  blobTex ??= radial("rgba(255,255,255,1)", "rgba(255,255,255,.6)");
  const mat = new MeshBasicMaterial({ color: 0x0c1408, alphaMap: blobTex, transparent: true, opacity, depthWrite: false });
  mat.userData.keepMap = true;
  const mesh = new InstancedMesh(new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), mat, items.length);
  items.forEach((it, k) => {
    // El sol viene de +x +z: la sombra se alarga hacia -x -z
    dummy.position.set(it.x - it.r * 0.25, it.y ?? 0.1, it.z - it.r * 0.2);
    dummy.rotation.set(0, 0.7, 0);
    dummy.scale.set(it.r * 1.35, 1, it.r * 1.05);
    dummy.updateMatrix();
    mesh.setMatrixAt(k, dummy.matrix);
  });
  mesh.renderOrder = 1;
  mesh.frustumCulled = false;
  group.add(mesh);
}

/** Charcos de luz sobre el suelo bajo cada brillo: items [{ x, z }], color del tema. */
export function addLightPools(group, items, color, radius = 2.6, strength = 0.45) {
  if (!items.length) {
    return;
  }
  lightTex ??= radial("rgba(255,255,255,1)", "rgba(255,255,255,.35)");
  const mat = new MeshBasicMaterial({
    color: new Color(color).multiplyScalar(strength),
    map: lightTex,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  mat.userData.keepMap = true;
  const mesh = new InstancedMesh(new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), mat, items.length);
  items.forEach((it, k) => {
    dummy.position.set(it.x, 0.11, it.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(radius, 1, radius);
    dummy.updateMatrix();
    mesh.setMatrixAt(k, dummy.matrix);
  });
  mesh.renderOrder = 2;
  mesh.frustumCulled = false;
  group.add(mesh);
}
