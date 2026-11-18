import sharp from "sharp";

/**
 * Synthetic radiograph-style placeholders for the demo. Clearly watermarked —
 * these are drawings, not clinical images.
 */
export type XrayKind =
  | "knee_ap" | "knee_lat" | "knee_tkr" | "hip_ap" | "hip_thr" | "shoulder_ap"
  | "lspine_lat" | "wrist_ap" | "wrist_plate" | "ankle_ap" | "tibia_nail";

const W = 900;
const H = 1100;

const BONE = `fill="url(#bone)" filter="url(#soft)"`;
const METAL = `fill="#f4f7fa" filter="url(#metal)"`;

const shapes: Record<XrayKind, string> = {
  knee_ap: `
    <path ${BONE} d="M370 0 L530 0 L540 430 Q620 470 640 540 Q600 600 470 590 Q450 560 430 590 Q300 600 260 540 Q280 470 360 430 Z"/>
    <path ${BONE} d="M270 640 Q300 610 450 618 Q600 610 630 640 Q640 690 560 730 L545 1100 L375 1100 L360 730 Q260 690 270 640 Z"/>
    <path ${BONE} d="M625 700 Q660 700 665 760 L650 1100 L615 1100 L610 760 Z" opacity=".8"/>
    <ellipse cx="450" cy="500" rx="70" ry="85" fill="#fff" opacity=".07"/>`,
  knee_lat: `
    <path ${BONE} d="M330 0 L480 0 Q500 300 520 420 Q600 470 590 560 Q520 610 420 590 Q340 560 350 480 Q350 300 330 0 Z"/>
    <path ${BONE} d="M360 640 Q470 615 600 640 Q610 700 560 740 L540 1100 L400 1100 L390 740 Q350 700 360 640 Z"/>
    <ellipse ${BONE} cx="625" cy="470" rx="38" ry="70"/>`,
  knee_tkr: `
    <path ${BONE} d="M370 0 L530 0 L540 430 Q620 470 640 540 Q600 600 470 590 Q450 560 430 590 Q300 600 260 540 Q280 470 360 430 Z"/>
    <path ${METAL} d="M268 520 Q300 455 450 455 Q600 455 632 520 Q620 590 540 600 L540 575 Q450 545 360 575 L360 600 Q280 590 268 520 Z"/>
    <path ${BONE} d="M270 640 Q300 610 450 618 Q600 610 630 640 Q640 690 560 730 L545 1100 L375 1100 L360 730 Q260 690 270 640 Z"/>
    <rect ${METAL} x="275" y="612" width="350" height="26" rx="6"/>
    <path ${METAL} d="M430 638 L470 638 L462 780 L438 780 Z"/>
    <path ${BONE} d="M625 700 Q660 700 665 760 L650 1100 L615 1100 L610 760 Z" opacity=".8"/>`,
  hip_ap: `
    <path ${BONE} d="M80 120 Q300 60 420 260 Q450 330 430 420 Q330 470 250 430 Q150 360 80 300 Z"/>
    <path ${BONE} d="M820 120 Q600 60 480 260 Q450 330 470 420 Q570 470 650 430 Q750 360 820 300 Z"/>
    <circle ${BONE} cx="300" cy="470" r="62"/>
    <circle ${BONE} cx="600" cy="470" r="62"/>
    <path ${BONE} d="M330 500 L390 560 L330 640 L300 1100 L210 1100 L230 600 Z"/>
    <path ${BONE} d="M570 500 L510 560 L570 640 L600 1100 L690 1100 L670 600 Z"/>`,
  hip_thr: `
    <path ${BONE} d="M80 120 Q300 60 420 260 Q450 330 430 420 Q330 470 250 430 Q150 360 80 300 Z"/>
    <path ${BONE} d="M820 120 Q600 60 480 260 Q450 330 470 420 Q570 470 650 430 Q750 360 820 300 Z"/>
    <path ${METAL} d="M240 470 A62 62 0 0 1 362 470 Z"/>
    <circle ${METAL} cx="300" cy="480" r="38"/>
    <circle ${BONE} cx="600" cy="470" r="62"/>
    <path ${BONE} d="M330 500 L390 560 L330 640 L300 1100 L210 1100 L230 600 Z"/>
    <path ${METAL} d="M305 505 L345 545 L300 820 L275 820 L280 560 Z"/>
    <path ${BONE} d="M570 500 L510 560 L570 640 L600 1100 L690 1100 L670 600 Z"/>`,
  shoulder_ap: `
    <path ${BONE} d="M0 160 Q300 120 560 170 Q600 190 590 215 Q300 210 0 230 Z"/>
    <path ${BONE} d="M560 200 Q660 230 700 300 L660 330 Q600 280 545 250 Z"/>
    <circle ${BONE} cx="560" cy="380" r="110"/>
    <path ${BONE} d="M520 450 L640 450 L630 1100 L520 1100 Z"/>
    <path ${BONE} d="M200 230 Q380 260 450 330 Q470 420 430 470 Q300 620 160 780 Q120 500 200 230 Z" opacity=".85"/>`,
  lspine_lat: Array.from({ length: 5 }, (_, i) => {
    const y = 90 + i * 190;
    return `<rect ${BONE} x="300" y="${y}" width="250" height="150" rx="22"/>
      <path ${BONE} d="M550 ${y + 30} L690 ${y + 50} L690 ${y + 110} L550 ${y + 120} Z" opacity=".8"/>`;
  }).join(""),
  wrist_ap: `
    <path ${BONE} d="M300 1100 L310 700 Q320 620 420 600 L470 640 L460 1100 Z"/>
    <path ${BONE} d="M500 1100 L505 690 Q510 630 570 620 Q600 650 590 700 L600 1100 Z"/>
    ${[0, 1, 2, 3].map((i) => `<ellipse ${BONE} cx="${360 + i * 60}" cy="540" rx="30" ry="34"/>`).join("")}
    ${[0, 1, 2, 3].map((i) => `<ellipse ${BONE} cx="${350 + i * 65}" cy="465" rx="30" ry="32"/>`).join("")}
    ${[0, 1, 2, 3, 4].map((i) => `<rect ${BONE} x="${300 + i * 70}" y="${120 + Math.abs(2 - i) * 40}" width="36" height="300" rx="16"/>`).join("")}`,
  wrist_plate: `
    <path ${BONE} d="M300 1100 L310 700 Q320 620 420 600 L470 640 L460 1100 Z"/>
    <path ${METAL} d="M330 640 L450 630 L440 1000 L360 1000 Z" opacity=".95"/>
    ${[0, 1, 2, 3].map((i) => `<rect ${METAL} x="${345 + i * 25}" y="610" width="10" height="90" rx="3"/>`).join("")}
    <path ${BONE} d="M500 1100 L505 690 Q510 630 570 620 Q600 650 590 700 L600 1100 Z"/>
    ${[0, 1, 2, 3].map((i) => `<ellipse ${BONE} cx="${360 + i * 60}" cy="540" rx="30" ry="34"/>`).join("")}
    ${[0, 1, 2, 3, 4].map((i) => `<rect ${BONE} x="${300 + i * 70}" y="${120 + Math.abs(2 - i) * 40}" width="36" height="300" rx="16"/>`).join("")}`,
  ankle_ap: `
    <path ${BONE} d="M330 0 L520 0 L530 640 Q545 700 520 720 L320 720 Q300 690 320 640 Z"/>
    <path ${BONE} d="M590 0 L640 0 L655 700 Q650 770 610 760 L595 700 Z"/>
    <path ${BONE} d="M300 760 Q430 730 600 760 Q620 840 560 880 L360 880 Q290 840 300 760 Z"/>
    <path ${BONE} d="M330 900 L580 900 L620 1100 L290 1100 Z" opacity=".8"/>`,
  tibia_nail: `
    <path ${BONE} d="M360 0 L540 0 L530 1100 L380 1100 Z"/>
    <path ${METAL} d="M440 0 L470 0 L465 1100 L445 1100 Z"/>
    <rect ${METAL} x="380" y="120" width="160" height="12" rx="4"/>
    <rect ${METAL} x="380" y="960" width="160" height="12" rx="4"/>
    <path d="M370 560 L540 520" stroke="#0b0f14" stroke-width="10" opacity=".7"/>
    <path ${BONE} d="M590 0 L630 0 L625 1100 L590 1100 Z" opacity=".75"/>`,
};

export async function renderXray(kind: XrayKind, side: "L" | "R", caption: string): Promise<Buffer> {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <radialGradient id="bg" cx="50%" cy="45%" r="75%">
      <stop offset="0" stop-color="#2a3038"/><stop offset="1" stop-color="#05070a"/>
    </radialGradient>
    <linearGradient id="bone" x1="0" x2="1">
      <stop offset="0" stop-color="#9aa3ad"/><stop offset=".5" stop-color="#d7dde3"/><stop offset="1" stop-color="#8d96a0"/>
    </linearGradient>
    <filter id="soft"><feGaussianBlur stdDeviation="5"/></filter>
    <filter id="metal"><feGaussianBlur stdDeviation="1.2"/></filter>
    <filter id="grain"><feTurbulence baseFrequency=".9" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .06 0"/></filter>
  </defs>
  <rect width="100%" height="100%" fill="url(#bg)"/>
  <g opacity=".92" ${side === "L" ? `transform="translate(${W},0) scale(-1,1)"` : ""}>${shapes[kind]}</g>
  <rect width="100%" height="100%" filter="url(#grain)"/>
  <text x="40" y="80" font-family="Arial, sans-serif" font-size="64" font-weight="700" fill="#e9eef3">${side}</text>
  <text x="${W - 40}" y="${H - 40}" text-anchor="end" font-family="Arial, sans-serif" font-size="22" fill="#9aa3ad">${caption}</text>
  <text x="${W / 2}" y="${H - 80}" text-anchor="middle" font-family="Arial, sans-serif" font-size="26" letter-spacing="4" fill="#e9eef3" opacity=".35">DEMO IMAGE · NOT CLINICAL</text>
</svg>`;
  return sharp(Buffer.from(svg)).jpeg({ quality: 82 }).toBuffer();
}

/** Small implant sticker placeholder. */
export async function renderSticker(brand: string, model: string, size: string, lot: string): Promise<Buffer> {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360">
  <rect width="640" height="360" fill="#f4f1e8"/>
  <rect x="20" y="20" width="600" height="320" rx="10" fill="#fff" stroke="#c8c3b6" stroke-width="2"/>
  <text x="44" y="78" font-family="Arial" font-size="34" font-weight="700" fill="#1d2633">${brand}</text>
  <text x="44" y="124" font-family="Arial" font-size="24" fill="#3a4556">${model}</text>
  <text x="44" y="176" font-family="Arial" font-size="22" fill="#3a4556">SIZE  ${size}</text>
  <text x="44" y="216" font-family="Courier New" font-size="22" fill="#1d2633">LOT  ${lot}</text>
  ${Array.from({ length: 48 }, (_, i) => `<rect x="${44 + i * 11}" y="246" width="${i % 3 ? 4 : 7}" height="64" fill="#1d2633"/>`).join("")}
  <text x="596" y="324" text-anchor="end" font-family="Arial" font-size="14" fill="#9aa3ad">DEMO STICKER</text>
</svg>`;
  return sharp(Buffer.from(svg)).jpeg({ quality: 85 }).toBuffer();
}
