// Builds dist/power-twin-card.js (one file, Three.js included) from src/.
import * as esbuild from 'esbuild';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url)));
const opts = {
  entryPoints: ['src/index.js'],
  bundle: true,
  format: 'esm',
  minify: true,
  target: 'es2020',
  outfile: 'dist/power-twin-card.js',
  define: { __VERSION__: JSON.stringify(pkg.version) },
  banner: { js: `/* Power Twin Card ${pkg.version} - MIT License - includes three.js (MIT) */` },
  legalComments: 'none',
};
if (process.argv.includes('--watch')) {
  const ctx = await esbuild.context(opts);
  await ctx.watch();
  console.log('watching src/ ...');
} else {
  const r = await esbuild.build({ ...opts, metafile: true });
  const out = Object.entries(r.metafile.outputs)[0];
  console.log('built', out[0], Math.round(out[1].bytes / 1024), 'KiB');
}
