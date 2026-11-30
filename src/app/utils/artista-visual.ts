export interface ArtistaVisual {descricao?:string;foto?:string;autor?:string;licenca?:string;licencaUrl?:string;fonte?:string;wikidata?:string;}
const cache=new Map<string,ArtistaVisual>();
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function texto(v:unknown):string {return typeof v==='string'?new DOMParser().parseFromString(v,'text/html').body.textContent?.trim()||'':'';}
function urlSegura(v:unknown,host:string):string|undefined {try{const u=new URL(String(v));return u.protocol==='https:'&&u.hostname===host&&!u.username&&!u.password&&!u.port?u.href:undefined;}catch{return undefined;}}
export function paisArtista(pais:string):string{try{return /^[A-Z]{2}$/.test(pais)?new Intl.DisplayNames(['pt-BR'],{type:'region'}).of(pais)||pais:'País não informado';}catch{return pais||'País não informado';}}
export function tipoArtista(tipo:string):string{return ({Person:'Artista solo',Group:'Grupo / banda',Orchestra:'Orquestra',Choir:'Coral',Character:'Personagem',Other:'Outro'} as Record<string,string>)[tipo]||'Artista';}
export async function buscarVisuais(ids:string[]):Promise<Record<string,ArtistaVisual>> {
 const validos=[...new Set(ids.filter(id=>uuid.test(id)))].slice(0,12);const faltam=validos.filter(id=>!cache.has(id));
 if(faltam.length){
  const q=`SELECT DISTINCT ?mbid ?item ?desc ?image WHERE { VALUES ?mbid { ${faltam.map(id=>'"'+id+'"').join(' ')} } ?item wdt:P434 ?mbid . OPTIONAL { ?item schema:description ?desc . FILTER(LANG(?desc)="pt") } OPTIONAL { ?item wdt:P18 ?image } } LIMIT 100`;
  try {
   const response=await fetch('https://query.wikidata.org/sparql?'+new URLSearchParams({query:q,format:'json'}),{signal:AbortSignal.timeout(8000),credentials:'omit',headers:{Accept:'application/sparql-results+json'}});
   if(!response.ok)throw new Error('Wikidata');const rows:any[]=(await response.json()).results?.bindings||[];
   const arquivos=new Map<string,string>();const nomes=new Map<string,string>();
   for(const id of faltam){const r=rows.filter(x=>x.mbid?.value===id);const entidades=[...new Set(r.map(x=>x.item?.value))];if(entidades.length!==1)continue;const item=String(entidades[0]).split('/').pop()||'';if(!/^Q\d+$/.test(item))continue;const v:ArtistaVisual={descricao:r.find(x=>x.desc?.value)?.desc.value,wikidata:'https://www.wikidata.org/wiki/'+item};cache.set(id,v);const img=r.find(x=>x.image?.value)?.image.value;try{const u=new URL(img);if(u.hostname!=='commons.wikimedia.org'||!u.pathname.includes('/Special:FilePath/'))continue;const nome='File:'+decodeURIComponent(u.pathname.split('/Special:FilePath/')[1]).replace(/_/g,' ');if(nome.length>250||nome.includes('|'))continue;arquivos.set(id,nome);nomes.set(nome.toLowerCase(),nome);}catch{}}
   if(nomes.size){const params=new URLSearchParams({action:'query',format:'json',formatversion:'2',origin:'*',prop:'imageinfo',iiprop:'url|extmetadata',iiurlwidth:'160',titles:[...nomes.values()].join('|')});const res=await fetch('https://commons.wikimedia.org/w/api.php?'+params,{signal:AbortSignal.timeout(8000),credentials:'omit'});if(res.ok){const pages:any[]=(await res.json()).query?.pages||[];for(const [id,nome] of arquivos){const page=pages.find(p=>String(p.title).replace(/_/g,' ').toLowerCase()===nome.toLowerCase());const info=page?.imageinfo?.[0];const m=info?.extmetadata;const licenca=texto(m?.LicenseShortName?.value);const autor=texto(m?.Artist?.value)||texto(m?.Credit?.value);const foto=urlSegura(info?.thumburl,'upload.wikimedia.org');const fonte=urlSegura(info?.descriptionurl,'commons.wikimedia.org');const licencaUrl=typeof m?.LicenseUrl?.value==='string'?m.LicenseUrl.value:'';if(foto&&fonte&&autor&&/^(CC BY(?:-SA)?\s+[1-4]\.\d|CC0|Public domain)/i.test(licenca)){const l=urlSegura(licencaUrl,'creativecommons.org');cache.set(id,{...cache.get(id),foto,fonte,autor:autor.slice(0,250),licenca,licencaUrl:l});}}}}
  }catch{}
 }
 while(cache.size>200)cache.delete(cache.keys().next().value!);
 return Object.fromEntries(validos.filter(id=>cache.has(id)).map(id=>[id,cache.get(id)!]));
}
