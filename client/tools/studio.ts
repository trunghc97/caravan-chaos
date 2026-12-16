import '@fontsource-variable/baloo-2';
import type { CaravanId } from '@caravan/rules-engine';
import {
  CanvasTexture, DirectionalLight, Fog, HemisphereLight, Mesh, MeshLambertMaterial, type Object3D, PCFShadowMap, PerspectiveCamera,
  PlaneGeometry, Scene, SRGBColorSpace, Vector3, WebGLRenderer,
} from 'three';
import { createCamel, createWagon, createGate, createHouse, createPalm, createPots, createRocks, createStall, createTent } from '../src/board3d/models.js';
import { sandTexture } from '../src/board3d/textures.js';

type Triple = readonly [number, number, number];
interface Parked { caravan: CaravanId; x: number; z: number; yaw: number; size?: number }
interface Shot {
  width: number; height: number;
  eye: Triple; look: Triple; fov: number;
  haze: readonly [number, number];
  wagons: readonly Parked[];
  props: readonly (readonly [Object3D, number, number, number?, number?])[];
  flat?: number;
}

const dune = (x: number, z: number, flat: number) => {
  const away = Math.max(0, Math.min(1, (Math.hypot(x * 0.8, z) - flat) / 7));
  return away * (Math.abs(Math.sin(x * 0.21 + Math.sin(z * 0.16) * 1.4)) * 1.7 + Math.sin(z * 0.23 + x * 0.1) * 0.7);
};

/** Trời chiều vẽ bằng chuyển màu và mặt trời phẳng, cùng kiểu màu mờ của sa bàn. */
function sky(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const g = canvas.getContext('2d')!;
  const fade = g.createLinearGradient(0, 0, 0, 1024);
  for (const [stop, color] of [[0, '#3f7f8c'], [0.35, '#8fb3a4'], [0.62, '#efcf93'], [1, '#eab574']] as const) fade.addColorStop(stop, color);
  g.fillStyle = fade;
  g.fillRect(0, 0, 1024, 1024);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

function shoot(shot: Shot): HTMLCanvasElement {
  const renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(shot.width, shot.height, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene();
  scene.background = sky();
  scene.fog = new Fog('#ecc68a', ...shot.haze);
  const sun = new DirectionalLight('#ffe9c4', 3.1);
  const focus = new Vector3(...shot.look);
  sun.position.copy(focus).add(new Vector3(-9, 13, 8));
  sun.target.position.copy(focus);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 50 });
  scene.add(new HemisphereLight('#fff1d8', '#a87c4c', 1.55), sun, sun.target);

  const flat = shot.flat ?? 5;
  const geometry = new PlaneGeometry(120, 120, 240, 240).rotateX(-Math.PI / 2);
  const position = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  for (let index = 0; index < position.count; index++) {
    const x = position.getX(index);
    const z = position.getZ(index);
    position.setY(index, dune(x, z, flat));
    uv.setXY(index, x / 4.5, z / 4.5);
  }
  geometry.computeVertexNormals();
  const ground = new Mesh(geometry, new MeshLambertMaterial({ map: sandTexture() }));
  ground.receiveShadow = true;
  scene.add(ground);

  for (const [object, x, z, yaw = 0, scale = 1] of shot.props) {
    object.position.set(x, dune(x, z, flat), z);
    object.rotation.y = yaw;
    object.scale.setScalar(scale);
    scene.add(object);
  }
  for (const { caravan, x, z, yaw, size = 1 } of shot.wagons) {
    const { root } = createWagon(caravan);
    root.position.set(x, dune(x, z, flat), z);
    root.rotation.y = yaw;
    root.scale.setScalar(size);
    scene.add(root);
  }
  const camera = new PerspectiveCamera(shot.fov, shot.width / shot.height, 0.1, 200);
  camera.position.set(...shot.eye);
  camera.lookAt(focus);
  renderer.render(scene, camera);
  const copy = document.createElement('canvas');
  copy.width = shot.width;
  copy.height = shot.height;
  copy.getContext('2d')!.drawImage(renderer.domElement, 0, 0);
  renderer.dispose();
  renderer.forceContextLoss();
  return copy;
}

const gate = () => createGate().root;

const background = (): Shot => ({
  width: 1920, height: 1080, eye: [-0.6, 2.5, 8.2], look: [0.2, 0.95, 0], fov: 33, haze: [14, 60],
  wagons: [
    { caravan: 'saffron', x: 2, z: 1.7, yaw: 0.3, size: 1.5 },
    { caravan: 'manta', x: 0.65, z: 2.5, yaw: 0.24, size: 1.5 },
    { caravan: 'brasswing', x: -0.45, z: 1.2, yaw: 0.24, size: 1.5 },
    { caravan: 'onyx', x: -1.2, z: 2.8, yaw: 0.16, size: 1.5 },
    { caravan: 'glassback', x: -2.35, z: 1.6, yaw: 0.2, size: 1.5 },
  ],
  props: [
    [gate(), 4, -1.9, 0.9, 1.5], [createHouse(12, true), 1.4, -3, 0.2, 1.6], [createHouse(15), -0.8, -4.2, -0.2, 1.7], [createHouse(16), -3.6, -4, 0.3, 1.5],
    [createStall('#a63d2b', 3), -4.5, 0, 0.5, 1.4], [createStall('#3f6f7c', 5), -2, -1.4, 0.2, 1.4], [createTent(7, '#7c4a2c'), 0.6, -1.3, -0.3, 1.3],
    [createPalm(51, 1.5), -5.3, -2, 0, 1.2], [createPalm(58, 1.3), 2.4, -2.2, 1, 1.2], [createPalm(61, 1.2), -2.9, -2.6, 2, 1.2],
    [createCamel(9), 2.9, 0.4, 2.7, 1.3], [createCamel(10), 4, 1.1, 2.9, 1.3], [createPots(17), -3.2, 2.3, 0, 1.3], [createRocks(63, 1.2), 1.5, 3.9, 0, 1.2], [createRocks(64, 1.2), -2.2, 4.1, 0, 1],
  ],
});

const poster = (): Shot => ({
  width: 1080, height: 1920, eye: [-0.5, 3, 9.4], look: [0.1, 1.05, 0], fov: 41, haze: [14, 60],
  wagons: [
    { caravan: 'saffron', x: 1, z: 0.9, yaw: 0.85, size: 1.7 },
    { caravan: 'manta', x: -0.45, z: 1.2, yaw: 0.7, size: 1.7 },
    { caravan: 'brasswing', x: 0.6, z: 2.6, yaw: 0.65, size: 1.7 },
    { caravan: 'onyx', x: -0.8, z: 3, yaw: 0.5, size: 1.7 },
  ],
  props: [
    [gate(), 1.3, -2, 1.1, 1.5], [createHouse(12, true), -1.1, -3.4, 0.2, 1.6], [createHouse(15), -2.7, -2.6, -0.2, 1.5],
    [createStall('#a63d2b', 3), -1.9, 0.2, 0.5, 1.3], [createPalm(51, 1.6), -2.6, -1, 0, 1.1], [createPalm(58, 1.5), 2.5, 0, 1, 1.1],
    [createPots(17), 1.3, 4.6, 0, 1], [createRocks(63, 1.2), -1.4, 5, 0, 0.9], [createRocks(64, 1), 0.2, 0.6, 0, 1.1],
  ],
});

function titled(art: HTMLCanvasElement): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = art.width;
  canvas.height = art.height;
  const g = canvas.getContext('2d')!;
  g.drawImage(art, 0, 0);
  g.textAlign = 'center';
  g.lineJoin = 'round';
  const write = (text: string, y: number, size: number, fill: string, edge: number) => {
    g.font = `800 ${size}px 'Baloo 2 Variable'`;
    g.strokeStyle = '#3a2313';
    g.lineWidth = edge;
    g.strokeText(text, canvas.width / 2, y);
    g.fillStyle = fill;
    g.fillText(text, canvas.width / 2, y);
  };
  write('Caravan', 270, 210, '#f7e7c4', 34);
  write('Chaos', 440, 210, '#f0b440', 34);
  write('Đua lữ hành. Đặt cược.', 1760, 68, '#f7e7c4', 18);
  write('Lật kèo phiên chợ.', 1845, 68, '#f7e7c4', 18);
  return canvas;
}

async function save(name: string, canvas: HTMLCanvasElement) {
  const blob = await new Promise<Blob>((done) => canvas.toBlob((result) => done(result!), 'image/png'));
  const response = await fetch(`/save/${name}`, { method: 'POST', body: blob });
  if (!response.ok) throw new Error(`${name}: ${response.status}`);
  const image = new Image();
  image.src = URL.createObjectURL(blob);
  document.body.append(image);
}

await document.fonts.load("800 64px 'Baloo 2 Variable'", 'CaravanĐặtLậtợ');
await save('caravan-chaos-background-1920x1080.png', shoot(background()));
const art = shoot(poster());
await save('caravan-chaos-poster-art-1080x1920.png', art);
await save('caravan-chaos-poster-ad-1080x1920.png', titled(art));
document.querySelector('#status')!.textContent = 'Xong. Ảnh nằm ở marketing/mvp1/.';
