import type { CaravanId, MarkType } from '@caravan/rules-engine';
import {
  BoxGeometry, BufferAttribute, BufferGeometry, CircleGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide, Euler, Group,
  IcosahedronGeometry, Matrix4, Mesh, MeshLambertMaterial, PlaneGeometry, Quaternion, SphereGeometry, TorusGeometry, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CARAVAN_LOOKS } from '../caravans.js';
import { sequence } from './layout.js';
import { clothTexture, dieTexture, quicksandTexture, signTexture } from './textures.js';

/** Mô hình dựng bằng khối và sơn màu đỉnh, mờ như tượng gỗ sơn tay. Xe quay mặt về +x. */
const WOOD = '#7d5734';
const WOOD_DARK = '#543720';
const WOOD_LIGHT = '#9c7348';
const BRICK = '#dcbf97';
const BRICK_LIGHT = '#efdcbb';
const BRICK_DARK = '#b98a5c';
const TEAL = '#3f8580';
const TERRACOTTA = '#b9583a';
const LEAF = '#6f9345';
const LEAF_DARK = '#4f7539';
const CLOTH = '#e6d5ae';
const SHADE = '#3a2616';

const paintMaterial = new MeshLambertMaterial({ vertexColors: true });
const paintMaterialDouble = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });

interface Place { x?: number; y?: number; z?: number; rx?: number; ry?: number; rz?: number; sx?: number; sy?: number; sz?: number }

/** Gom nhiều khối thành một lưới; mỗi mặt lệch màu nhẹ để trông như quét cọ. */
class Sculpt {
  private readonly parts: BufferGeometry[] = [];
  private readonly random: () => number;

  constructor(seed = 1) {
    this.random = sequence(seed);
  }

  add(source: BufferGeometry, color: string, place: Place = {}, vary = 0.06): this {
    const geometry = source.index === null ? source.clone() : source.toNonIndexed();
    geometry.deleteAttribute('uv');
    geometry.applyMatrix4(new Matrix4().compose(
      new Vector3(place.x ?? 0, place.y ?? 0, place.z ?? 0),
      new Quaternion().setFromEuler(new Euler(place.rx ?? 0, place.ry ?? 0, place.rz ?? 0)),
      new Vector3(place.sx ?? 1, place.sy ?? 1, place.sz ?? 1),
    ));
    const count = geometry.getAttribute('position').count;
    const colors = new Float32Array(count * 3);
    const base = new Color(color);
    for (let face = 0; face < count; face += 3) {
      const tone = 1 + (this.random() - 0.5) * 2 * vary;
      for (let corner = 0; corner < 3; corner++) colors.set([base.r * tone, base.g * tone, base.b * tone], (face + corner) * 3);
    }
    geometry.setAttribute('color', new BufferAttribute(colors, 3));
    this.parts.push(geometry);
    return this;
  }

  box(width: number, height: number, depth: number, color: string, place: Place = {}, vary = 0.04): this {
    return this.add(new BoxGeometry(width, height, depth), color, place, vary);
  }

  mesh(doubleSide = false): Mesh {
    const mesh = new Mesh(mergeGeometries(this.parts), doubleSide ? paintMaterialDouble : paintMaterial);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
}

export interface Wagon {
  readonly root: Group;
  readonly axles: readonly Mesh[];
}

const COVER_LENGTH = 0.56;
const COVER_WIDTH = 0.225;
const COVER_HEIGHT = 0.27;
const BED = 0.23;
export const WHEEL_RADIUS = 0.137;

/**
 * Hình mui của từng đoàn. `along` chạy −1…1 từ đuôi tới đầu xe, `turn` chạy 0…π từ thành này qua nóc sang thành kia.
 * Cùng một kiểu trải nên ảnh vải và dấu hiệu dùng chung cho cả năm.
 */
type CoverShape = (along: number, turn: number) => readonly [number, number, number];

const smooth = (value: number) => value * value * (3 - 2 * value);

const COVERS: Readonly<Record<CaravanId, CoverShape>> = {
  // Saffron: mui vòm cổ điển, vải võng nhẹ giữa các khung.
  saffron: (along, turn) => {
    const sag = 1 - 0.055 * Math.abs(Math.sin((along + 1) * Math.PI * 1.5));
    return [along * COVER_LENGTH / 2, Math.pow(Math.sin(turn), 0.8) * COVER_HEIGHT * sag, Math.cos(turn) * COVER_WIDTH * sag];
  },
  // Glassback: khối cắt cạnh như viên đá quý, hai đầu vát.
  glassback: (along, turn) => {
    const facet = Math.abs(turn - Math.PI / 2) < 0.6 ? 1 : Math.min(1, Math.sin(turn) / Math.sin(Math.PI / 2 - 0.6));
    const side = Math.max(-1, Math.min(1, (Math.PI / 2 - turn) / 0.98));
    return [along * (COVER_LENGTH / 2) * (1 - facet * 0.34), facet * 0.28, (Math.abs(turn - Math.PI / 2) < 0.6 ? side : Math.sign(side) * (0.61 + 0.39 * (1 - facet))) * 0.235];
  },
  // Manta: tán lụa xòe rộng như cánh cá đuối, bốn góc cong lên.
  manta: (along, turn) => {
    const side = 1 - (2 * turn) / Math.PI;
    const ridge = 1 - smooth(Math.min(1, Math.abs(side) * 1.05));
    return [along * (0.27 + 0.1 * Math.abs(side)), 0.17 + ridge * 0.14 + along * along * (0.02 + 0.1 * side * side), side * 0.33];
  },
  // Brasswing: mái vòm tròn như mái đền.
  brasswing: (along, turn) => {
    const radius = Math.sqrt(Math.max(0, 1 - along * along));
    return [along * 0.27, Math.sin(turn) * radius * 0.34, Math.cos(turn) * radius * 0.24];
  },
  // Onyx: lều chóp nhọn.
  onyx: (along, turn) => {
    const side = 1 - (2 * turn) / Math.PI;
    const rise = 1 - Math.max(Math.abs(along), Math.abs(side));
    return [along * 0.29, 0.02 + Math.pow(rise, 1.25) * 0.47, side * 0.24];
  },
};

function coverGeometry(caravan: CaravanId): BufferGeometry {
  const shape = COVERS[caravan];
  const plane = new PlaneGeometry(1, 1, 24, 16);
  const position = plane.getAttribute('position');
  for (let index = 0; index < position.count; index++) {
    position.setXYZ(index, ...shape(position.getX(index) * 2, (position.getY(index) + 0.5) * Math.PI));
  }
  // Hai mui có cạnh thì để mặt phẳng, ba mui vải thì mượt.
  const geometry = caravan === 'glassback' || caravan === 'onyx' ? plane.toNonIndexed() : plane;
  geometry.computeVertexNormals();
  return geometry;
}

/** Hàng hóa và chóp mui: thứ làm bóng dáng mỗi đoàn khác hẳn nhau khi nhìn từ xa. */
function dressWagon(caravan: CaravanId, body: Sculpt): void {
  const { accent, color } = CARAVAN_LOOKS[caravan];
  switch (caravan) {
    case 'saffron':
      for (const x of [-COVER_LENGTH / 2, COVER_LENGTH / 2]) {
        body.add(new TorusGeometry(1, 0.075, 5, 14, Math.PI), accent, { x, y: BED, ry: Math.PI / 2, sx: COVER_WIDTH, sy: COVER_HEIGHT, sz: 0.2 });
        body.add(new CircleGeometry(1, 14, 0, Math.PI), SHADE, { x: x * 0.97, y: BED, ry: Math.sign(x) * Math.PI / 2, sx: COVER_WIDTH * 0.95, sy: COVER_HEIGHT * 0.95 }, 0);
      }
      // Ba ụ gia vị ở đuôi xe.
      ([['#e0a02f', 0.12, 0.13], ['#c9502c', -0.02, 0.16], ['#8c9440', -0.14, 0.12]] as const).forEach(([spice, z, size]) => {
        body.add(new CylinderGeometry(0.056, 0.05, 0.06, 8), '#c3a577', { x: -0.335, y: BED + 0.03, z });
        body.add(new ConeGeometry(0.056, size, 8), spice, { x: -0.335, y: BED + 0.06 + size / 2, z });
      });
      break;
    case 'glassback':
      body.box(0.6, 0.05, 0.49, accent, { y: BED + 0.015 });
      // Hai bình cổ cao cắm giữa rương.
      for (const [x, size] of [[0.09, 1], [-0.1, 0.8]] as const) {
        body.add(new SphereGeometry(0.075 * size, 8, 6), '#8fc9c4', { x, y: BED + 0.31, sy: 0.9 });
        body.add(new CylinderGeometry(0.022, 0.035, 0.12 * size, 7), '#8fc9c4', { x, y: BED + 0.31 + 0.1 * size });
        body.add(new CylinderGeometry(0.034, 0.03, 0.03, 7), WOOD, { x, y: BED + 0.31 + 0.17 * size });
      }
      break;
    case 'manta':
      for (const x of [-0.24, 0.24]) for (const z of [-0.18, 0.18]) body.box(0.026, 0.24, 0.026, WOOD_DARK, { x, y: BED + 0.12, z });
      // Súc lụa xếp dưới tán.
      ([['#ecd08a', 0.12, 0.05], ['#c65a4a', -0.02, 0.05], ['#e9e1cc', -0.15, 0.05], ['#6f8fc4', 0.05, 0.14]] as const).forEach(([silk, z, y]) => {
        body.add(new CylinderGeometry(0.055, 0.055, 0.5, 9), silk, { y: BED + y, z, rz: Math.PI / 2 });
      });
      body.add(new ConeGeometry(0.02, 0.2, 5), accent, { x: -0.42, y: BED + 0.19, rz: 1.25 });
      break;
    case 'brasswing':
      body.add(new CylinderGeometry(0.275, 0.29, 0.05, 18), accent, { y: BED + 0.02, sz: 0.9 });
      body.add(new CylinderGeometry(0.02, 0.05, 0.07, 8), accent, { y: BED + 0.36 });
      body.add(new SphereGeometry(0.045, 8, 6), accent, { y: BED + 0.43 });
      // Đôi cánh đồng gắn hai bên.
      for (const side of [-1, 1]) for (const [index, length] of [0.24, 0.19, 0.14].entries()) {
        body.box(length, 0.05, 0.02, '#c98f34', { x: -0.16 - index * 0.02, y: BED + 0.2 - index * 0.055, z: side * (0.245 + index * 0.008), rz: -0.42 });
      }
      break;
    case 'onyx':
      body.box(0.62, 0.035, 0.5, accent, { y: BED + 0.012 });
      body.box(0.02, 0.09, 0.02, WOOD_DARK, { y: BED + 0.5 });
      // Trăng khuyết trên chóp.
      body.add(new TorusGeometry(0.07, 0.022, 6, 14, Math.PI * 1.35), '#f0d7a0', { y: BED + 0.6, rz: -0.35 });
      for (const z of [-0.12, 0.12]) body.add(new SphereGeometry(0.035, 7, 5), color, { x: 0.33, y: BED + 0.03, z });
      break;
  }
}

/** Xe gỗ ngắn và chắc để năm xe xếp hàng vừa một ô; phần trên mỗi đoàn một dáng. */
export function createWagon(caravan: CaravanId): Wagon {
  const look = CARAVAN_LOOKS[caravan];
  const root = new Group();
  const body = new Sculpt(look.name.charCodeAt(1));
  body.box(0.7, 0.05, 0.46, WOOD, { y: BED - 0.035 });
  for (const z of [-0.232, 0.232]) body.box(0.72, 0.075, 0.022, WOOD_LIGHT, { y: BED - 0.01, z });
  for (const x of [-0.21, 0.21]) body.box(0.04, 0.05, 0.54, WOOD_DARK, { x, y: 0.137 });
  for (const z of [-0.09, 0.09]) body.box(0.12, 0.028, 0.028, WOOD_DARK, { x: 0.4, y: BED - 0.05, z, rz: -0.18 });
  body.box(0.03, 0.03, 0.24, WOOD_DARK, { x: 0.455, y: BED - 0.06 });
  dressWagon(caravan, body);
  const cover = new Mesh(coverGeometry(caravan), new MeshLambertMaterial({ map: clothTexture(caravan), side: DoubleSide }));
  cover.position.y = BED;
  cover.castShadow = cover.receiveShadow = true;
  const axles = [-0.21, 0.21].map((x) => {
    const wheels = new Sculpt(4);
    for (const z of [-0.285, 0.285]) {
      wheels.add(new TorusGeometry(0.112, 0.027, 6, 16), look.color, { z });
      for (const turn of [0, 1, 2]) wheels.box(0.21, 0.026, 0.02, WOOD_LIGHT, { z, rz: (turn * Math.PI) / 3 });
      wheels.add(new CylinderGeometry(0.036, 0.036, 0.055, 8), look.accent, { z, rx: Math.PI / 2 });
    }
    const mesh = wheels.mesh();
    mesh.position.set(x, WHEEL_RADIUS, 0);
    return mesh;
  });
  root.add(body.mesh(), cover, ...axles);
  return { root, axles };
}

/** Xúc xắc gỗ: mặt `value` ngửa lên khi không xoay. Chỉ có 1, 2, 3 nên mỗi số hiện hai mặt. */
export function createDie(): { readonly root: Mesh; show(value: number): void } {
  const faces = [1, 2, 3].map((value) => new MeshLambertMaterial({ map: dieTexture(value) }));
  const root = new Mesh(new BoxGeometry(1, 1, 1), Array.from({ length: 6 }, () => faces[0]!));
  root.castShadow = true;
  return {
    root,
    show(value) {
      const top = faces[value - 1]!;
      const [front, side] = faces.filter((face) => face !== top) as [MeshLambertMaterial, MeshLambertMaterial];
      // Thứ tự mặt của BoxGeometry: +x, −x, +y, −y, +z, −z.
      root.material = [side, side, top, top, front, front];
    },
  };
}

export function createPalm(seed: number, height = 1): Mesh {
  const random = sequence(seed);
  const palm = new Sculpt(seed);
  const lean = (random() - 0.5) * 0.35;
  const segments = 7;
  for (let index = 0; index < segments; index++) {
    const t = index / segments;
    palm.add(new CylinderGeometry(0.045 - t * 0.014, 0.056 - t * 0.014, height / segments + 0.02, 6), index % 2 === 0 ? '#8a6540' : '#785534', { x: lean * t * t * height, y: (t + 0.5 / segments) * height, rz: -lean * t * 1.4 });
  }
  const top = { x: lean * height, y: height };
  const leaves = 9;
  for (let index = 0; index < leaves; index++) {
    const turn = (index / leaves) * Math.PI * 2 + random() * 0.4;
    const length = height * 0.2 + 0.32 + random() * 0.1;
    const leaf = new PlaneGeometry(length, 0.17, 5, 2);
    const position = leaf.getAttribute('position');
    for (let corner = 0; corner < position.count; corner++) {
      const t = position.getX(corner) / length + 0.5;
      const side = position.getY(corner);
      const width = Math.sin(Math.min(1, t * 1.15 + 0.12) * Math.PI) * 1.05;
      position.setXYZ(corner, t * length, Math.sin(t * 2.5) * 0.13 - t * t * 0.3 - Math.abs(side) * 0.45, side * width);
    }
    leaf.computeVertexNormals();
    palm.add(leaf, index % 2 === 0 ? LEAF : LEAF_DARK, { ...top, ry: turn }, 0.12);
  }
  for (const [x, z] of [[0.05, 0.03], [-0.04, 0.05], [0, -0.05]] as const) palm.add(new SphereGeometry(0.035, 6, 4), '#8b4c22', { x: top.x + x, y: top.y - 0.05, z });
  return palm.mesh(true);
}

export function createRocks(seed: number, size = 1): Mesh {
  const random = sequence(seed);
  const rocks = new Sculpt(seed);
  const tones = ['#b58a5c', '#a37849', '#c29a6b'];
  for (let index = 0; index < 3 + Math.floor(random() * 3); index++) {
    const radius = (0.06 + random() * 0.15) * size;
    rocks.add(new IcosahedronGeometry(radius, 0), tones[index % 3]!, {
      x: (random() - 0.5) * 0.5 * size, z: (random() - 0.5) * 0.35 * size, y: radius * 0.4, ry: random() * 6, rx: random(), sy: 0.75,
    }, 0.1);
  }
  return rocks.mesh();
}

export function createGrass(seed: number): Mesh {
  const random = sequence(seed);
  const tuft = new Sculpt(seed);
  for (let index = 0; index < 9; index++) {
    tuft.add(new ConeGeometry(0.016, 0.14 + random() * 0.1, 3), index % 3 === 0 ? '#a08a48' : '#7d8145', {
      x: (random() - 0.5) * 0.16, z: (random() - 0.5) * 0.12, y: 0.07, rz: (random() - 0.5) * 0.9, rx: (random() - 0.5) * 0.7,
    }, 0.1);
  }
  return tuft.mesh();
}

/** Sạp chợ mái vải sọc, bày bao gia vị và vò gốm. */
export function createStall(stripe: string, seed: number): Mesh {
  const stall = new Sculpt(seed);
  for (const x of [-0.36, 0.36]) {
    stall.box(0.035, 0.62, 0.035, WOOD_DARK, { x, y: 0.31, z: -0.2 });
    stall.box(0.035, 0.5, 0.035, WOOD_DARK, { x, y: 0.25, z: 0.22 });
  }
  const strips = 8;
  for (let index = 0; index < strips; index++) {
    const x = (index - (strips - 1) / 2) * 0.108;
    const color = index % 2 === 0 ? stripe : CLOTH;
    stall.box(0.108, 0.018, 0.54, color, { x, y: 0.575, z: 0, rx: 0.26 });
    stall.box(0.108, 0.075, 0.012, color, { x, y: 0.47, z: 0.27 });
  }
  stall.box(0.72, 0.2, 0.2, WOOD, { y: 0.1, z: 0.12 }).box(0.76, 0.025, 0.25, WOOD_LIGHT, { y: 0.21, z: 0.12 });
  ['#b5452a', '#d19a35', '#7c8a3c', '#8c5a34'].forEach((spice, index) => {
    const x = -0.27 + index * 0.18;
    stall.add(new CylinderGeometry(0.06, 0.07, 0.06, 8), '#c3a577', { x, y: 0.25, z: 0.12 });
    stall.add(new ConeGeometry(0.052, 0.06, 8), spice, { x, y: 0.31, z: 0.12 });
  });
  return stall.mesh();
}

export function createPots(seed: number): Mesh {
  const random = sequence(seed);
  const pots = new Sculpt(seed);
  for (const [x, z, size] of [[0, 0, 1], [0.17, 0.06, 0.75], [-0.14, 0.1, 0.65]] as const) {
    const clay = ['#a8623a', '#94532f', '#b87848'][Math.floor(random() * 3)]!;
    pots.add(new SphereGeometry(0.09 * size, 9, 7), clay, { x, y: 0.085 * size, z, sy: 1.05 });
    pots.add(new CylinderGeometry(0.05 * size, 0.036 * size, 0.06 * size, 9), clay, { x, y: 0.19 * size, z });
    pots.add(new CylinderGeometry(0.038 * size, 0.038 * size, 0.004, 9), SHADE, { x, y: 0.222 * size, z }, 0);
  }
  return pots.mesh();
}

/** Nhà gạch bùn mái bằng, có dầm gỗ ló ra. */
export function createHouse(seed: number, dome = false): Mesh {
  const random = sequence(seed);
  const house = new Sculpt(seed);
  const width = 0.75 + random() * 0.25;
  const height = 0.45 + random() * 0.18;
  house.box(width, height, 0.62, BRICK, { y: height / 2 }, 0.03);
  for (const [w, d, x, z] of [[width + 0.04, 0.05, 0, 0.3], [width + 0.04, 0.05, 0, -0.3], [0.05, 0.6, width / 2, 0], [0.05, 0.6, -width / 2, 0]] as const) house.box(w, 0.08, d, BRICK_LIGHT, { x, y: height + 0.03, z });
  house.box(0.16, 0.27, 0.02, random() < 0.5 ? TEAL : TERRACOTTA, { x: -width * 0.18, y: 0.135, z: 0.312 }, 0.03);
  house.box(0.2, 0.025, 0.04, WOOD_DARK, { x: -width * 0.18, y: 0.285, z: 0.32 });
  house.box(0.1, 0.1, 0.02, SHADE, { x: width * 0.26, y: height * 0.62, z: 0.312 }, 0);
  for (let index = 0; index < 4; index++) house.add(new CylinderGeometry(0.016, 0.016, 0.1, 5), WOOD_DARK, { x: (index - 1.5) * width * 0.24, y: height - 0.06, z: 0.34, rx: Math.PI / 2 });
  if (dome) house.add(new SphereGeometry(0.25, 12, 7, 0, Math.PI * 2, 0, Math.PI / 2), TEAL, { y: height, sy: 0.95 }, 0.03).add(new SphereGeometry(0.03, 7, 5), '#e0b45c', { y: height + 0.26 });
  return house.mesh();
}

/** Lều du mục vải nâu căng trên hai cột. */
export function createTent(seed: number, color: string): Mesh {
  const tent = new Sculpt(seed);
  for (const side of [-1, 1]) {
    for (let index = 0; index < 5; index++) tent.box(0.18, 0.016, 0.5, index % 2 === 0 ? color : CLOTH, { x: (index - 2) * 0.18, y: 0.25, z: side * 0.2, rx: side * 0.82 });
  }
  for (const x of [-0.43, 0.43]) tent.box(0.03, 0.5, 0.03, WOOD_DARK, { x, y: 0.25 });
  for (const x of [-0.44, 0.44]) for (const z of [-0.5, 0.5]) tent.box(0.012, 0.012, 0.2, '#cdb27e', { x, y: 0.04, z, rx: z > 0 ? 0.5 : -0.5 });
  tent.box(0.5, 0.012, 0.3, '#8f3a28', { x: 0.1, y: 0.008, z: 0.02 });
  return tent.mesh();
}

/** Lạc đà nằm nghỉ. */
export function createCamel(seed: number): Mesh {
  const camel = new Sculpt(seed);
  const hide = '#b5854f';
  camel.add(new SphereGeometry(0.17, 9, 7), hide, { y: 0.14, sx: 1.35, sy: 0.75, sz: 0.8 });
  camel.add(new SphereGeometry(0.09, 8, 6), '#a67643', { y: 0.27, sx: 1.1 });
  camel.add(new CylinderGeometry(0.036, 0.055, 0.28, 7), hide, { x: 0.26, y: 0.25, rz: -0.5 });
  camel.add(new SphereGeometry(0.055, 7, 6), hide, { x: 0.36, y: 0.385, sx: 1.5, sy: 0.85, rz: -0.15 });
  for (const z of [-0.1, 0.1]) camel.box(0.2, 0.05, 0.05, '#9b6f3f', { x: 0.14, y: 0.025, z }).box(0.16, 0.05, 0.05, '#9b6f3f', { x: -0.16, y: 0.025, z });
  camel.box(0.17, 0.015, 0.29, '#8f3a28', { x: 0, y: 0.235, sx: 1 }).box(0.17, 0.14, 0.012, '#8f3a28', { y: 0.17, z: 0.142 });
  return camel.mesh();
}

export interface Gate {
  readonly root: Group;
  readonly flags: readonly Mesh[];
}

/** Cổng thành gạch bùn ở đích; xe đi vào theo +x. */
export function createGate(): Gate {
  const gate = new Sculpt(21);
  for (const z of [-0.74, 0.74]) {
    gate.add(new CylinderGeometry(0.2, 0.27, 1.12, 8), BRICK, { y: 0.56, z }, 0.035);
    gate.add(new CylinderGeometry(0.245, 0.22, 0.1, 8), BRICK_LIGHT, { y: 1.15, z }, 0.03);
    for (let index = 0; index < 8; index++) gate.box(0.09, 0.11, 0.07, BRICK_LIGHT, { x: Math.cos(index * Math.PI / 4) * 0.2, y: 1.25, z: z + Math.sin(index * Math.PI / 4) * 0.2, ry: -index * Math.PI / 4 });
    gate.box(0.05, 0.16, 0.05, SHADE, { x: -0.22, y: 0.78, z }, 0);
    gate.add(new CylinderGeometry(0.012, 0.012, 0.5, 5), WOOD_DARK, { y: 1.5, z });
  }
  gate.box(0.26, 0.24, 1.1, BRICK, { y: 0.98 }, 0.03).box(0.3, 0.05, 1.12, BRICK_LIGHT, { y: 1.12 });
  for (let index = 0; index < 5; index++) gate.box(0.26, 0.09, 0.11, BRICK_LIGHT, { y: 1.18, z: (index - 2) * 0.21 });
  // Thảm treo trên cổng.
  gate.box(0.02, 0.2, 0.5, '#9a3a26', { x: -0.145, y: 0.97 }).box(0.022, 0.03, 0.5, '#e0b45c', { x: -0.147, y: 0.9 });
  for (const z of [-1.2, 1.2]) gate.box(0.2, 0.5, 0.62, BRICK_DARK, { y: 0.25, z }, 0.03).box(0.24, 0.05, 0.62, BRICK, { y: 0.51, z });
  const root = new Group();
  root.add(gate.mesh());
  const flags = [-0.74, 0.74].map((z) => {
    const cloth = new PlaneGeometry(0.34, 0.17, 4, 1);
    cloth.translate(0.17, 0, 0);
    const flag = new Sculpt(8).add(cloth, '#a63b27', {}, 0.08).mesh(true);
    flag.position.set(0, 1.65, z);
    root.add(flag);
    return flag;
  });
  return { root, flags };
}

/** Vũng nước có bờ đá; nước mờ, không soi gương. */
export function createPond(seed: number): Group {
  const random = sequence(seed);
  const group = new Group();
  const bank = new Sculpt(seed);
  bank.add(new CylinderGeometry(0.52, 0.6, 0.03, 18), '#9a7a48', { y: 0.012, sz: 0.62 });
  bank.add(new CylinderGeometry(0.45, 0.45, 0.034, 18), '#4d8580', { y: 0.014, sz: 0.6 }, 0.015);
  bank.add(new CylinderGeometry(0.3, 0.3, 0.036, 16), '#3c736f', { x: 0.03, y: 0.0145, sz: 0.55 }, 0.015);
  for (let index = 0; index < 16; index++) {
    const turn = (index / 16) * Math.PI * 2;
    bank.add(new IcosahedronGeometry(0.04 + random() * 0.04, 0), '#b08a5c', { x: Math.cos(turn) * 0.52, z: Math.sin(turn) * 0.33, y: 0.02, ry: random() * 6, sy: 0.7 }, 0.12);
  }
  group.add(bank.mesh());
  return group;
}

/** Dấu đường dựng trên ô: ốc đảo có cây và nước, ảo ảnh là vũng cát lún với bánh xe gãy. Cả hai có biển gỗ. */
export function createMark(mark: MarkType): Group {
  const group = new Group();
  if (mark === 'oasis') {
    const pond = createPond(31);
    pond.scale.setScalar(0.72);
    pond.position.set(0, 0, -0.16);
    const palm = createPalm(17, 0.5);
    palm.position.set(-0.3, 0, -0.36);
    palm.scale.setScalar(0.8);
    group.add(pond, palm);
    for (const [x, z, seed] of [[0.3, -0.34, 3], [-0.36, 0, 5]] as const) {
      const grass = createGrass(seed);
      grass.position.set(x, 0, z);
      group.add(grass);
    }
  } else {
    const pit = new Mesh(new PlaneGeometry(0.98, 0.98), new MeshLambertMaterial({ map: quicksandTexture(), transparent: true, depthWrite: false }));
    pit.rotation.x = -Math.PI / 2;
    pit.position.y = 0.006;
    pit.receiveShadow = true;
    const wreck = new Sculpt(6);
    wreck.add(new TorusGeometry(0.13, 0.024, 5, 12, 4.4), WOOD_DARK, { x: -0.24, y: 0.07, z: -0.24, ry: 0.5, rx: -0.35 });
    wreck.box(0.24, 0.022, 0.022, WOOD_LIGHT, { x: -0.24, y: 0.07, z: -0.24, ry: 0.5, rz: 0.6 });
    wreck.box(0.34, 0.03, 0.05, WOOD, { x: 0.16, y: 0.05, z: -0.3, ry: 0.4, rz: 0.35 });
    group.add(pit, wreck.mesh());
  }
  const post = new Sculpt(9).box(0.035, 0.32, 0.035, WOOD_DARK, { y: 0.16 }).mesh();
  const board = new Mesh(new BoxGeometry(0.34, 0.225, 0.03), new MeshLambertMaterial({ map: signTexture(mark) }));
  board.position.set(0, 0.36, 0.02);
  board.castShadow = true;
  const sign = new Group();
  sign.add(post, board);
  sign.position.set(0.3, 0, 0.36);
  sign.rotation.x = -0.45;
  group.add(sign);
  return group;
}
