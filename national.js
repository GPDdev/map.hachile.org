// Shared by the offline index builder and the browser. Keys are strings, including leading zeros.
export const shanghai='3101'
export const regionIds=['7100','8100','8200']
export function districtOf(code){return code.slice(0,6)}
export const simple=value=>value.toLowerCase().replace(/[\s'’\-]/g,'')
  .replace(/[區鎮鄉東灣閔楊陽臺門廣寧長內慶縣園頭雲貴龍萬瀋鄭蘭烏義鳳華莊寮濱廈]/g,c=>
    '区镇乡东湾闵杨阳台门广宁长内庆县园头云贵龙万沈郑兰乌义凤华庄寮滨厦'['區鎮鄉東灣閔楊陽臺門廣寧長內慶縣園頭雲貴龍萬瀋鄭蘭烏義鳳華莊寮濱廈'.indexOf(c)])
export function bucket(text){
  const roman=/^[a-z]/.test(text)
  const n=roman?4:2
  if(text.length<n||/^\d+$/.test(text))return ''
  let h=0
  for(let i=0;i<n;i++)h=(h*31+text.charCodeAt(i))%193
  return (roman?'p':'z')+h
}
export function expand(raw){
  const aliases=raw.aliases||{}
  function item([code,name,py,kind]){
    return {code,name,py,kind,alias:aliases[name]}
  }
  const districts=raw.districts.map(([code,name,py,rows])=>({
    code,name,py,alias:aliases[name],towns:rows.map(r=>({...item(r),units:r[4].map(item)}))
  }))
  return {...raw,districts}
}
export function nodeByCode(raw,code){
  const district=raw.districts.find(d=>d[0]===districtOf(code))
  const town=district?.[3].find(t=>t[0]===code.slice(0,9))
  if(!town)return
  const unit=code.length===12?town[4].find(v=>v[0]===code):null
  if(code.length===12&&!unit)return
  return [code,(unit||town)[1],unit?town[1]:'']
}
