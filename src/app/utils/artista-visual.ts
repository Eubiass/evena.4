export interface ArtistaVisual {descricao?:string;foto?:string;autor?:string;licenca?:string;licencaUrl?:string;fonte?:string;wikidata?:string;notoriedade?:number;}
const cache=new Map<string,ArtistaVisual>();
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function texto(v:unknown):string {return typeof v==='string'?new DOMParser().parseFromString(v,'text/html').body.textContent?.trim()||'':'';}
function urlSegura(v:unknown,hosts:string[]):string|undefined {try{const u=new URL(String(v));return u.protocol==='https:'&&hosts.includes(u.hostname)&&!u.username&&!u.password&&!u.port?u.href:undefined;}catch{return undefined;}}
export function paisArtista(pais:string):string{try{return /^[A-Z]{2}$/.test(pais)?new Intl.DisplayNames(['pt-BR'],{type:'region'}).of(pais)||pais:'País não informado';}catch{return pais||'País não informado';}}
export function tipoArtista(tipo:string):string{return ({Person:'Artista solo',Group:'Grupo / banda',Orchestra:'Orquestra',Choir:'Coral',Character:'Personagem',Other:'Outro'} as Record<string,string>)[tipo]||'Artista';}
async function consultar(url:string,params:Record<string,string>,headers:Record<string,string>={}):Promise<any>{const r=await fetch(url+'?'+new URLSearchParams(params),{signal:AbortSignal.timeout(12000),credentials:'omit',headers});if(!r.ok)throw new Error('Catálogo indisponível');return r.json();}
function nomeArquivo(nome:string):string|undefined{const n=nome.replace(/_/g,' ').trim();return n&&n.length<=250&&!n.includes('|')?'File:'+n:undefined;}
function arquivoSparql(img:string):string|undefined{try{const u=new URL(img);return u.hostname==='commons.wikimedia.org'&&u.pathname.includes('/Special:FilePath/')?nomeArquivo(decodeURIComponent(u.pathname.split('/Special:FilePath/')[1])):undefined;}catch{return undefined;}}
async function alternativa(id:string):Promise<{item:string;descricao?:string;arquivo?:string;notoriedade?:number}|undefined>{
 try{
  const api='https://www.wikidata.org/w/api.php';
  const r=await consultar(api,{action:'query',list:'search',srsearch:'haswbstatement:P434='+id,srnamespace:'0',srlimit:'5',format:'json',origin:'*'});
  const ids=(r.query?.search||[]).map((x:any)=>x.title).filter((x:string)=>/^Q\d+$/.test(x));if(!ids.length)return;
  const dados=await consultar(api,{action:'wbgetentities',ids:ids.join('|'),props:'claims|descriptions|sitelinks',languages:'pt|pt-br|en',format:'json',origin:'*'});
  const entidades=(Object.values(dados.entities||{}) as any[]).filter(e=>e.claims?.P434?.some((c:any)=>c.rank!=='deprecated'&&c.mainsnak?.datavalue?.value===id));
  if(entidades.length!==1)return;const e=entidades[0];const imagem=e.claims?.P18?.find((c:any)=>c.rank==='preferred')||e.claims?.P18?.find((c:any)=>c.rank!=='deprecated');const nome=imagem?.mainsnak?.datavalue?.value;
  return {item:e.id,notoriedade:Object.keys(e.sitelinks||{}).length,descricao:e.descriptions?.['pt-br']?.value||e.descriptions?.pt?.value||e.descriptions?.en?.value,arquivo:typeof nome==='string'?nomeArquivo(nome):undefined};
 }catch{return undefined;}
}
export async function buscarVisuais(ids:string[]):Promise<Record<string,ArtistaVisual>> {
 const validos=[...new Set(ids.filter(id=>uuid.test(id)))].slice(0,10);const faltam=validos.filter(id=>!cache.get(id)?.foto);const arquivos=new Map<string,string>();
 if(faltam.length){
  const q=`SELECT DISTINCT ?mbid ?item ?desc ?image ?sites WHERE { VALUES ?mbid { ${faltam.map(id=>'"'+id+'"').join(' ')} } ?item wdt:P434 ?mbid . OPTIONAL { ?item wikibase:sitelinks ?sites } OPTIONAL { ?item schema:description ?desc . FILTER(LANG(?desc)="pt") } OPTIONAL { ?item wdt:P18 ?image } } LIMIT 100`;
  try{
   const response=await consultar('https://query.wikidata.org/sparql',{query:q,format:'json'},{Accept:'application/sparql-results+json'});const rows:any[]=response.results?.bindings||[];
   for(const id of faltam){const r=rows.filter(x=>x.mbid?.value===id);const entidades=[...new Set(r.map(x=>x.item?.value))];if(entidades.length!==1)continue;const item=String(entidades[0]).split('/').pop()||'';if(!/^Q\d+$/.test(item))continue;cache.set(id,{...cache.get(id),descricao:r.find(x=>x.desc?.value)?.desc.value,notoriedade:Number(r.find(x=>x.sites?.value)?.sites.value)||0,wikidata:'https://www.wikidata.org/wiki/'+item});const arquivo=arquivoSparql(r.find(x=>x.image?.value)?.image.value);if(arquivo)arquivos.set(id,arquivo);}
  }catch{}
  await Promise.all(faltam.filter(id=>!arquivos.has(id)).slice(0,3).map(async id=>{const a=await alternativa(id);if(!a||!/^Q\d+$/.test(a.item))return;cache.set(id,{...cache.get(id),descricao:a.descricao||cache.get(id)?.descricao,notoriedade:a.notoriedade,wikidata:'https://www.wikidata.org/wiki/'+a.item});if(a.arquivo)arquivos.set(id,a.arquivo);}));
  if(arquivos.size){try{
   const dados=await consultar('https://commons.wikimedia.org/w/api.php',{action:'query',format:'json',formatversion:'2',origin:'*',prop:'imageinfo',iiprop:'url|extmetadata',iiurlwidth:'250',titles:[...new Set(arquivos.values())].join('|')});const pages:any[]=dados.query?.pages||[];
   for(const [id,nome] of arquivos){const page=pages.find(p=>String(p.title).replace(/_/g,' ').toLowerCase()===nome.toLowerCase());const info=page?.imageinfo?.[0];const m=info?.extmetadata;const licenca=texto(m?.LicenseShortName?.value);const autor=texto(m?.Artist?.value)||texto(m?.Credit?.value);const foto=urlSegura(info?.thumburl,['upload.wikimedia.org','thumb.wikimedia.org']);const fonte=urlSegura(info?.descriptionurl,['commons.wikimedia.org']);const licencaUrl=urlSegura(m?.LicenseUrl?.value,['creativecommons.org']);if(foto&&fonte&&autor&&/^(CC BY(?:-SA)?\s+[1-4]\.\d|CC0|Public domain)/i.test(licenca)){cache.set(id,{...cache.get(id),foto,fonte,autor:autor.slice(0,250),licenca,licencaUrl});}}
  }catch{}}
 }
 while(cache.size>200)cache.delete(cache.keys().next().value!);
 return Object.fromEntries(validos.filter(id=>cache.has(id)).map(id=>[id,cache.get(id)!]));
}
