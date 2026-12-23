import { CARAVANS, RULES, type CaravanId, type MarkType, type RouteMark, type Spaces } from '@caravan/rules-engine';
import {
  BoxGeometry, CatmullRomCurve3, DirectionalLight, Fog, Group, HemisphereLight, Mesh, MeshBasicMaterial, MeshLambertMaterial, type Object3D,
  PCFShadowMap, PerspectiveCamera, PlaneGeometry, Scene, Sprite, SpriteMaterial, Vector2, Vector3, WebGLRenderer, type Material, type Texture,
} from 'three';
import { distanceToRoad, layout, parking, ROW_LENGTHS, sequence, type Point } from './layout.js';
import {
  createCamel, createDie, createGate, createGrass, createHouse, createMark, createPalm, createPond, createPots, createRocks, createStall, createTent,
  createWagon, WHEEL_RADIUS, type Wagon,
} from './models.js';
import { dustTexture, outlineTexture, pointerTexture, rankTexture, roadTexture, sandTexture, tileTexture } from './textures.js';

/** Góc nghiêng cố định so với phương thẳng đứng; tiêu cự dài nên gần như chiếu song song. */
const TILT = 0.76;
const FOV = 17;
const TILE_TOP = 0.05;
/** Số ô đi được trong một giây; nhịp của `Stage.showWind` dựa trên số này. */
const TRAVEL = 3.4;
/** Xe cùng nhóm rời bến cách nhau chừng này giây; `Stage` chờ theo số này. */
const GAP = 0.15;
/** Nhóm sắp đi nhích lên chừng này (phần của một ô) khi được chọn. */
const NUDGE = 0.07;
/** Dạt sang bên bao xa khi vượt hàng xe khác. */
const OVERTAKE = 0.72;
/** Cỡ xúc xắc, và số giây nó lăn; khớp nhịp `Stage.showWind`. */
const DIE_SIZE = 0.34;
const DIE_ROLL = 0.65;
/** Số giây một cú nhún khi xe được chọn hoặc vừa tới nơi. */
const HOP = 0.32;

export interface BoardState {
  readonly spaces: Spaces;
  readonly marks: readonly RouteMark[];
  readonly caravan: CaravanId | null;
  readonly space: number | null;
  /** Các ô tô nét phấn. */
  readonly hints: readonly number[];
  /** Dấu đang cân nhắc, chưa đặt: hiện mờ. */
  readonly ghost: { readonly space: number; readonly type: MarkType } | null;
  /** Xúc xắc đang tung trên xe `caravan`. */
  readonly die: { readonly caravan: CaravanId; readonly value: number; readonly rolling: boolean } | null;
  /** Hiện số thứ hạng trên xe. */
  readonly ranks: boolean;
}

/** Bàn đấu nhìn từ trên xuống; trang chủ nhìn ngang tầm xe, thấy chân trời. */
export type Shot = 'board' | 'hero';

/** Vùng màn hình (CSS px) phải chứa trọn đường đua. */
export interface Frame { readonly x: number; readonly y: number; readonly width: number; readonly height: number }

export interface Spot { readonly x: number; readonly y: number; readonly width: number; readonly height: number }

interface Token {
  readonly wagon: Wagon;
  readonly badge: Sprite;
  /** Vị trí dọc đường tính bằng ô; số nguyên khi đang đậu. */
  along: number;
  /** Lệch khỏi tâm đường để vào chỗ đậu. */
  x: number;
  z: number;
  yaw: number;
  scale: number;
  space: number;
  /** Thứ tự trong ô (0 là cuối hàng) và số xe của ô. */
  order: number;
  count: number;
  /** Số giây còn chờ xe cùng nhóm đi trước. */
  wait: number;
  /** Các ô có xe đậu phải vượt qua trên đường tới đó. */
  passing: readonly number[];
  /** Số giây còn lại của cú nhún. */
  hop: number;
}
interface Puff { sprite: Sprite; age: number; life: number; drift: number }

/** Sa bàn: chỉ hiển thị trạng thái được đưa cho, không biết luật và không tạo hành động. */
export class BoardScene {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(FOV, 1, 1, 200);
  private readonly sun = new DirectionalLight('#ffe9c4', 3.1);
  private readonly tokens: Record<CaravanId, Token>;
  private readonly ranks = CARAVANS.map((_, index) => rankTexture(index + 1));
  private readonly puffs: Puff[] = [];
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  private world = new Group();
  private cells: Point[] = [];
  private path = new CatmullRomCurve3([new Vector3(), new Vector3(1, 0, 0)]);
  private rowLength = 0;
  private screen = '';
  private flags: readonly Mesh[] = [];
  private marks = new Map<string, { group: Group; grow: number }>();
  private outlines: Mesh[] = [];
  private ring: Mesh;
  private readonly pointer = new Sprite(new SpriteMaterial({ map: pointerTexture(), depthTest: false, transparent: true }));
  private readonly die = createDie();
  private dieAge = 0;
  private busy = false;
  private state: BoardState | null = null;

  private handle = 0;
  private last = 0;
  private ambient = 0;
  private readonly size = new Vector2();
  private dirty = true;
  private onlayout: () => void = () => {};

  constructor(canvas: HTMLCanvasElement, private readonly shot: Shot = 'board') {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.scene.add(new HemisphereLight('#f3f1ea', '#b5835a', 1.6), this.sun, this.sun.target, this.world);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(4096, 4096);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.02;
    this.sun.shadow.radius = 3;

    this.tokens = Object.fromEntries(CARAVANS.map((caravan) => {
      const wagon = createWagon(caravan);
      const badge = new Sprite(new SpriteMaterial({ depthTest: false, transparent: true }));
      badge.scale.setScalar(0.3);
      badge.renderOrder = 5;
      badge.visible = false;
      this.scene.add(wagon.root, badge);
      return [caravan, { wagon, badge, along: 0, x: 0, z: 0, yaw: 0, scale: 1, space: 0, order: 0, count: 1, wait: 0, passing: [], hop: 0 }];
    })) as unknown as Record<CaravanId, Token>;

    this.ring = this.outline(false);
    this.pointer.scale.setScalar(0.34);
    this.pointer.renderOrder = 6;
    this.pointer.visible = this.die.root.visible = false;
    this.scene.add(this.ring, this.pointer, this.die.root);
    const dust = dustTexture();
    for (let index = 0; index < 20; index++) {
      const sprite = new Sprite(new SpriteMaterial({ map: dust, transparent: true, depthWrite: false, opacity: 0 }));
      sprite.visible = false;
      this.scene.add(sprite);
      this.puffs.push({ sprite, age: 1, life: 1, drift: 0 });
    }
  }

  /** Chụp từng xe thành ảnh để HUD dùng đúng mô hình trên sa bàn. Gọi trước `resize`. */
  portraits(): Record<CaravanId, string> {
    const { renderer, scene, camera } = this;
    renderer.setPixelRatio(1);
    renderer.setSize(192, 144, false);
    camera.aspect = 4 / 3;
    camera.clearViewOffset();
    camera.updateProjectionMatrix();
    const target = new Vector3(0, 0.25, 0);
    camera.position.set(-0.95, 1.5, 3).normalize().multiplyScalar(3).add(target);
    camera.lookAt(target);
    this.sun.position.set(-4, 7, 5);
    const result = {} as Record<CaravanId, string>;
    for (const { wagon } of Object.values(this.tokens)) wagon.root.visible = false;
    this.ring.visible = false;
    for (const caravan of CARAVANS) {
      const { root } = this.tokens[caravan].wagon;
      root.visible = true;
      root.position.set(0, 0, 0);
      root.rotation.y = 0;
      root.scale.setScalar(1);
      // Chưa có bản đồ bóng thì WebGL bỏ qua lệnh vẽ và ảnh bị trống.
      renderer.shadowMap.needsUpdate = true;
      renderer.render(scene, camera);
      result[caravan] = renderer.domElement.toDataURL('image/png');
      root.visible = false;
    }
    for (const { wagon } of Object.values(this.tokens)) wagon.root.visible = true;
    return result;
  }

  /** `listener` được gọi mỗi khi vị trí ô trên màn hình đổi. */
  start(listener: () => void): void {
    this.onlayout = listener;
    this.handle = requestAnimationFrame(this.tick);
  }

  /** Chưa có khung hình nào (đang bị ẩn) thì chưa dựng đường, chưa hỏi tọa độ ô được. */
  get laidOut(): boolean { return this.cells.length > 0; }

  resize(width: number, height: number, frame: Frame): void {
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;

    // Chọn cách uốn đường cho ô đá to nhất trong khung. Chỉ khung HUD đổi thì giữ nguyên đường, không uốn lại giữa ván.
    const screen = `${width}x${height}`;
    if (screen !== this.screen) {
      this.screen = screen;
      let best = { rowLength: 0, distance: Infinity };
      for (const rowLength of this.shot === 'hero' ? [3] : ROW_LENGTHS) {
        const distance = this.fit(layout(rowLength), width, height, frame, false);
        if (distance < best.distance) best = { rowLength, distance };
      }
      if (best.rowLength !== this.rowLength) this.build(best.rowLength);
    }
    if (this.shot === 'hero') this.aim();
    else this.fit(this.cells, width, height, frame, true);
    this.dirty = true;
    this.renderer.shadowMap.needsUpdate = true;
    this.onlayout();
  }

  update(state: BoardState): void {
    const first = this.state === null;
    const previous = this.state;
    this.state = state;
    state.spaces.forEach((queue, space) => {
      const movers = queue.filter((caravan) => this.tokens[caravan].space !== space);
      queue.forEach((caravan, order) => {
        const token = this.tokens[caravan];
        if (movers.includes(caravan)) {
          const low = Math.min(token.space, space);
          const high = Math.max(token.space, space);
          // Xe đi cùng không phải vật cản; xe có sẵn ở ô đến thì phải vượt lên đầu.
          token.passing = state.spaces.flatMap((others, index) => {
            const parked = others.some((other) => this.tokens[other].space === index);
            return parked && ((index > low && index < high) || index === space) ? [index] : [];
          });
          const turn = movers.indexOf(caravan);
          token.wait = (space > token.space ? movers.length - 1 - turn : turn) * GAP;
        }
        token.order = order;
        token.count = queue.length;
      });
    });
    let rank = 0;
    for (let space = state.spaces.length - 1; space >= 0; space--) {
      for (const caravan of [...state.spaces[space]!].reverse()) {
        const token = this.tokens[caravan];
        token.space = space;
        token.badge.material.map = this.ranks[rank++]!;
        token.badge.material.needsUpdate = true;
        token.badge.visible = state.ranks;
        if (first || this.calm) {
          token.along = space;
          token.wait = 0;
          token.scale = 0;
        }
      }
    }
    // Vừa chọn: cả nhóm sẽ đi cùng nhún một cái, từ xe được thúc lên đầu hàng.
    if (!this.calm && previous !== null && state.caravan !== null && state.caravan !== previous.caravan) {
      const chosen = this.tokens[state.caravan];
      for (const token of Object.values(this.tokens)) if (token.space === chosen.space && token.order >= chosen.order) token.hop = HOP + (token.order - chosen.order) * 0.07;
    }
    if (state.die !== null) {
      if (previous?.die?.caravan !== state.die.caravan || (state.die.rolling && !previous.die.rolling)) this.dieAge = 0;
      this.die.show(state.die.value);
    }
    this.syncMarks(first);
    this.syncOutlines();
    this.dirty = true;
    this.busy = true;
  }

  /** Khung chạm của một xe khi đã đậu yên. */
  wagonSpot(caravan: CaravanId): Spot {
    const token = this.tokens[caravan];
    const cell = this.cells[token.space]!;
    const { scale, slots, heading } = parking(this.cells, token.space, token.count);
    const slot = slots[token.count - 1 - token.order]!;
    const size = this.renderer.getSize(this.size);
    const at = (dx: number, y: number) => {
      const point = new Vector3(cell.x + heading.x * slot.ahead - heading.z * slot.side + dx, TILE_TOP + y, cell.z + heading.z * slot.ahead + heading.x * slot.side - 0.07).project(this.camera);
      return { x: (point.x + 1) / 2 * size.x, y: (1 - point.y) / 2 * size.y };
    };
    const middle = at(0, 0.27 * scale);
    const reach = (at(0.42 * scale, 0).x - at(-0.42 * scale, 0).x) / 2;
    return { x: middle.x - reach, y: middle.y - reach, width: reach * 2, height: reach * 2 };
  }

  /** Khung trên màn hình của mặt ô. */
  spot(space: number): Spot {
    const cell = this.cells[space]!;
    const size = this.renderer.getSize(this.size);
    const corners = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].map(([x, z]) => {
      const point = new Vector3(cell.x + x!, TILE_TOP, cell.z + z!).project(this.camera);
      return { x: (point.x + 1) / 2 * size.x, y: (1 - point.y) / 2 * size.y };
    });
    const left = Math.min(...corners.map((corner) => corner.x));
    const top = Math.min(...corners.map((corner) => corner.y));
    return { x: left, y: top, width: Math.max(...corners.map((corner) => corner.x)) - left, height: Math.max(...corners.map((corner) => corner.y)) - top };
  }

  dispose(): void {
    cancelAnimationFrame(this.handle);
    this.scene.traverse(release);
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }

  /** Góc trang chủ: đứng sau cổng chợ nhìn dọc thương lộ về phía thành. */
  private aim(): void {
    const { camera } = this;
    const start = this.cells[0]!;
    camera.fov = 36;
    camera.clearViewOffset();
    camera.position.set(0.55, 3.5, start.z + 6.6);
    camera.lookAt(0, 0.35, start.z - 3.2);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    this.scene.fog = new Fog('#f3cf98', 13, 34);
  }

  /** Lùi camera vừa đủ để đường đua nằm gọn trong `frame`; trả khoảng cách. */
  private fit(cells: readonly Point[], width: number, height: number, frame: Frame, apply: boolean): number {
    const { camera } = this;
    const points = cells.flatMap(({ x, z }) => [[-0.55, 0, 0.6], [0.55, 0, 0.6], [-0.55, 0.45, -0.5], [0.55, 0.45, -0.5]].map(([dx, y, dz]) => new Vector3(x + dx!, y, z + dz!)));
    // Chừa chỗ cho cổng thành ở đích.
    const end = cells[RULES.finish]!;
    points.push(new Vector3(end.x, 1.3, end.z - 0.45));
    // Đầu ván năm xe nối đuôi, dài hơn ô xuất phát.
    points.push(new Vector3(cells[0]!.x - 0.78, 0.4, cells[0]!.z));
    camera.clearViewOffset();
    let distance = 30;
    let box = { left: 0, right: 0, top: 0, bottom: 0 };
    for (let pass = 0; pass < 6; pass++) {
      camera.position.set(0, Math.cos(TILT) * distance, Math.sin(TILT) * distance);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      const projected = points.map((point) => point.clone().project(camera));
      const xs = projected.map((point) => (point.x + 1) / 2 * width);
      const ys = projected.map((point) => (1 - point.y) / 2 * height);
      box = { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
      distance *= Math.max((box.right - box.left) / frame.width, (box.bottom - box.top) / frame.height);
    }
    if (apply) {
      camera.setViewOffset(width, height, (box.left + box.right) / 2 - frame.x - frame.width / 2, (box.top + box.bottom) / 2 - frame.y - frame.height / 2, width, height);
      camera.updateProjectionMatrix();
    }
    return distance;
  }

  private build(rowLength: number): void {
    this.rowLength = rowLength;
    this.world.traverse(release);
    this.scene.remove(this.world);
    this.world = new Group();
    this.scene.add(this.world);
    this.marks.clear();

    const cells = this.cells = layout(rowLength);
    this.path = new CatmullRomCurve3(cells.map(({ x, z }) => new Vector3(x, 0, z)), false, 'centripetal');
    const halfWidth = Math.max(...cells.map((cell) => Math.abs(cell.x))) + 0.5;
    const halfDepth = Math.max(...cells.map((cell) => Math.abs(cell.z))) + 0.5;

    this.ground();
    this.road();
    cells.forEach(({ x, z }, space) => {
      const kind = space === 0 ? 'start' : space === RULES.finish ? 'finish' : 'plain';
      const top = new MeshLambertMaterial({ map: tileTexture(kind === 'plain' ? String(space) : '', kind, space + 1) });
      const side = new MeshLambertMaterial({ color: '#94734a' });
      const tile = new Mesh(new BoxGeometry(1, TILE_TOP, 1), [side, side, top, side, side, side]);
      tile.position.set(x, TILE_TOP / 2, z);
      tile.receiveShadow = true;
      this.world.add(tile);
    });
    this.decorate(halfWidth, halfDepth);

    const reach = Math.hypot(halfWidth, halfDepth) + 2.5;
    this.sun.position.set(-7, 12, 5.5).multiplyScalar(1.6);
    Object.assign(this.sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 60 });
    this.sun.shadow.camera.updateProjectionMatrix();
    if (this.state !== null) {
      this.syncMarks(true);
      this.syncOutlines();
    }
  }

  private ground(): void {
    const size = 64;
    const geometry = new PlaneGeometry(size, size, 160, 160);
    geometry.rotateX(-Math.PI / 2);
    const position = geometry.getAttribute('position');
    const uv = geometry.getAttribute('uv');
    for (let index = 0; index < position.count; index++) {
      const x = position.getX(index);
      const z = position.getZ(index);
      // Cồn cát chỉ nổi lên khi đã cách xa đường.
      const away = Math.max(0, Math.min(1, (distanceToRoad(this.cells, x, z) - 1.15) / 2.6));
      const dune = Math.abs(Math.sin(x * 0.42 + Math.sin(z * 0.31) * 1.4)) * 0.6 + Math.sin(z * 0.53 + x * 0.17) * 0.28 + 0.28;
      position.setY(index, away * away * dune * 0.95);
      uv.setXY(index, x / 4.5, z / 4.5);
    }
    geometry.computeVertexNormals();
    const ground = new Mesh(geometry, new MeshLambertMaterial({ map: sandTexture() }));
    ground.receiveShadow = true;
    this.world.add(ground);
  }

  private road(): void {
    const xs = this.cells.map((cell) => cell.x);
    const zs = this.cells.map((cell) => cell.z);
    const margin = 1;
    const bounds = { x: Math.min(...xs) - margin, z: Math.min(...zs) - margin, width: Math.max(...xs) - Math.min(...xs) + margin * 2, depth: Math.max(...zs) - Math.min(...zs) + margin * 2 };
    const points = this.path.getPoints(160).map(({ x, z }) => ({ x, z }));
    const road = new Mesh(new PlaneGeometry(bounds.width, bounds.depth), new MeshLambertMaterial({ map: roadTexture(points, bounds), transparent: true, depthWrite: false }));
    road.rotation.x = -Math.PI / 2;
    road.position.set(bounds.x + bounds.width / 2, 0.008, bounds.z + bounds.depth / 2);
    road.receiveShadow = true;
    this.world.add(road);
  }

  private decorate(halfWidth: number, halfDepth: number): void {
    const taken: { x: number; z: number; radius: number }[] = [];
    const put = (object: Object3D, x: number, z: number, yaw = 0, scale = 1) => {
      object.position.set(x, this.groundAt(x, z), z);
      object.rotation.y = yaw;
      object.scale.setScalar(scale);
      this.world.add(object);
    };
    /** Chỗ trống: không đè đường, không đè vật khác, và không che đường phía sau nó. */
    const free = (x: number, z: number, radius: number, height: number) => {
      if (taken.some((other) => Math.hypot(other.x - x, other.z - z) < other.radius + radius)) return false;
      for (let back = 0; back <= height * Math.tan(TILT) + 0.01; back += 0.2) if (distanceToRoad(this.cells, x, z - back) < 0.56 + radius * 0.8) return false;
      return true;
    };

    const finish = this.cells[RULES.finish]!;
    const before = this.cells[RULES.finish - 1]!;
    const heading = Math.atan2(-(finish.z - before.z), finish.x - before.x);
    const gate = createGate();
    put(gate.root, finish.x + Math.cos(heading) * 0.4, finish.z - Math.sin(heading) * 0.4, heading);
    gate.root.position.y = 0;
    this.flags = gate.flags;
    taken.push({ x: gate.root.position.x, z: gate.root.position.z, radius: 1.15 });

    const start = this.cells[0]!;
    const wanted: [() => Object3D, number, number, number][] = [
      // [vật, bán kính, cao, số lần]
      [() => createPond(41), 0.5, 0.05, 1],
      [() => createPalm(51, 0.5), 0.34, 0.5, 3],
      [() => createPalm(58, 0.54), 0.34, 0.5, 2],
      [() => createStall('#a63d2b', 3), 0.42, 0.6, 1],
      [() => createStall('#3f6f7c', 5), 0.42, 0.6, 1],
      [() => createTent(7, '#7c4a2c'), 0.5, 0.5, 1],
      [() => createCamel(9), 0.32, 0.42, 3],
      [() => createHouse(12, true), 0.5, 0.75, 1],
      [() => createHouse(15), 0.5, 0.55, 2],
      [() => createPots(17), 0.22, 0.24, 2],
      [() => createRocks(63, 1.2), 0.3, 0.2, 2],
    ];
    const random = sequence(77);
    for (const [make, radius, height, count] of wanted) {
      for (let made = 0; made < count; made++) {
        let spot: { x: number; z: number; score: number } | null = null;
        for (let attempt = 0; attempt < 260; attempt++) {
          const x = (random() * 2 - 1) * (halfWidth + 1.1);
          const z = (random() * 2 - 1) * (halfDepth + 1);
          if (!free(x, z, radius, height)) continue;
          // Sạp và lạc đà quây quanh chợ; nhà ở gần cổng thành; còn lại lấp chỗ trống giữa các khúc đường.
          const anchor = height === 0.6 || height === 0.42 ? start : radius >= 0.5 && height > 0.5 ? finish : { x: 0, z: 0 };
          const score = Math.hypot(x - anchor.x, z - anchor.z) + random() * 1.2;
          if (spot === null || score < spot.score) spot = { x, z, score };
        }
        if (spot === null) break;
        put(make(), spot.x, spot.z, (random() - 0.5) * 0.7, 0.92 + random() * 0.16);
        taken.push({ ...spot, radius });
      }
    }
    for (let index = 0, palms = 0; index < 900 && palms < 22; index++) {
      const x = (random() * 2 - 1) * (halfWidth + 3.5);
      const z = (random() * 2 - 1) * (halfDepth + 3.5);
      const height = 0.75 + random() * 0.55;
      if (!free(x, z, 0.36, height)) continue;
      put(createPalm(index, height), x, z, random() * 6);
      taken.push({ x, z, radius: 0.3 });
      palms += 1;
    }
    for (let index = 0, made = 0; index < 900 && made < 70; index++) {
      const x = (random() * 2 - 1) * (halfWidth + 5);
      const z = (random() * 2 - 1) * (halfDepth + 5);
      if (!free(x, z, 0.12, 0.1)) continue;
      put(made % 2 === 0 ? createRocks(index, 0.7 + random() * 0.8) : createGrass(index), x, z, random() * 6);
      taken.push({ x, z, radius: 0.15 });
      made += 1;
    }
  }

  private groundAt(x: number, z: number): number {
    const away = Math.max(0, Math.min(1, (distanceToRoad(this.cells, x, z) - 1.15) / 2.6));
    return away * away * (Math.abs(Math.sin(x * 0.42 + Math.sin(z * 0.31) * 1.4)) * 0.6 + Math.sin(z * 0.53 + x * 0.17) * 0.28 + 0.28) * 0.95 - 0.01;
  }

  private outline(dashed: boolean): Mesh {
    const mesh = new Mesh(new PlaneGeometry(1.08, 1.08), new MeshBasicMaterial({ map: outlineTexture(dashed), transparent: true, depthWrite: false, opacity: dashed ? 0.85 : 1 }));
    mesh.rotation.x = -Math.PI / 2;
    mesh.visible = false;
    return mesh;
  }

  private syncMarks(instant: boolean): void {
    const wanted = new Map<string, { space: number; type: MarkType }>(this.state!.marks.map((mark) => [`${mark.space}:${mark.type}`, mark]));
    const { ghost } = this.state!;
    if (ghost !== null) wanted.set(`ghost:${ghost.space}:${ghost.type}`, ghost);
    for (const [key, { group }] of this.marks) {
      if (wanted.has(key)) continue;
      this.world.remove(group);
      group.traverse(release);
      this.marks.delete(key);
    }
    for (const [key, { space, type }] of wanted) {
      if (this.marks.has(key) || this.cells.length === 0) continue;
      const group = createMark(type);
      if (key.startsWith('ghost')) group.traverse(fade);
      const cell = this.cells[space]!;
      group.position.set(cell.x, TILE_TOP, cell.z);
      this.world.add(group);
      this.marks.set(key, { group, grow: instant || this.calm ? 1 : 0 });
    }
    this.renderer.shadowMap.needsUpdate = true;
  }

  private syncOutlines(): void {
    if (this.cells.length === 0) return;
    const { hints, space } = this.state!;
    while (this.outlines.length < hints.length) {
      const mesh = this.outline(true);
      this.scene.add(mesh);
      this.outlines.push(mesh);
    }
    this.outlines.forEach((mesh, index) => {
      const cell = hints[index] === undefined ? undefined : this.cells[hints[index]];
      mesh.visible = cell !== undefined;
      if (cell !== undefined) mesh.position.set(cell.x, TILE_TOP + 0.012, cell.z);
    });
    const caravanAt = this.state!.caravan === null ? null : this.state!.spaces.findIndex((stack) => stack.includes(this.state!.caravan!));
    const cell = this.cells[space ?? caravanAt ?? -1];
    this.ring.visible = cell !== undefined;
    if (cell !== undefined) this.ring.position.set(cell.x, TILE_TOP + 0.014, cell.z);
  }

  private readonly tick = (now: number) => {
    this.handle = requestAnimationFrame(this.tick);
    const step = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (this.cells.length === 0 || this.state === null) return;
    const moving = this.move(step);
    // Vừa đứng yên: chỗ chạm của các xe đã đổi.
    if (this.busy && !moving) this.onlayout();
    this.busy = moving;
    // Lúc yên chỉ có cờ bay, vẽ thưa để đỡ tốn pin.
    const breeze = !this.calm && now - this.ambient > 60;
    if (!moving && !this.dirty && !breeze) return;
    this.ambient = now;
    this.flags.forEach((flag, index) => { flag.rotation.y = 0.5 + Math.sin(now / 700 + index) * 0.22 + Math.sin(now / 310) * 0.06; });
    if (moving || this.dirty) this.renderer.shadowMap.needsUpdate = true;
    this.dirty = false;
    this.renderer.render(this.scene, this.camera);
  };

  /** Tiến mọi chuyển động một nhịp; trả `false` khi tất cả đã đứng yên. */
  private move(step: number): boolean {
    let moving = false;
    const chosen = this.state!.caravan === null ? null : this.tokens[this.state!.caravan];
    for (const caravan of CARAVANS) {
      const token = this.tokens[caravan];
      const left = Math.abs(token.space - token.along);
      const before = token.along;
      if (token.wait > 0) token.wait -= step;
      else token.along = approach(token.along, token.space, TRAVEL * step);
      const rolled = token.along - before;
      const driving = left > 0.4 && token.wait <= 0;

      const t = Math.max(0, Math.min(1, token.along / RULES.finish));
      const point = this.path.getPoint(t);
      const ahead = this.path.getTangent(t);
      const { scale, slots, heading } = parking(this.cells, token.space, token.count);
      const slot = slots[token.count - 1 - token.order]!;

      // Vượt xe đang đậu giữa đường thì đánh lái sang bên.
      let swerve = 0;
      let turn = 1;
      for (const space of token.passing) {
        const near = 1 - Math.abs(token.along - space) / 1.05;
        if (near <= swerve) continue;
        swerve = near;
        turn = this.side(space);
      }
      swerve = Math.min(1, swerve * 1.7) * Math.min(1, left / 0.4);
      const aside = swerve * swerve * (3 - 2 * swerve) * OVERTAKE * turn;

      let x = -ahead.z * aside;
      let z = ahead.x * aside;
      let yaw = Math.atan2(-ahead.z, ahead.x);
      if (!driving) {
        // Đoàn đang chọn cùng mọi đoàn nó sẽ đẩy theo nhích lên trước, để thấy ai cùng đi.
        const ready = chosen !== null && chosen.space === token.space && token.order >= chosen.order;
        const forward = slot.ahead + (ready ? NUDGE : 0);
        // Dồn về phía sau ô một chút để chừa con số khắc ở góc trước.
        x = heading.x * forward - heading.z * slot.side;
        z = heading.z * forward + heading.x * slot.side - 0.07;
        yaw = Math.atan2(-heading.z, heading.x);
      }
      // Chờ tới lượt rời bến thì đứng yên tại chỗ.
      const settled = token.wait > 0 || (token.x === x && token.z === z && token.yaw === yaw && token.scale === scale);
      if (token.scale === 0) Object.assign(token, { x, z, yaw, scale });
      else if (token.wait <= 0) {
        const ease = 1 - Math.exp(-step * 9);
        token.x = glide(token.x, x, ease);
        token.z = glide(token.z, z, ease);
        token.scale = glide(token.scale, scale, ease);
        const spin = Math.atan2(Math.sin(yaw - token.yaw), Math.cos(yaw - token.yaw));
        token.yaw = Math.abs(spin) < 0.002 ? yaw : token.yaw + spin * ease;
      }

      const { root, axles } = token.wagon;
      const rattle = rolled === 0 ? 0 : Math.abs(Math.sin(token.along * 24)) * 0.008;
      const off = Math.max(0, Math.min(1, (Math.abs(aside) - 0.45) / 0.2));
      if (rolled !== 0 && token.along === token.space && !this.calm) token.hop = HOP;
      token.hop = Math.max(0, token.hop - step);
      const bounce = token.hop > 0 && token.hop < HOP ? Math.sin((token.hop / HOP) * Math.PI) : 0;
      root.position.set(point.x + token.x, TILE_TOP * (1 - off) + rattle + bounce * 0.13, point.z + token.z);
      root.rotation.y = token.yaw;
      root.scale.set(token.scale * (1 - bounce * 0.05), token.scale * (1 + bounce * 0.08), token.scale * (1 - bounce * 0.05));
      // Góc trên bên trái mui, để không che màu và dấu hiệu.
      token.badge.scale.setScalar(0.15 + token.scale * 0.13);
      token.badge.position.set(root.position.x - token.scale * 0.3, root.position.y + token.scale * 0.55 + 0.02, root.position.z);

      if (rolled !== 0) {
        for (const axle of axles) axle.rotation.z -= rolled / (WHEEL_RADIUS * token.scale);
        if (left > 0.5 && Math.random() < 0.25) this.puff(root.position);
      }
      if (rolled !== 0 || token.wait > 0 || token.hop > 0 || !settled) moving = true;
    }
    this.pointer.visible = chosen !== null && this.state!.die === null;
    if (chosen !== null) this.pointer.position.copy(chosen.wagon.root.position).add(new Vector3(0, chosen.scale * 0.72 + 0.14, 0));
    if (this.toss(step)) moving = true;
    for (const mark of this.marks.values()) {
      if (mark.grow < 1) {
        mark.grow = Math.min(1, mark.grow + step * 3);
        moving = true;
      }
      mark.group.scale.setScalar(1 - (1 - mark.grow) ** 3 || 0.001);
    }
    for (const puff of this.puffs) {
      if (!puff.sprite.visible) continue;
      moving = true;
      puff.age += step;
      const t = puff.age / puff.life;
      puff.sprite.visible = t < 1;
      puff.sprite.material.opacity = (1 - t) * 0.6;
      puff.sprite.scale.setScalar(0.16 + t * 0.34);
      puff.sprite.position.y += step * 0.16;
      puff.sprite.position.x += step * puff.drift;
    }
    return moving;
  }

  /** Tung xúc xắc trên đầu xe được thúc rồi để nó lơ lửng, mặt số quay về người xem. */
  private toss(step: number): boolean {
    const { root } = this.die;
    const die = this.state!.die;
    root.visible = die !== null;
    if (die === null) return false;
    this.dieAge += step;
    const t = this.calm || !die.rolling ? 1 : Math.min(1, this.dieAge / DIE_ROLL);
    const { x, y, z } = this.tokens[die.caravan].wagon.root.position;
    // Xe sát mép màn hình thì xúc xắc dạt vào trong.
    root.position.set(x * 0.94, y + 0.98 + Math.sin(t * Math.PI) * 0.75, z);
    const spin = (1 - t) ** 1.6;
    root.rotation.set(TILT * 0.7 + spin * 11, 0.3 + spin * 5, spin * 8);
    root.scale.setScalar(DIE_SIZE * (0.75 + 0.25 * t));
    return true;
  }

  /** Vượt về phía nào ở ô này: khúc cua thì vào phía trong màn hình, đoạn ngang thì về phía người xem. */
  private side(space: number): 1 | -1 {
    const ahead = this.path.getTangent(space / RULES.finish);
    const inward = ahead.z * this.cells[space]!.x;
    return (Math.abs(inward) > 0.3 ? inward : ahead.x) >= 0 ? 1 : -1;
  }

  private puff(at: Vector3): void {
    const puff = this.puffs.find((entry) => !entry.sprite.visible);
    if (puff === undefined || this.calm) return;
    puff.age = 0;
    puff.life = 0.5 + Math.random() * 0.4;
    puff.drift = (Math.random() - 0.5) * 0.3;
    puff.sprite.visible = true;
    puff.sprite.position.set(at.x + (Math.random() - 0.5) * 0.5, TILE_TOP + 0.08, at.z + 0.2 + Math.random() * 0.1);
  }
}

const glide = (value: number, target: number, ease: number) => (Math.abs(target - value) < 0.002 ? target : value + (target - value) * ease);

const approach = (value: number, target: number, by: number) => (Math.abs(target - value) <= by ? target : value + Math.sign(target - value) * by);

/** Bản sao mờ của chất liệu, cho dấu chưa đặt. */
function fade(object: Object3D): void {
  if (!(object instanceof Mesh)) return;
  const material = (object.material as MeshLambertMaterial).clone();
  material.transparent = true;
  material.opacity = 0.62;
  object.material = material;
  object.castShadow = false;
}

function release(object: Object3D): void {
  if (!(object instanceof Mesh || object instanceof Sprite)) return;
  object.geometry.dispose();
  for (const material of [object.material].flat() as (Material & { map?: Texture | null })[]) {
    material.map?.dispose();
    material.dispose();
  }
}
