// Recreate the public asset bundle for the custom domain without publishing tools or build inputs.
import {mkdirSync, copyFileSync, readdirSync, readFileSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const languages=['zh','fz','en','ja','ko','de','fr','it']
const entries=['index.html','icon.svg','app.js','map.js','basemap.js','national.js','style.css']
const source=JSON.parse(readFileSync('lang/zh.json','utf8'))
for(const l of languages){
  const filename='lang/'+l+'.json'
  const doc=JSON.parse(readFileSync(filename,'utf8'))
  if(Object.keys(doc).length!==Object.keys(source).length||Object.keys(source).some(k=>!doc[k]?.trim()))throw Error(filename+' is incomplete')
  entries.push(filename)
  if(l!=='zh')entries.push(l+'/index.html')
}
for(const file of readdirSync('data',{recursive:true}).filter(k=>k.endsWith('.json')||k.endsWith('.bin')))entries.push(join('data',file))
for(const file of entries){
  mkdirSync(dirname('dist/'+file),{recursive:true})
  copyFileSync(file,'dist/'+file)
}
console.log('Staged',entries.length,'public assets.')
