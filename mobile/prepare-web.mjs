import { copyFile, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const output = new URL('./www/', import.meta.url);
const temp = new URL('./www-building/', import.meta.url);
const assets = [
  'cloud.js', 'models.js', 'visualizer.js', 'icon.svg',
  'icon-192.png', 'icon-512.png', 'manifest.webmanifest',
];

await rm(temp, { recursive: true, force: true });
await mkdir(temp);
try {
  await Promise.all(assets.map(file => copyFile(new URL(file, root), new URL(file, temp))));
  const html = await readFile(new URL('index.html', root), 'utf8');
  const page = html.replace(/<script defer src="\.\/pwa\.js[^"]*"><\/script>/, '');
  if (html === page) throw new Error('The web install script was not found');
  await writeFile(new URL('index.html', temp), page.replace('id="appDownload"', 'id="appDownload" hidden'));
  await rm(output, { recursive: true, force: true });
  await rename(temp, output);
} finally {
  await rm(temp, { recursive: true, force: true });
}
