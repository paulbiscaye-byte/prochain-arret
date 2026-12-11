// Dessine les icônes de l'appli dans public/icons/ : `npm run icons:build`.
// Le dessin est celui du logo de la maquette (docs/design.md, Icône et manifeste) :
// disque bleu plaque, filet blanc intérieur, flèche blanche vers la droite.
import { mkdirSync, writeFileSync } from 'node:fs';
import { crc32, deflateSync } from 'node:zlib';

const PLATE = '#1a2b66';
const WHITE = '#ffffff';

// Géométrie dans un carré de 30 × 30, centré en (15, 15).
const CENTER = 15;
const RING = { radius: 12, width: 1.5 };
const ARROW = {
  width: 2.4,
  segments: [
    [9.5, 15, 19.5, 15],
    [15, 10.5, 19.5, 15],
    [19.5, 15, 15, 19.5],
  ],
};

interface Variant {
  file: string;
  size: number;
  /** Fond plein (icônes recadrées par le téléphone) ou disque sur fond transparent. */
  fullBleed: boolean;
  /** Échelle du filet et de la flèche, pour rester dans la zone visible. */
  scale: number;
}

const variants: Variant[] = [
  { file: 'icon-192.png', size: 192, fullBleed: false, scale: 1 },
  { file: 'icon-512.png', size: 512, fullBleed: false, scale: 1 },
  // Android peut recadrer jusqu'à un cercle de 80 % de la largeur.
  { file: 'icon-maskable-512.png', size: 512, fullBleed: true, scale: 0.85 },
  // iOS arrondit les coins et n'accepte pas la transparence.
  { file: 'apple-touch-icon.png', size: 180, fullBleed: true, scale: 0.95 },
];

function distanceToSegment(x: number, y: number, [x1, y1, x2, y2]: number[]): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - x1 - t * dx, y - y1 - t * dy);
}

function isWhite(x: number, y: number): boolean {
  const onRing = Math.abs(Math.hypot(x - CENTER, y - CENTER) - RING.radius) <= RING.width / 2;
  return onRing || ARROW.segments.some((s) => distanceToSegment(x, y, s) <= ARROW.width / 2);
}

function rgb(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

/** Pixels RGBA, lissés en prenant 4 × 4 points par pixel. */
function draw({ size, fullBleed, scale }: Variant): Buffer {
  const samples = 4;
  const pixels = Buffer.alloc(size * size * 4);
  const plate = rgb(PLATE);
  const white = rgb(WHITE);

  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let covered = 0;
      let whites = 0;
      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          const x = ((px + (sx + 0.5) / samples) / size) * 30;
          const y = ((py + (sy + 0.5) / samples) / size) * 30;
          if (!fullBleed && Math.hypot(x - CENTER, y - CENTER) > CENTER) continue;
          covered++;
          if (isWhite(CENTER + (x - CENTER) / scale, CENTER + (y - CENTER) / scale)) whites++;
        }
      }
      if (covered === 0) continue;
      const offset = (py * size + px) * 4;
      const share = whites / covered;
      for (let c = 0; c < 3; c++) {
        pixels[offset + c] = Math.round(plate[c] + (white[c] - plate[c]) * share);
      }
      pixels[offset + 3] = Math.round((covered / samples ** 2) * 255);
    }
  }
  return pixels;
}

function chunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
}

function png(size: number, pixels: Buffer): Buffer {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.writeUInt8(8, 8); // 8 bits par canal
  header.writeUInt8(6, 9); // RGBA

  // Chaque ligne est précédée d'un octet de filtre (0 : aucun).
  const rows = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    pixels.copy(rows, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(rows, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function svg(): string {
  const arrow = ARROW.segments.map(([x1, y1, x2, y2]) => `M${x1} ${y1}L${x2} ${y2}`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 30">
  <circle cx="${CENTER}" cy="${CENTER}" r="${CENTER}" fill="${PLATE}"/>
  <circle cx="${CENTER}" cy="${CENTER}" r="${RING.radius}" fill="none" stroke="${WHITE}" stroke-width="${RING.width}"/>
  <path d="${arrow}" fill="none" stroke="${WHITE}" stroke-width="${ARROW.width}" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
`;
}

const outDir = new URL('../public/icons/', import.meta.url);
mkdirSync(outDir, { recursive: true });
for (const variant of variants) {
  writeFileSync(new URL(variant.file, outDir), png(variant.size, draw(variant)));
}
writeFileSync(new URL('favicon.svg', outDir), svg());
console.log(`${variants.length + 1} icônes écrites dans public/icons/`);
