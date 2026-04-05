// generate-icons.ts
import sharp from "sharp";
import { mkdir, writeFile } from "fs/promises";
import { join } from "path";

const source = process.argv[2];
if (!source) {
  console.error("Usage: bun run generate-icons.ts <source.png>");
  process.exit(1);
}

const outDir = "icon.iconset";
await mkdir(outDir, { recursive: true });

// macOS sizes
const macSizes = [
  { name: "icon_16x16.png", size: 16 },
  { name: "icon_16x16@2x.png", size: 32 },
  { name: "icon_32x32.png", size: 32 },
  { name: "icon_32x32@2x.png", size: 64 },
  { name: "icon_128x128.png", size: 128 },
  { name: "icon_128x128@2x.png", size: 256 },
  { name: "icon_256x256.png", size: 256 },
  { name: "icon_256x256@2x.png", size: 512 },
  { name: "icon_512x512.png", size: 512 },
  { name: "icon_512x512@2x.png", size: 1024 },
];

const img = sharp(source);
const meta = await img.metadata();
console.log(`Source: ${meta.width}x${meta.height}`);

await Promise.all(
  macSizes.map(({ name, size }) =>
    sharp(source)
      .resize(size, size, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toFile(join(outDir, name))
      .then(() => console.log(`  ${name} (${size}x${size})`))
  )
);

// --- Generate .ico for Windows ---
const icoSizes = [16, 32, 48, 256];
const pngBuffers: Buffer[] = [];

for (const size of icoSizes) {
  const buf = await sharp(source)
    .resize(size, size, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();
  pngBuffers.push(buf);
}

// ICO file format: header + directory entries + image data
const headerSize = 6;
const dirEntrySize = 16;
const dataOffset = headerSize + dirEntrySize * pngBuffers.length;

const header = Buffer.alloc(headerSize);
header.writeUInt16LE(0, 0);                    // reserved
header.writeUInt16LE(1, 2);                    // type: 1 = ICO
header.writeUInt16LE(pngBuffers.length, 4);    // image count

const dirEntries: Buffer[] = [];
let offset = dataOffset;

for (let i = 0; i < pngBuffers.length; i++) {
  const entry = Buffer.alloc(dirEntrySize);
  const size = icoSizes[i] === 256 ? 0 : icoSizes[i]; // 256 = 0 in ICO spec
  entry.writeUInt8(size, 0);                   // width
  entry.writeUInt8(size, 1);                   // height
  entry.writeUInt8(0, 2);                      // color palette
  entry.writeUInt8(0, 3);                      // reserved
  entry.writeUInt16LE(1, 4);                   // color planes
  entry.writeUInt16LE(32, 6);                  // bits per pixel
  entry.writeUInt32LE(pngBuffers[i].length, 8);  // image size
  entry.writeUInt32LE(offset, 12);             // data offset
  dirEntries.push(entry);
  offset += pngBuffers[i].length;
}

const ico = Buffer.concat([header, ...dirEntries, ...pngBuffers]);
await writeFile("icon.ico", ico);
console.log("\n  icon.ico (16, 32, 48, 256)");

console.log("\nDone!");
