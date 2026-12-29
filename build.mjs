import { readFileSync, writeFileSync } from 'node:fs';

const read = name => readFileSync(new URL(name, import.meta.url), 'utf8').replace(/\r\n?/g, '\n');
const html = read('index.html')
  .replace('<link rel="stylesheet" href="styles.css">', () => '<style>\n' + read('styles.css') + '</style>')
  .replace(/<script src="([\w.]+)"><\/script>/g, (_, file) => '<script>\n' + read(file) + '</script>');

if (html.includes('<script src=') || html.includes('<link rel="stylesheet"')) {
  throw new Error('Unbundled resources remain in the page.');
}
writeFileSync(new URL('rowcheck.html', import.meta.url), html);
console.log('Built rowcheck.html');
