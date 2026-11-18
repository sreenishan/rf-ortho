// Generates PWA icons from an inline SVG (run once: node scripts/icons.mjs).
import sharp from "sharp";
const bone = (pad) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="${pad ? 0 : 112}" fill="#0f766e"/>
  <g transform="translate(${pad ? 136 : 106},${pad ? 136 : 106}) scale(${pad ? 10 : 12.5})" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M17 10c.7-.7 1.69 0 2.5 0a2.5 2.5 0 1 0 0-5 .5.5 0 0 1-.5-.5 2.5 2.5 0 1 0-5 0c0 .81.7 1.8 0 2.5l-7 7c-.7.7-1.69 0-2.5 0a2.5 2.5 0 0 0 0 5c.28 0 .5.22.5.5a2.5 2.5 0 1 0 5 0c0-.81-.7-1.8 0-2.5Z"/>
  </g></svg>`;
await sharp(Buffer.from(bone(false))).resize(192).png().toFile("public/icons/icon-192.png");
await sharp(Buffer.from(bone(false))).resize(512).png().toFile("public/icons/icon-512.png");
await sharp(Buffer.from(bone(true))).resize(512).png().toFile("public/icons/icon-maskable-512.png");
await sharp(Buffer.from(bone(false))).resize(180).png().toFile("public/icons/apple-touch-icon.png");
console.log("icons written");
