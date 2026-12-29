import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {Script} from 'node:vm';
const root=path.dirname(fileURLToPath(import.meta.url));
const read=file=>fs.readFile(path.join(root,'dist',file),'utf8');
const asset='data:image/png;base64,'+(await fs.readFile(path.join(root,'dist/assets/vitya.png'))).toString('base64');
const sources=await Promise.all(['model.js','renderer.js','game.js'].map(read));
const script=sources.map(s=>s.replace(/^import .*?;\r?\n/gm,'').replace(/^export /gm,'')).join('\n\n').replaceAll('assets/vitya.png',asset);
new Script(script,{filename:'groshev-standalone.js'});
const css=await read('style.css');
const html=(await read('index.html')).replace('<link rel="stylesheet" href="style.css">',`<style>${css}</style>`).replace('src="assets/vitya.png"',`src="${asset}"`).replace('<script type="module" src="game.js"></script>',`<script type="module">${script.replaceAll('</script','<\\/script')}</script>`);
const out=path.join(root,'Грошев токарь — новогодняя смена.html');
await fs.writeFile(out,html,'utf8');
console.log(out);

