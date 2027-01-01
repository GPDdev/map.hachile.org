import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
for (const [id,lang] of Object.entries({zh:'zh-CN',fz:'zh-TW',en:'en',ja:'ja',ko:'ko',fr:'fr',it:'it',de:'de'})) {
  const base=id==='zh'?'./':'../',folder=id==='zh'?'.':id
  const name = id==='zh'?'区划图志':id==='fz'?'區劃圖志':'Hachile Atlas'
  const title=JSON.parse(fs.readFileSync('lang/'+id+'.json','utf8')).meta
  fs.mkdirSync(folder,{recursive:true})
  fs.writeFileSync(folder+'/index.html',`<!DOCTYPE html>
<html lang="${lang}" data-locale="${id}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${name} | ${title}</title>
<meta name="description" content="${title}">
<meta name="theme-color" content="#ffffff">
<link rel="icon" href="${base}icon.svg">
<link rel="stylesheet" href="${base}style.css">
<link rel="preload" href="${base}data/catalog.json" as="fetch" crossorigin>
<script type="module" src="${base}app.js"></script>
</head>
<body>
<div id="boot"><img src="${base}icon.svg" alt=""><b>${name}</b><span aria-label="Loading"></span></div>
<div id="app"></div>
<dialog id="dialog"></dialog>
<div id="toast" role="status"></div>
<noscript>Please enable JavaScript.</noscript>
</body>
</html>
`)
}
