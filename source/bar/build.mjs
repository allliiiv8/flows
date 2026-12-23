import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
// Run inside bar/: npm i --no-save esbuild && node build.mjs  → writes ../src/liquidbar.js
const strip = { name: 'glsl', setup(b) { b.onLoad({ filter: /(shader|glsl|frost|gl)\.ts$/ }, async (a) => { const fs = await import('node:fs'); let t = fs.readFileSync(a.path, 'utf8'); t = t.replace(/`[^`]*`/g, (m) => /void main|vec[234]|float /.test(m) ? m.replace(/[ \t]*\/\/[^\n]*/g, '').replace(/\n[\t ]+/g, '\n').replace(/\n\n+/g, '\n') : m); return { contents: t, loader: 'ts' }; }); } };
const w = await build({ entryPoints: ['src/tab-bar/worker.ts'], bundle: true, format: 'iife', minify: true, write: false, target: 'es2020', plugins: [strip] });
const o = await build({ entryPoints: ['entry.ts'], bundle: true, format: 'iife', globalName: 'LiquidBar', minify: true, write: false, target: 'es2020', define: { WORKER: JSON.stringify(w.outputFiles[0].text) }, plugins: [strip] });
const NAMES = { home: 'Home', tx: 'Transactions', commits: 'Bills', settings: 'Settings' };
const icons = JSON.parse(readFileSync('icons.halala.json', 'utf8'));
const tabs = 'var BARTABS=' + JSON.stringify(Object.keys(NAMES).map((k) => ({ label: NAMES[k], icon: icons[k], href: '#' + k }))) + ';';
const head = "/* Liquid Glass tab bar: the engine from Ali's sales tracker, built on liquid-glass by Dimitry Kozlov (github.com/Dm-code-prog/liquid-glass).\n" + readFileSync('LICENSE', 'utf8').trim() + '\n*/\n';
writeFileSync('../src/liquidbar.js', head + o.outputFiles[0].text.trim() + '\n' + tabs + '\n');
console.log('worker', w.outputFiles[0].text.length, 'all', o.outputFiles[0].text.length);
