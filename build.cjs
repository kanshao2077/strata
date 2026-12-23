// Assemble the editor as a portable HTML file without third-party packages.
const fs = require('node:fs');
const path = require('node:path');
const read = (name, encoding = 'utf8') =>
  fs.readFileSync(path.join(__dirname, 'src', name), encoding);

const js = ['editor.js', 'type.js', 'paint.js', 'actions.js']
  .map(name => read(name)).join('\n')
  .replace('DEMO_DATA', () => read('example.png', 'base64'));
const html = read('index.html')
  .replace('<!--TAB_ICONS-->', () => read('tab-icons.html'))
  .replace('/*STYLE*/', () => read('ui.css') + '\n' + read('type.css'))
  .replace('/*SCRIPT*/', () => js);

const out = path.join(__dirname, 'dist');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'index.html'), html);
