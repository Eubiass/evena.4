import { dataEventoValida, agoraBrasilia } from './data-evento';
import { normalizarCep } from './cep-evento';
interface DadosEvento {
 titulo:string;descricao:string;classificacao:string;formato:string;categorias:number[];datas:{dataHora:string;dataHoraFim:string}[];endereco:string;cidade:string;uf:string;cep:string;latitude:number|null;longitude:number|null;nomeEstabelecimento:string;preco:number;linkIngresso:string;linkTransmissao:string;comodidades:string;informacoesAdicionais:string;perguntas:{pergunta:string;resposta:string}[];imagens:string[];
}
function linkValido(v:string):boolean {try{const u=new URL(v);return /^https?:$/.test(u.protocol)&&!!u.hostname&&!u.username&&!u.password&&v.length<=500&&/^https?:\/\//.test(v);}catch{return false;}}
export function errosEvento(f:DadosEvento,teste:boolean,capa:boolean,galeria:number,estados:string[],agora=agoraBrasilia()):Record<string,string>{
 const e:Record<string,string>={};
 if(!f.titulo.trim())e['titulo']='Informe o título do evento.';else if(f.titulo.length>(teste?142:150))e['titulo']='Título muito longo.';
 if(!f.classificacao)e['classificacao']='Selecione a classificação.';
 if(!f.categorias.length)e['categorias']='Selecione pelo menos uma categoria ou estilo.';
 if(!f.descricao.trim())e['descricao']='Escreva a descrição do evento.';else if(f.descricao.length>1000000)e['descricao']='A descrição excede o limite de caracteres.';
 f.datas.forEach((d,i)=>{if(!dataEventoValida(d.dataHora))e['inicio'+i]='Informe a data e o horário de início, com ano entre 1900 e 2100.';if(!dataEventoValida(d.dataHoraFim))e['fim'+i]='Informe a data e o horário de término, com ano entre 1900 e 2100.';else if(dataEventoValida(d.dataHora)&&d.dataHoraFim<=d.dataHora)e['fim'+i]='O término deve ser posterior ao início.';});
 const sessoes=new Set<string>();
 f.datas.forEach((d,i)=>{
  if(!dataEventoValida(d.dataHora)||!dataEventoValida(d.dataHoraFim))return;
  const intervalo=d.dataHora+'/'+d.dataHoraFim;
  if(sessoes.has(intervalo))e['inicio'+i]='Esta sessão já foi adicionada com o mesmo início e término.';
  sessoes.add(intervalo);
 });
 if(f.datas.length && f.datas.every(d=>dataEventoValida(d.dataHoraFim) && d.dataHoraFim<agora))
  e['datas']='Todas as sessões já terminaram. Atualize uma data antes de enviar para aprovação.';
 if(!f.datas.length)e['datas']='Adicione pelo menos uma data.';
 if(f.formato==='PRESENCIAL'){
  if((f.nomeEstabelecimento||'').length>100)e['local']='O nome do local deve ter até 100 caracteres.';
  if(!normalizarCep(f.cep))e['cep']='Informe um CEP válido de oito dígitos.';
  if(!f.endereco.trim())e['endereco']='Informe o endereço.';else if(f.endereco.length>100)e['endereco']='O endereço deve ter até 100 caracteres.';
  if(!estados.includes(f.uf))e['uf']='Selecione um estado válido.';
  if(!f.cidade.trim())e['cidade']='Informe a cidade.';else if(f.cidade.length>50)e['cidade']='A cidade deve ter até 50 caracteres.';
  if(f.latitude===null||f.longitude===null||!Number.isFinite(f.latitude)||!Number.isFinite(f.longitude)||Math.abs(f.latitude)>90||Math.abs(f.longitude)>180)e['mapa']='Marque e confirme o local no mapa.';
 }else if(!linkValido(f.linkTransmissao))e['transmissao']='Informe um link de transmissão válido, começando com https:// ou http://.';
 if(f.preco==null||!Number.isFinite(Number(f.preco))||Number(f.preco)<0||Number(f.preco)>99999999.99)e['preco']='Informe um preço entre R$ 0 e R$ 99.999.999,99.';
 if(!e['preco'] && Number(Number(f.preco).toFixed(2))!==Number(f.preco))e['preco']='Use no máximo duas casas decimais no preço.';
 if(teste&&f.linkIngresso.trim())e['ingresso']='Links de venda de ingressos exigem empresa verificada; deixe este campo vazio.';else if(f.linkIngresso.trim()&&!linkValido(f.linkIngresso))e['ingresso']='Use um link válido, começando com https:// ou http://.';
 if(!capa)e['capa']='Selecione uma imagem de capa.';
 if(f.imagens.length+galeria>10)e['galeria']='A galeria aceita até 10 imagens no total.';
 if((f.comodidades||'').split(',').some(x=>x.trim().length>100))e['comodidades']='Cada comodidade deve ter até 100 caracteres.';
 if((f.informacoesAdicionais||'').length>10000)e['informacoesAdicionais']='Use até 10.000 caracteres.';
 f.perguntas.forEach((p,i)=>{if(!p.pergunta.trim()||p.pergunta.length>300)e['pergunta'+i]='Informe uma pergunta de até 300 caracteres ou remova esta linha.';if(!p.resposta.trim()||p.resposta.length>1000000)e['resposta'+i]='Informe uma resposta válida ou remova esta linha.';});
 return e;
}
export function tipoImagem(b:Uint8Array):string|null {
 if(b.length>=8&&[137,80,78,71,13,10,26,10].every((x,i)=>b[i]===x))return 'image/png';
 if(b.length>=3&&b[0]===255&&b[1]===216&&b[2]===255)return 'image/jpeg';
 if(b.length>=16&&String.fromCharCode(...b.slice(0,4))==='RIFF'&&String.fromCharCode(...b.slice(8,12))==='WEBP'&&['VP8 ','VP8L','VP8X'].includes(String.fromCharCode(...b.slice(12,16))))return 'image/webp';
 return null;
}
export async function imagemConferida(file:File):Promise<File>{
 const prefixo='“'+file.name+'”: ';
 if(!file.size)throw new Error(prefixo+'o arquivo está vazio.');
 if(file.size>5000000)throw new Error(prefixo+'o arquivo ultrapassa 5 MB. Reduza o tamanho e selecione novamente.');
 const tipo=tipoImagem(new Uint8Array(await file.slice(0,16).arrayBuffer()));
 if(!tipo)throw new Error(prefixo+'o conteúdo não é PNG, JPEG ou WebP. Exporte a imagem em um desses formatos; renomear a extensão não converte o arquivo.');
 const ext=tipo==='image/jpeg'?'jpg':tipo.split('/')[1];
 const corrigido=new File([file],file.name.replace(/\.[^.]+$/,'')+'.'+ext,{type:tipo,lastModified:file.lastModified});
 const url=URL.createObjectURL(corrigido);
 try{await new Promise<void>((resolve,reject)=>{const img=new Image();const timer=setTimeout(()=>{img.src='';reject(new Error(prefixo+'não foi possível ler a imagem a tempo.'));},10000);img.onload=()=>{clearTimeout(timer);if(img.naturalWidth&&img.naturalHeight)resolve();else reject(new Error(prefixo+'imagem sem dimensões válidas.'));};img.onerror=()=>{clearTimeout(timer);reject(new Error(prefixo+'imagem corrompida ou incompatível. Exporte novamente.'));};img.src=url;});}
 finally{URL.revokeObjectURL(url);}
 return corrigido;
}
