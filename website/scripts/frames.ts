import path from 'node:path';
import sharp from 'sharp';

/**
 * Make the pictures for places that cannot draw a window around a screenshot:
 * the README on GitHub and npm, and the preview of a shared link.
 */

const website = path.resolve(import.meta.dirname, '..');
const width = 1600;
const height = Math.round((width * 1480) / 2240);
/** The window is 1120 wide in the app's own pixels. */
const scale = width / 1120;

for (const theme of ['light', 'dark'] as const) {
  await (await frame('notes', theme)).toFile(path.join(website, `public/notes-${theme}.png`));
}

const text = (content: string, size: number, color: string, weight = 400) =>
  Buffer.from(`<span font_desc="Instrument Sans ${weight === 700 ? 'Bold ' : ''}${size}" foreground="${color}" letter_spacing="${weight === 700 ? -1500 : 0}">${content}</span>`);
const font = path.join(website, 'node_modules/@fontsource-variable/instrument-sans/files/instrument-sans-latin-wght-normal.woff2');

const shot = await sharp(await (await frame('notes', 'dark')).toBuffer()).resize(1000).extract({ left: 0, top: 0, width: 1000, height: 330 }).toBuffer();
await sharp({ create: { width: 1200, height: 630, channels: 4, background: '#0b0c0d' } })
  .composite([
    { input: await sharp(path.join(website, 'public/favicon.svg'), { density: 300 }).resize(56).toBuffer(), left: 72, top: 60 },
    { input: { text: { text: text('Build desktop apps\nwith Next.js and Electron.', 46, '#f6f6f4', 700).toString(), rgba: true, fontfile: font, width: 1056, dpi: 96 } }, left: 72, top: 148 },
    { input: { text: { text: text('npm create electronext@latest', 20, '#c8f135').toString(), rgba: true, fontfile: font, dpi: 96 } }, left: 148, top: 74 },
    { input: shot, left: 100, top: 300 },
  ])
  .png({ palette: true })
  .toFile(path.join(website, 'public/og.png'));

async function frame(name: string, theme: 'light' | 'dark') {
  const edge = theme === 'light' ? '#00000030' : '#ffffff30';
  const radius = 10 * scale;
  const buttons = ['#ff5f57', '#febc2e', '#28c840'].map((color, index) => `<circle cx="${(22 + index * 20) * scale}" cy="${21 * scale}" r="${6 * scale}" fill="${color}"/>`);
  const mask = `<svg width="${width}" height="${height}"><rect width="100%" height="100%" rx="${radius}"/></svg>`;
  const overlay = `<svg width="${width}" height="${height}">${buttons.join('')}<rect x="0.75" y="0.75" width="${width - 1.5}" height="${height - 1.5}" rx="${radius}" fill="none" stroke="${edge}" stroke-width="1.5"/></svg>`;
  return sharp(path.join(website, `src/assets/app/${name}-${theme}.png`))
    .resize(width, height)
    .composite([
      { input: Buffer.from(mask), blend: 'dest-in' },
      { input: Buffer.from(overlay) },
    ])
    .png({ compressionLevel: 9 });
}
