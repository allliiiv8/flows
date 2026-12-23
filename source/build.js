// يجمع التطبيق في ملف index.html واحد + sw.js
const fs = require('fs');
const path = require('path');
const src = (f) => fs.readFileSync(path.join(__dirname, 'src', f), 'utf8');
const svg = src('icon.svg').trim();
const png = fs.readFileSync(path.join(__dirname, 'src', 'icon-180.png')).toString('base64');
const header = '/* هللة — كل الكود في هذا الملف. البيانات محلية في IndexedDB ولا يتصل بأي سيرفر. */\n';
let html = src('shell.html')
  .replace('{{ICON_PNG}}', png)
  .replace('{{ICON_SVG}}', encodeURIComponent(svg).replace(/'/g, '%27'))
  .replace('{{CSS}}', () => src('style.css').trim())
  .replace('{{PARSER}}', () => header + src('parser.js').trim())
  .replace('{{BAR}}', () => src('liquidbar.js').trim())
  .replace('{{APP}}', () => src('app.js').trim());
if (/\{\{[A-Z_]+\}\}/.test(html)) throw new Error('placeholder left');
fs.mkdirSync(path.join(__dirname, 'dist'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'dist', 'index.html'), html);
fs.writeFileSync(path.join(__dirname, 'dist', 'sw.js'), src('sw.js'));
console.log('index.html', (html.length / 1024).toFixed(1) + ' KB');
