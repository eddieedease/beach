// Bundles src/ + three.js into one self-contained index.html (works offline, by double-click).
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', write: false, target: 'es2022' });
const js = r.outputFiles[0].text.replaceAll('</script', '<\\/script');
writeFileSync('index.html', readFileSync('src/page.html', 'utf8').replace('<!--BUNDLE-->', () => `<script>setTimeout(()=>{${js}},40)</script>`));
console.log('index.html', (js.length / 1024).toFixed(0) + ' kB');
