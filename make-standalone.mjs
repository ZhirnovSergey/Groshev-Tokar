import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {Script} from 'node:vm';
const root=path.dirname(fileURLToPath(import.meta.url));
const read=file=>fs.readFile(path.join(root,'dist',file),'utf8');
const asset='data:image/png;base64,'+(await fs.readFile(path.join(root,'dist/assets/vitya.png'))).toString('base64');
const music='data:audio/mp4;base64,'+(await fs.readFile(path.join(root,'dist/assets/sounds/workshop-background.m4a'))).toString('base64');
const sources=await Promise.all(['model.js','renderer.js','game.js'].map(read));
const script=sources.map(s=>s.replace(/^import .*?;\r?\n/gm,'').replace(/^export /gm,'')).join('\n\n');
new Script(script,{filename:'groshev-standalone.js'});
const css=await read('style.css');
let template=await fs.readFile(path.join(root,'index.html'),'utf8');
for(const filename of ['StartGame.ogg','NewOrder.ogg','NewOrder2.ogg','NewOrder3.ogg','NewOrder4.ogg','TimeEnd1.ogg','TimeEnd2.ogg','Good1.ogg','Good2.ogg','Good3.ogg','Good4.ogg']){
  const clip='data:audio/ogg;base64,'+(await fs.readFile(path.join(root,'dist/assets/sounds',filename))).toString('base64');
  template=template.replace(`src="dist/assets/sounds/${filename}"`,`src="${clip}"`);
}
const html=template.replace('<link rel="stylesheet" href="dist/style.css">',`<style>${css}</style>`).replace('src="dist/assets/vitya.png"',`src="${asset}"`).replace('src="dist/assets/sounds/workshop-background.m4a"',`src="${music}"`).replace('<script type="module" src="dist/game.js"></script>',`<script type="module">${script.replaceAll('</script','<\\/script')}</script>`);
const out=path.join(root,'Грошев токарь — новогодняя смена.html');
await fs.writeFile(out,html,'utf8');
console.log(out);
