// 계산 확인 페이지를 HTML 한 파일로 묶는다. 실행: node scripts/build-playground.mjs
import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const result = await build({
  entryPoints: ['playground/main.ts'],
  bundle: true, minify: true, format: 'iife', target: 'es2020', write: false,
});
const js = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = readFileSync('playground/template.html', 'utf8').replace('/*__BUNDLE__*/', () => js);
mkdirSync('playground/dist', { recursive: true });
writeFileSync('playground/dist/saju-check.html', html);
console.log(`playground/dist/saju-check.html ${(html.length / 1024).toFixed(0)} KB`);
