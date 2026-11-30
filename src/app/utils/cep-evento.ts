export type EnderecoCep = {cep:string; rua:string; bairro:string; cidade:string; uf:string};
export type PontoCep = {latitude:number;longitude:number};

export function normalizarCep(valor:unknown):string|null {
  const texto=String(valor??'').trim();
  if(!/^[\d\s.-]+$/.test(texto))return null;
  const digitos=texto.replace(/\D/g,'');
  if(digitos.length!==7&&digitos.length!==8)return null;
  const cep=digitos.padStart(8,'0');
  return /^0+$/.test(cep)?null:cep;
}
export function formatarCep(cep:string):string {return cep.slice(0,5)+'-'+cep.slice(5);}
export function textoLocal(valor:unknown):string {
  return String(valor??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\bav\.?\s+/g,'avenida ').replace(/\br\.?\s+/g,'rua ').replace(/[^a-z0-9]+/g,' ').trim();
}
export function ruaSemNumero(valor:string):string {
  return valor.replace(/\s+-\s+(?:ate|até|de|lado|a partir).*$/i,'').replace(/[,;]\s*\d.*$/,'').replace(/\s+\d+\s*$/,'').trim();
}
export function mesmaRua(a:string,b:string):boolean {return !!a&&!!b&&textoLocal(ruaSemNumero(a))===textoLocal(ruaSemNumero(b));}
export function divergeEndereco(d:EnderecoCep,endereco:string,cidade:string,uf:string):boolean {
  return (!!d.rua&&!!endereco.trim()&&!mesmaRua(d.rua,endereco))|| (!!cidade.trim()&&textoLocal(cidade)!==textoLocal(d.cidade)) || (!!uf.trim()&&uf.toUpperCase()!==d.uf);
}
export function numeroEndereco(endereco:string,rua:string):string {
  if(!mesmaRua(endereco,rua))return '';
  return endereco.match(/(?:,\s*|\s+)(\d+[a-z]?)\s*$/i)?.[1]||'';
}
export const ESTADOS:Record<string,string>={AC:'Acre',AL:'Alagoas',AP:'Amapá',AM:'Amazonas',BA:'Bahia',CE:'Ceará',DF:'Distrito Federal',ES:'Espírito Santo',GO:'Goiás',MA:'Maranhão',MT:'Mato Grosso',MS:'Mato Grosso do Sul',MG:'Minas Gerais',PA:'Pará',PB:'Paraíba',PR:'Paraná',PE:'Pernambuco',PI:'Piauí',RJ:'Rio de Janeiro',RN:'Rio Grande do Norte',RS:'Rio Grande do Sul',RO:'Rondônia',RR:'Roraima',SC:'Santa Catarina',SP:'São Paulo',SE:'Sergipe',TO:'Tocantins'};
export function enderecoPostal(raw:any,cep:string):EnderecoCep|null {
  if(!raw||raw.erro||normalizarCep(raw.cep)!==cep)return null;
  const uf=String(raw.uf??raw.state??'').toUpperCase();
  const cidade=String(raw.localidade??raw.city??'').trim();
  if(!ESTADOS[uf]||!cidade)return null;
  return {cep,rua:ruaSemNumero(String(raw.logradouro??raw.street??'')),bairro:String(raw.bairro??raw.neighborhood??''),cidade,uf};
}
export function consultaMapa(d:EnderecoCep,numero:string):URLSearchParams {
  const q=[numero?`${d.rua}, ${numero}`:d.rua,d.bairro,d.cidade,ESTADOS[d.uf],'Brasil'].filter(Boolean).join(', ');
  return new URLSearchParams({q,format:'jsonv2',addressdetails:'1',countrycodes:'br',limit:'5','accept-language':'pt-BR'});
}
function bairroIgual(a:unknown,b:string):boolean {const x=textoLocal(a),y=textoLocal(b.replace(/\s*\([^)]*\)/g,''));return !!x&&!!y&&x===y;}
export function resultadoMapa(itens:any,d:EnderecoCep,numero:string):PontoCep|null {
  if(!Array.isArray(itens)||!d.rua)return null;
  const resultados=itens.flatMap(x=>{
    const a=x?.address;
    if(!a||a.country_code!=='br')return [];
    const rua=a.road??a.pedestrian??a.residential??a.footway??a.cycleway??(x.category==='highway'?x.name:'');
    if(!mesmaRua(String(rua??''),d.rua))return [];
    if(![a.city,a.town,a.village,a.municipality,a.city_district].some(c=>textoLocal(c)===textoLocal(d.cidade)))return [];
    if(a['ISO3166-2-lvl4']&&a['ISO3166-2-lvl4']!==`BR-${d.uf}`)return [];
    if(a.state&&textoLocal(a.state)!==textoLocal(ESTADOS[d.uf]))return [];
    const postal=normalizarCep(a.postcode);
    const numeroIgual=!!numero&&String(a.house_number??'').toLowerCase()===numero.toLowerCase();
    const bairro=!!d.bairro&&[a.suburb,a.neighbourhood,a.quarter,a.city_district].some(v=>bairroIgual(v,d.bairro));
    if(postal&&postal!==d.cep&&!numeroIgual&&!bairro)return [];
    if(x.lat==null||x.lon==null||String(x.lat).trim()===''||String(x.lon).trim()==='')return [];
    const latitude=Number(x.lat),longitude=Number(x.lon);
    if(!Number.isFinite(latitude)||!Number.isFinite(longitude)||Math.abs(latitude)>90||Math.abs(longitude)>180||(latitude===0&&longitude===0))return [];
    return [{ponto:{latitude,longitude},score:(numeroIgual?8:0)+(postal===d.cep?4:0)+(bairro?2:0)}];
  }).sort((a,b)=>b.score-a.score);
  return resultados[0]?.ponto??null;
}

export function consultaRua(d:EnderecoCep,numero:string):URLSearchParams {
  return new URLSearchParams({street:[numero,d.rua].filter(Boolean).join(' '),city:d.cidade,state:ESTADOS[d.uf],country:'Brasil',countrycodes:'br',format:'jsonv2',addressdetails:'1',limit:'8','accept-language':'pt-BR'});
}
export function consultaPhoton(d:EnderecoCep,numero:string):URLSearchParams {
  return new URLSearchParams({q:[d.rua,numero,d.cidade,ESTADOS[d.uf],'Brasil'].filter(Boolean).join(', '),limit:'8',lang:'pt'});
}
export function resultadoPhoton(raw:any,d:EnderecoCep,numero:string):PontoCep|null {
  if(!Array.isArray(raw?.features))return null;
  return resultadoMapa(raw.features.map((f:any)=>{const a=f?.properties??{},c=f?.geometry?.coordinates??[];return {lat:c[1],lon:c[0],category:a.osm_key,name:a.name,address:{country_code:String(a.countrycode??'').toLowerCase(),road:a.street??(a.type==='street'||a.osm_key==='highway'?a.name:''),city:a.city,town:a.town,municipality:a.county,state:a.state,postcode:a.postcode,house_number:a.housenumber,suburb:a.district,neighbourhood:a.locality}};}),d,numero);
}
export function consultaRegiao(d:EnderecoCep):URLSearchParams {
  return new URLSearchParams({q:[d.bairro.replace(/\s*\([^)]*\)/g,''),d.cidade,ESTADOS[d.uf],'Brasil'].filter(Boolean).join(', '),format:'jsonv2',addressdetails:'1',countrycodes:'br',limit:'8','accept-language':'pt-BR'});
}
export function resultadoRegiao(itens:any,d:EnderecoCep):{ponto:PontoCep;zoom:number}|null {
  if(!Array.isArray(itens))return null;
  const resultados=[];
  for(const x of itens){const a=x?.address;if(!a||a.country_code!=='br'||(a.state&&textoLocal(a.state)!==textoLocal(ESTADOS[d.uf]))||(a['ISO3166-2-lvl4']&&a['ISO3166-2-lvl4']!==`BR-${d.uf}`))continue;
    const cidade=['city','town','village','municipality'].includes(x.addresstype)&&textoLocal(x.name)===textoLocal(d.cidade);
    if(!cidade&&![a.city,a.town,a.village,a.municipality].some(v=>textoLocal(v)===textoLocal(d.cidade)))continue;
    const bairro=['suburb','neighbourhood','quarter','city_district'].includes(x.addresstype)&&[a.suburb,a.neighbourhood,a.quarter,a.city_district,x.name].some(v=>bairroIgual(v,d.bairro));
    if(!bairro&&!cidade)continue;
    if(x.lat==null||x.lon==null||String(x.lat).trim()===''||String(x.lon).trim()==='')continue;
    const latitude=Number(x.lat),longitude=Number(x.lon);if(!Number.isFinite(latitude)||!Number.isFinite(longitude)||Math.abs(latitude)>90||Math.abs(longitude)>180||(latitude===0&&longitude===0))continue;
    resultados.push({ponto:{latitude,longitude},zoom:bairro?15:12});
  }return resultados.sort((a,b)=>b.zoom-a.zoom)[0]??null;
}
