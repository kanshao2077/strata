// Keep the default offline build portable. Pages loads the larger demo separately.
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const read = (name, encoding = 'utf8') =>
  fs.readFileSync(path.join(__dirname, 'src', name), encoding);

const web = process.argv.includes('--web');
const out = path.join(__dirname, web ? 'dist/web' : 'dist');
fs.mkdirSync(out, { recursive: true });

let full = '';
if (web) {
  const image = read('example.webp', null);
  const version = createHash('sha256').update(image).digest('hex').slice(0, 10);
  full = `example-${version}.webp`;
  fs.writeFileSync(path.join(out, full), image);
}
const initial = web ? 'data:image/webp;base64,' + read('preview.webp', 'base64')
                    : 'data:image/png;base64,' + read('example.png', 'base64');
const js = ['editor.js', 'type.js', 'paint.js', 'actions.js']
  .map(name => read(name)).join('\n')
  .replace('DEMO_INITIAL', () => initial)
  .replace('DEMO_FULL', () => full);
const html = read('index.html')
  .replace('<!--TAB_ICONS-->', () => read('tab-icons.html'))
  .replace('img-src data:', web ? "img-src 'self' data:" : 'img-src data:')
  .replace('/*STYLE*/', () => read('ui.css') + '\n' + read('type.css'))
  .replace('/*SCRIPT*/', () => js);
fs.writeFileSync(path.join(out, 'index.html'), html);
