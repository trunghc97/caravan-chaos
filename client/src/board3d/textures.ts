import type { CaravanId, MarkType } from '@caravan/rules-engine';
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';
import { CARAVAN_LOOKS } from '../caravans.js';
import { sequence, type Point } from './layout.js';

/** Mọi bề mặt được vẽ bằng canvas: màu mờ, có vết mòn và sạn cát, không có bóng loáng. */
function paint(width: number, height: number, draw: (g: CanvasRenderingContext2D) => void): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  // Vẽ bằng CPU: `grain` đọc lại điểm ảnh, lấy từ GPU về rất chậm trên WebKit.
  draw(canvas.getContext('2d', { willReadFrequently: true })!);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Rắc hạt sáng tối lên phần đã vẽ. */
function grain(g: CanvasRenderingContext2D, width: number, height: number, amount: number, seed: number) {
  const random = sequence(seed);
  const image = g.getImageData(0, 0, width, height);
  for (let index = 0; index < image.data.length; index += 4) {
    const shift = (random() - 0.5) * amount;
    for (let channel = 0; channel < 3; channel++) image.data[index + channel] = image.data[index + channel]! + shift;
  }
  g.putImageData(image, 0, 0);
}

export function sandTexture(): CanvasTexture {
  const size = 1024;
  const texture = paint(size, size, (g) => {
    const random = sequence(11);
    g.fillStyle = '#dba765';
    g.fillRect(0, 0, size, size);
    // Vẽ lặp qua mép để ghép được liền.
    const tiled = (x: number, y: number, reach: number, draw: (x: number, y: number) => void) => {
      for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) if (x + dx > -reach && x + dx < size + reach && y + dy > -reach && y + dy < size + reach) draw(x + dx, y + dy);
    };
    for (let index = 0; index < 60; index++) {
      const radius = 60 + random() * 130;
      const color = random() < 0.5 ? '150 104 54' : '236 200 142';
      tiled(random() * size, random() * size, radius, (x, y) => {
        const blob = g.createRadialGradient(x, y, 0, x, y, radius);
        blob.addColorStop(0, `rgb(${color} / 14%)`);
        blob.addColorStop(1, `rgb(${color} / 0%)`);
        g.fillStyle = blob;
        g.fillRect(x - radius, y - radius, radius * 2, radius * 2);
      });
    }
    // Gợn cát do gió.
    g.lineCap = 'round';
    for (let index = 0; index < 150; index++) {
      const length = 40 + random() * 110;
      const bend = (random() - 0.5) * 18;
      const dark = random() < 0.55;
      const weight = 1.5 + random() * 2.5;
      tiled(random() * size, random() * size, 160, (x, y) => {
        g.strokeStyle = dark ? 'rgb(140 94 46 / 17%)' : 'rgb(248 220 168 / 22%)';
        g.lineWidth = weight;
        g.beginPath();
        g.moveTo(x - length / 2, y);
        g.quadraticCurveTo(x, y + bend, x + length / 2, y + bend * 0.3);
        g.stroke();
      });
    }
    for (let index = 0; index < 240; index++) {
      const radius = 1 + random() * 2.6;
      tiled(random() * size, random() * size, 6, (x, y) => {
        g.fillStyle = 'rgb(90 58 26 / 35%)';
        g.beginPath();
        g.ellipse(x + 1.5, y + 1.5, radius * 1.3, radius, 0, 0, 7);
        g.fill();
        g.fillStyle = '#b98f5c';
        g.beginPath();
        g.ellipse(x, y, radius * 1.3, radius, 0, 0, 7);
        g.fill();
      });
    }
    grain(g, size, size, 16, 5);
  });
  texture.wrapS = texture.wrapT = RepeatWrapping;
  return texture;
}

/** Nền đường đất nện có vết bánh xe, phủ lên cát; trả kèm khung phủ. */
export function roadTexture(path: readonly Point[], bounds: { x: number; z: number; width: number; depth: number }): CanvasTexture {
  const scale = 110;
  return paint(Math.round(bounds.width * scale), Math.round(bounds.depth * scale), (g) => {
    g.scale(scale, scale);
    g.translate(-bounds.x, -bounds.z);
    g.lineJoin = g.lineCap = 'round';
    const line = (offset: number) => {
      g.beginPath();
      path.forEach((point, index) => {
        const a = path[Math.max(0, index - 1)]!;
        const b = path[Math.min(path.length - 1, index + 1)]!;
        const length = Math.hypot(b.x - a.x, b.z - a.z) || 1;
        g.lineTo(point.x - ((b.z - a.z) / length) * offset, point.z + ((b.x - a.x) / length) * offset);
      });
      g.stroke();
    };
    for (const [width, alpha] of [[1.42, 10], [1.3, 14], [1.18, 22], [1.06, 34], [0.92, 40]] as const) {
      g.lineWidth = width;
      g.strokeStyle = `rgb(146 100 54 / ${alpha}%)`;
      line(0);
    }
    const random = sequence(3);
    for (const side of [-0.2, 0.2]) {
      for (let pass = 0; pass < 4; pass++) {
        g.lineWidth = 0.02 + random() * 0.04;
        g.strokeStyle = 'rgb(92 58 28 / 26%)';
        line(side + (random() - 0.5) * 0.05);
      }
    }
  });
}

export const TILE_PIXELS = 320;

/** Mặt một ô lát đá có số sơn ở góc. `kind` đổi màu đá cho chợ và đích. */
export function tileTexture(label: string, kind: 'plain' | 'start' | 'finish', seed: number): CanvasTexture {
  const size = TILE_PIXELS;
  return paint(size, size, (g) => {
    const random = sequence(seed + 100);
    g.fillStyle = kind === 'finish' ? '#6d2a1c' : '#8a6a44';
    g.fillRect(0, 0, size, size);
    const tones = kind === 'finish' ? ['#bb4d33', '#c5583b', '#ad442d'] : kind === 'start' ? ['#d9a45c', '#cf9650', '#e0b06c'] : ['#efe0bf', '#e7d5b0', '#f4e8cc', '#e2cda5'];
    const rows = 3;
    for (let row = 0; row < rows; row++) {
      const cuts = [0, 0.3 + random() * 0.14, 0.62 + random() * 0.12, 1];
      const top = (row / rows) * size;
      for (let index = 1; index < cuts.length; index++) {
        const x = cuts[index - 1]! * size + 4;
        const width = (cuts[index]! - cuts[index - 1]!) * size - 8;
        const height = size / rows - 8;
        g.fillStyle = tones[Math.floor(random() * tones.length)]!;
        g.beginPath();
        g.roundRect(x, top + 4, width, height, 10 + random() * 10);
        g.fill();
        // Mép đá sáng phía nắng, tối phía khuất.
        g.lineWidth = 4;
        g.strokeStyle = 'rgb(255 243 214 / 38%)';
        g.beginPath();
        g.moveTo(x + 8, top + height - 6);
        g.lineTo(x + 8, top + 9);
        g.lineTo(x + width - 10, top + 9);
        g.stroke();
        g.strokeStyle = 'rgb(84 54 26 / 26%)';
        g.beginPath();
        g.moveTo(x + 10, top + height);
        g.lineTo(x + width - 4, top + height);
        g.lineTo(x + width - 4, top + 12);
        g.stroke();
        for (let crack = 0; crack < 2; crack++) {
          g.lineWidth = 1.5;
          g.strokeStyle = 'rgb(96 64 32 / 30%)';
          g.beginPath();
          let px = x + random() * width;
          let py = top + random() * height;
          g.moveTo(px, py);
          for (let turn = 0; turn < 3; turn++) g.lineTo(px += (random() - 0.5) * 34, py += (random() - 0.5) * 30);
          g.stroke();
        }
      }
    }
    // Cát tràn vào mép ô.
    for (let index = 0; index < 34; index++) {
      const along = random() * size;
      const [x, y] = [[along, 0], [along, size], [0, along], [size, along]][index % 4] as [number, number];
      const radius = 16 + random() * 34;
      const blob = g.createRadialGradient(x, y, 0, x, y, radius);
      blob.addColorStop(0, 'rgb(206 163 102 / 75%)');
      blob.addColorStop(1, 'rgb(206 163 102 / 0%)');
      g.fillStyle = blob;
      g.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }
    if (label !== '') {
      g.font = `800 ${size * 0.3}px 'Baloo 2 Variable', sans-serif`;
      g.textBaseline = 'alphabetic';
      g.fillStyle = kind === 'finish' ? '#f4dfb2' : '#54331a';
      g.fillText(label, size * 0.07, size * 0.95);
    }
    grain(g, size, size, 18, seed);
  });
}

/** Mui vải: viền dệt dọc chân, dấu hiệu đoàn ở cả hai bên. */
export function clothTexture(caravan: CaravanId): CanvasTexture {
  const look = CARAVAN_LOOKS[caravan];
  const size = 320;
  return paint(size, size, (g) => {
    const random = sequence(look.name.length * 7 + look.name.charCodeAt(0));
    g.fillStyle = look.color;
    g.fillRect(0, 0, size, size);
    for (let index = 0; index < 26; index++) {
      const x = random() * size;
      const width = 6 + random() * 26;
      const fold = g.createLinearGradient(x, 0, x + width, 0);
      const tone = random() < 0.5 ? '0 0 0' : '255 238 205';
      fold.addColorStop(0, `rgb(${tone} / 0%)`);
      fold.addColorStop(0.5, `rgb(${tone} / 11%)`);
      fold.addColorStop(1, `rgb(${tone} / 0%)`);
      g.fillStyle = fold;
      g.fillRect(x, 0, width, size);
    }
    // Đường viền dệt dọc chân mui và giữa nóc bạc nắng.
    g.fillStyle = look.accent;
    for (const y of [10, size - 22]) g.fillRect(0, y, size, 12);
    g.globalAlpha = 0.5;
    for (const y of [30, size - 36]) for (let x = 0; x < size; x += 16) g.fillRect(x, y, 8, 6);
    g.globalAlpha = 1;
    const faded = g.createLinearGradient(0, 0, 0, size);
    faded.addColorStop(0.3, 'rgb(255 240 210 / 0%)');
    faded.addColorStop(0.5, 'rgb(255 240 210 / 20%)');
    faded.addColorStop(0.7, 'rgb(255 240 210 / 0%)');
    g.fillStyle = faded;
    g.fillRect(0, 0, size, size);
    const emblem = new Path2D(look.emblem);
    for (const turn of [0, Math.PI]) {
      g.save();
      g.translate(size / 2, turn === 0 ? size * 0.75 : size * 0.25);
      g.rotate(turn);
      g.scale(4.6, 3.5);
      g.translate(-12, -12);
      g.fillStyle = look.accent;
      g.fill(emblem);
      g.restore();
    }
    grain(g, size, size, 20, 9);
  });
}

/** Một mặt xúc xắc: gỗ sáng, chấm sơn nâu. */
export function dieTexture(value: number): CanvasTexture {
  const size = 128;
  return paint(size, size, (g) => {
    g.fillStyle = '#c99b5c';
    g.fillRect(0, 0, size, size);
    g.fillStyle = '#fbf0d6';
    g.beginPath();
    g.roundRect(5, 5, size - 10, size - 10, 22);
    g.fill();
    g.fillStyle = value === 1 ? '#b8402a' : '#3a2313';
    const pips = ({ 1: [[64, 64]], 2: [[38, 38], [90, 90]], 3: [[32, 32], [64, 64], [96, 96]] } as Record<number, readonly (readonly [number, number])[]>)[value]!;
    for (const [x, y] of pips) {
      g.beginPath();
      g.arc(x, y, value === 1 ? 20 : 15, 0, 7);
      g.fill();
    }
    grain(g, size, size, 12, value);
  });
}

/** Mũi tên chỉ xuống xe đang chọn. */
export function pointerTexture(): CanvasTexture {
  return paint(96, 96, (g) => {
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(18, 26);
    g.lineTo(78, 26);
    g.lineTo(48, 74);
    g.closePath();
    g.strokeStyle = '#3a2313';
    g.lineWidth = 20;
    g.stroke();
    g.strokeStyle = g.fillStyle = '#f7b93c';
    g.lineWidth = 8;
    g.stroke();
    g.fill();
  });
}

/** Huy hiệu thứ hạng nổi trên xe; hạng nhất màu vàng. */
export function rankTexture(rank: number): CanvasTexture {
  return paint(96, 96, (g) => {
    g.beginPath();
    g.arc(48, 48, 44, 0, Math.PI * 2);
    g.fillStyle = '#3a2313';
    g.fill();
    g.beginPath();
    g.arc(48, 48, 36, 0, Math.PI * 2);
    g.fillStyle = rank === 1 ? '#f2b63c' : '#f7ead0';
    g.fill();
    g.fillStyle = '#3a2313';
    g.font = "800 62px 'Baloo 2 Variable', sans-serif";
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.fillText(String(rank), 48, 69);
  });
}

/** Tấm biển gỗ ghi tác dụng của dấu đường. */
export function signTexture(mark: MarkType): CanvasTexture {
  return paint(192, 128, (g) => {
    g.fillStyle = mark === 'oasis' ? '#4c7040' : '#9a3a26';
    g.fillRect(0, 0, 192, 128);
    g.strokeStyle = 'rgb(30 16 6 / 35%)';
    g.lineWidth = 3;
    for (const y of [43, 86]) { g.beginPath(); g.moveTo(0, y); g.lineTo(192, y); g.stroke(); }
    g.fillStyle = '#f7e8c6';
    g.font = "800 112px 'Baloo 2 Variable', sans-serif";
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(mark === 'oasis' ? '+1' : '−1', 96, 72);
    grain(g, 192, 128, 22, 4);
  });
}

/** Vũng cát lún: những vòng xoáy tối dần vào giữa. */
export function quicksandTexture(): CanvasTexture {
  return paint(256, 256, (g) => {
    g.translate(128, 128);
    const pit = g.createRadialGradient(0, 0, 6, 0, 0, 120);
    pit.addColorStop(0, '#5d3a1c');
    pit.addColorStop(0.45, '#94673a');
    pit.addColorStop(0.8, '#bd8e55');
    pit.addColorStop(1, 'rgb(200 155 95 / 0%)');
    g.fillStyle = pit;
    g.beginPath();
    g.arc(0, 0, 122, 0, 7);
    g.fill();
    g.lineCap = 'round';
    for (let arm = 0; arm < 5; arm++) {
      g.strokeStyle = arm % 2 === 0 ? 'rgb(74 44 18 / 45%)' : 'rgb(240 206 150 / 45%)';
      g.lineWidth = 5;
      g.beginPath();
      for (let step = 0; step <= 40; step++) {
        const radius = 10 + step * 2.4;
        const angle = (arm / 5) * Math.PI * 2 + step * 0.11;
        g.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
      }
      g.stroke();
    }
  });
}

/** Viền phấn quanh ô: nét liền cho ô đang chọn, nét đứt cho chỗ có thể tới. */
export function outlineTexture(dashed: boolean): CanvasTexture {
  return paint(256, 256, (g) => {
    g.strokeStyle = dashed ? '#fff3d2' : '#f2b035';
    g.lineWidth = dashed ? 12 : 18;
    if (dashed) g.setLineDash([34, 26]);
    g.beginPath();
    g.roundRect(14, 14, 228, 228, 30);
    g.stroke();
  });
}

export function dustTexture(): CanvasTexture {
  return paint(64, 64, (g) => {
    const puff = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    puff.addColorStop(0, 'rgb(226 190 136 / 75%)');
    puff.addColorStop(1, 'rgb(226 190 136 / 0%)');
    g.fillStyle = puff;
    g.fillRect(0, 0, 64, 64);
  });
}
