const fs=require('node:fs'),path=require('node:path');process.chdir(__dirname);
const read=f=>fs.readFileSync('src/'+f,'utf8');
const js=['studies','strategy','people','products','opportunities','network-office','works','council','managers','treasury','recovery','markets43','economy','industry','core','board','net','strategy-ui','people-ui','products-ui','storage','app'].map(f=>read(f+'.js')).join('\n;\n');
new (require('node:vm').Script)(js);
const css=['game','people','products','strategy','controls'].filter(f=>fs.existsSync('src/'+f+'.css')).map(f=>read(f+'.css')).join('\n').replace('CITY_DATA',Buffer.from(read('city.svg')).toString('base64'));
fs.writeFileSync('BranchWars-Core-IIII.html',`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Branch Wars · Core IIII · 4.3</title><style>${css}</style><body><div id="app"></div><div id="connections" hidden></div><dialog id="box"></dialog><div id="toast" role="status"></div><input id="load" type="file" accept=".json" hidden><script>${js.replace(/<\/script/gi,'<\\/script')}</script></body></html>`);
console.log('Built BranchWars-Core-IIII.html');