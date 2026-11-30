import { recortarImagem } from '../../utils/recorte-imagem';
import { Component, inject, signal, OnInit, OnDestroy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom, timeout } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { API_URL, imagemUrl } from '../../config/api.config';
import { Header } from '../../shared/components/header/header';
import { nomeCategoria, CATEGORIAS_EVENTO, ESTADOS_BR, COMODIDADES_EVENTO } from '../../utils/catalogo-eventos';
import { Footer } from '../../shared/components/footer/footer';
import { EnderecoCep, normalizarCep, formatarCep, mesmaRua } from '../../utils/cep-evento';
import { relevanciaArtista, pontuacaoArtista } from '../../utils/busca-artista';
import { buscarVisuais, ArtistaVisual, paisArtista, tipoArtista } from '../../utils/artista-visual';
import { dataEventoValida } from '../../utils/data-evento';
import { errosEvento, imagemConferida } from '../../utils/validacao-evento';
import { LocalEventoMapa } from '../../shared/components/local-evento-mapa/local-evento-mapa';
interface ArtistaExterno {mbid:string;nome:string;pais:string;descricao:string;tipo:string;}
interface Data {id?:number;dataHora:string;dataHoraFim:string;}
interface Pergunta {id?:number;pergunta:string;resposta:string;}
interface Form {titulo:string;descricao:string;informacoesAdicionais:string;classificacao:string;formato:string;preco:number;linkIngresso:string;linkTransmissao:string;categoria:number;categorias:number[];datas:Data[];endereco:string;cidade:string;uf:string;cep:string;latitude:number|null;longitude:number|null;nomeEstabelecimento:string;comodidades:string;capa:string;banner:string;imagens:string[];planta:string;artistas:number[];pergunta:string;resposta:string;perguntas:Pergunta[];nomesArtistas:string[];artistasExternos:ArtistaExterno[];}
const vazio=():Form=>({titulo:'',descricao:'',informacoesAdicionais:'',classificacao:'Livre',formato:'PRESENCIAL',preco:0,linkIngresso:'',linkTransmissao:'',categoria:0,categorias:[],datas:[{dataHora:'',dataHoraFim:''}],endereco:'',cidade:'',uf:'SP',cep:'',latitude:null,longitude:null,nomeEstabelecimento:'',comodidades:'',capa:'',banner:'',imagens:[],planta:'',artistas:[],pergunta:'',resposta:'',perguntas:[],nomesArtistas:[],artistasExternos:[]});
@Component({selector:'app-criar-evento',standalone:true,imports:[FormsModule,RouterLink,Header,Footer,LocalEventoMapa],templateUrl:'./criar-evento.html',styleUrl:'./criar-evento.css',styles:[`.artistas-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,250px),1fr));gap:12px;margin:12px 0}.artista-card{display:flex;flex-direction:column;gap:8px;border:1px solid #dcd3ed;border-radius:14px;background:#faf8fd;padding:12px;min-width:0;color:#301c65}.artista-dados{display:flex;align-items:center;gap:12px;min-width:0}.artista-avatar{width:86px;height:86px;flex:0 0 86px;object-fit:cover;border-radius:12px;background:#e9e1f8;display:grid;place-items:center;font-weight:700;font-size:1.4rem;color:#52318a}.artista-info{min-width:0;overflow-wrap:anywhere}.artista-info p{font-size:.85rem;margin:4px 0;color:#504568}.artista-creditos{font-size:.69rem;color:#54466b;overflow-wrap:anywhere}.artista-creditos a{color:#50318b}.artista-card button{width:100%;margin-top:auto}.categorias-form details[open]>summary{margin-bottom:8px}.v4-panel [aria-invalid=true]{border:2px solid #b42343!important;outline-offset:2px}.v4-panel fieldset[aria-invalid=true],.v4-panel .local-invalido{border:2px solid #b42343!important;border-radius:10px;padding:10px}.campo-erro:empty{display:none}.campo-erro{display:block;color:#a51e3d!important;font-size:.88rem;font-weight:500;margin:5px 0;line-height:1.4;overflow-wrap:anywhere}.erros-evento{background:#ffedf1;color:#941c36;border-radius:10px;padding:14px 18px;margin:12px 0}.erros-evento a{color:#941c36;text-decoration:underline}.v4-panel [tabindex="-1"]:focus{outline:3px solid #6a409f;outline-offset:3px}`]})
export class CriarEvento implements OnInit, OnDestroy {
 visuaisArtistas=signal<Record<string,ArtistaVisual>>({}); paisArtista=paisArtista; tipoArtista=tipoArtista;
 fotoArtistaFalhou(id:string){this.visuaisArtistas.update(v=>({...v,[id]:{...v[id],foto:undefined}}));}
 private camposVistos=new Set<string>(); tentouRevisar=false; errosImagens=signal<Record<string,string>>({}); falhasEnvio=signal<Record<string,string>>({}); imagensVerificando=signal(0); private versoesImagem:Record<string,number>={}; private destruido=false;
 get errosFormulario(){const e={...errosEvento(this.f,false,!!(this.capa||this.f.capa),this.galeria.length,this.estados),...this.errosImagens()};if(!this.categorias().length)e['categorias']='O catálogo de categorias não carregou. Atualize a lista e tente novamente.';else if(this.f.categorias.some(id=>!this.categorias().some(c=>c.id===id)))e['categorias']='Uma categoria do rascunho não está mais disponível. Selecione uma categoria da lista.';return e;}
 get listaErros(){return Object.entries(this.errosFormulario);}
 tocar(campo:string){this.camposVistos.add(campo);}
 erroCampo(campo:string){return (this.tentouRevisar||this.camposVistos.has(campo)?this.errosFormulario[campo]:'')||this.falhasEnvio()[campo]||'';}
 irCampo(campo:string){this.revisao=false;setTimeout(()=>{const el=document.getElementById('evento-'+campo);if(el){el.scrollIntoView({block:'center',behavior:'smooth'});el.focus({preventScroll:true});}},0);}
 private erroImagem(campo:string,mensagem:string){this.errosImagens.update(e=>{const r={...e};if(mensagem)r[campo]=mensagem;else delete r[campo];return r;});}
 private limparFalha(campo:string){this.falhasEnvio.update(e=>{const r={...e};delete r[campo];return r;});}
 private http=inject(HttpClient);auth=inject(AuthService);private route=inject(ActivatedRoute);private router=inject(Router);
 f=vazio(); categorias=signal<any[]>([]); artistas=signal<any[]>([]); erro=signal(''); aviso=signal(''); ocupado=signal(false); pronto=signal(false); id=Number(this.route.snapshot.paramMap.get('id'))||0; empresa=this.auth.getSessao()?.empresa; original:any;
 capa:File|null=null; banner:File|null=null; planta:File|null=null; galeria:File[]=[];
 imagemUrl=imagemUrl; estados=ESTADOS_BR; recursos=COMODIDADES_EVENTO; nomeCategoria=nomeCategoria; revisao=false; novoArtista=''; resultadosArtistas=signal<ArtistaExterno[]>([]); buscandoArtistas=signal(false); mensagemArtistas=signal(''); private buscaArtistaId=0; private timerArtista:ReturnType<typeof setTimeout>|undefined; fotosArtistasCarregando=signal(false); cidades=signal<string[]>([]); private consultaCidade=0; previews:Record<string,string>={}; galeriaPreviews:string[]=[];
 get grupos(){const tipos=[...new Set(this.categorias().map(c=>nomeCategoria(c.tipo)))];return [...CATEGORIAS_EVENTO.filter(t=>tipos.includes(t)),...tipos.filter(t=>!CATEGORIAS_EVENTO.includes(t))].map(tipo=>({tipo,itens:this.categorias().filter(c=>nomeCategoria(c.tipo)===tipo).sort((a,b)=>a.estilo==='Geral'?-1:b.estilo==='Geral'?1:String(a.estilo).localeCompare(b.estilo,'pt-BR'))}));}
 get categoriasSelecionadas(){return this.categorias().filter(c=>this.f.categorias.includes(c.id)).map(c=>nomeCategoria(c.tipo)+(c.estilo==='Geral'?'':' · '+c.estilo)).join(', ');}
 get atracoesSelecionadas(){return [...this.artistas().filter(a=>this.f.artistas.includes(a.id)).map(a=>a.nome),...this.f.nomesArtistas,...this.f.artistasExternos.map(a=>a.nome)];}
 alternarCategoria(id:number,marcado:boolean){this.tocar('categorias');this.limparFalha('categorias');this.f.categoria=0;this.f.categorias=marcado?[...new Set([...this.f.categorias,id])]:this.f.categorias.filter(c=>c!==id);this.salvarRascunho();}
 recursoMarcado(r:string){return this.f.comodidades.split(',').map(x=>x.trim().toLowerCase()).includes(r.toLowerCase());}
 alternarRecurso(r:string,marcado:boolean){const itens=this.f.comodidades.split(',').map(x=>x.trim()).filter(Boolean).filter(x=>x.toLowerCase()!==r.toLowerCase());this.f.comodidades=[...itens,...(marcado?[r]:[])].join(', ');this.salvarRascunho();}
 get artistasSelecionados(){return this.artistas().filter(a=>this.f.artistas.includes(a.id));}
 get artistasLocais(){const q=this.normalizarNome(this.novoArtista);return q.length<2?[]:this.artistas().filter(a=>!this.f.artistas.includes(a.id)&&this.normalizarNome(a.nome).includes(q)).slice(0,8);}
 private normalizarNome(n:string){return n.trim().normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();}
 alterarBuscaArtista(){clearTimeout(this.timerArtista);this.buscaArtistaId++;this.buscandoArtistas.set(false);this.fotosArtistasCarregando.set(false);this.resultadosArtistas.set([]);this.mensagemArtistas.set('');if(this.novoArtista.trim().length>=3)this.timerArtista=setTimeout(()=>void this.pesquisarArtistas(),1600);}
 private limparBuscaArtista(){this.novoArtista='';this.alterarBuscaArtista();}
 adicionarArtista(){const n=this.novoArtista.trim();if(!n)return;if(n.length>100){this.mensagemArtistas.set('Nome da atração deve ter até 100 caracteres.');return;}if(this.atracoesSelecionadas.some(x=>this.normalizarNome(x)===this.normalizarNome(n))){this.mensagemArtistas.set('Uma atração com esse nome já está selecionada.');return;}this.f.nomesArtistas=[...this.f.nomesArtistas,n];this.limparBuscaArtista();this.salvarRascunho();}
 selecionarArtistaLocal(a:any){if(!this.f.artistas.includes(a.id))this.f.artistas=[...this.f.artistas,a.id];this.limparBuscaArtista();this.salvarRascunho();}
 removerArtistaLocal(id:number){this.f.artistas=this.f.artistas.filter(a=>a!==id);this.salvarRascunho();}
 removerArtistaManual(i:number){this.f.nomesArtistas=this.f.nomesArtistas.filter((_,j)=>i!==j);this.salvarRascunho();}
 removerArtistaExterno(mbid:string){this.f.artistasExternos=this.f.artistasExternos.filter(a=>a.mbid!==mbid);this.salvarRascunho();}
 atracaoExternaSelecionada(mbid:string){return this.f.artistasExternos.some(a=>a.mbid===mbid)||this.artistasSelecionados.some(a=>a.mbid===mbid);}
 selecionarArtistaExterno(a:ArtistaExterno){const local=this.artistas().find(x=>x.mbid===a.mbid);if(local){this.selecionarArtistaLocal(local);return;}if(!this.f.artistasExternos.some(x=>x.mbid===a.mbid)){if(this.f.artistasExternos.length>=20){this.mensagemArtistas.set('Selecione até 20 atrações do catálogo por envio.');return;}this.f.artistasExternos=[...this.f.artistasExternos,a];}this.limparBuscaArtista();this.salvarRascunho();}
 async pesquisarArtistas(){
  clearTimeout(this.timerArtista);
  const q=this.novoArtista.trim().replace(/\s+/g,' ');
  if(q.length<2){this.mensagemArtistas.set('Digite pelo menos dois caracteres.');return;}
  if(this.buscandoArtistas())return;
  const id=++this.buscaArtistaId;
  this.buscandoArtistas.set(true);this.resultadosArtistas.set([]);this.mensagemArtistas.set('');this.fotosArtistasCarregando.set(false);
  const ativa=()=>!this.destruido&&id===this.buscaArtistaId;
  const consultar=(termo:string)=>firstValueFrom(this.http.get<ArtistaExterno[]>(API_URL+'/artistas/catalogo/buscar',{params:{q:termo}}).pipe(timeout(45000)));
  try{
   let r:ArtistaExterno[]=[];let alternativa=false;
   const palavras=this.normalizarNome(q).split(' ');const primeira=q.split(' ')[0];
   try{r=await consultar(q);}catch(e:any){if(!ativa()||palavras.length<2||![0,502,503,504].includes(e.status))throw e;alternativa=true;}
   if(!ativa())return;
   if((alternativa||!r.length)&&palavras.length>1&&primeira.length>=3){
    await new Promise(resolve=>setTimeout(resolve,1200));if(!ativa())return;
    const candidatos=await consultar(primeira);if(!ativa())return;
    r=candidatos.filter(a=>palavras.every(p=>this.normalizarNome(a.nome).includes(p)));
   }
   const rank=(a:ArtistaExterno)=>relevanciaArtista(q,a.nome);
   const ordenados=[...r].sort((a,b)=>rank(a)-rank(b)).slice(0,10);
   if(!ativa())return;
   this.resultadosArtistas.set(ordenados);
   if(!ordenados.length){this.mensagemArtistas.set('Nenhum resultado correspondente. Você pode adicionar pelo nome.');return;}
   this.fotosArtistasCarregando.set(true);
   void buscarVisuais(ordenados.map(a=>a.mbid)).then(v=>{if(ativa()){this.visuaisArtistas.update(ant=>({...ant,...v}));this.resultadosArtistas.update(lista=>[...lista].sort((a,b)=>pontuacaoArtista(q,b.nome,v[b.mbid]?.notoriedade)-pontuacaoArtista(q,a.nome,v[a.mbid]?.notoriedade)));}}).finally(()=>{if(ativa())this.fotosArtistasCarregando.set(false);});
  }catch(e:any){if(ativa())this.mensagemArtistas.set(e.status===429?'O catálogo está ocupado. Aguarde alguns segundos e pesquise novamente.':e.status===401||e.status===403?'Sessão sem acesso ao catálogo. Entre novamente ou adicione pelo nome.':'O catálogo não respondeu. Tente novamente ou adicione pelo nome.');}finally{if(ativa())this.buscandoArtistas.set(false);}
 }

 private async importarArtistas(){for(const a of [...this.f.artistasExternos]){let x:any;try{x=await firstValueFrom(this.http.post<any>(API_URL+'/artistas/catalogo/'+encodeURIComponent(a.mbid)+'/importar',{}));}catch(e:any){if([0,429,502,503,504].includes(e.status)&&confirm('Não foi possível importar os links de '+a.nome+'. Adicionar apenas o nome e continuar?')){this.f.nomesArtistas=[...new Set([...this.f.nomesArtistas,a.nome])];this.f.artistasExternos=this.f.artistasExternos.filter(y=>y.mbid!==a.mbid);this.salvarRascunho();continue;}throw new Error('Não foi possível importar '+a.nome+'. Tente novamente ou adicione pelo nome.');}if(!Number.isInteger(x?.id))throw new Error('Não foi possível importar '+a.nome+'.');this.artistas.update(xs=>[...xs.filter(y=>y.id!==x.id),x]);this.f.artistas=[...new Set([...this.f.artistas,x.id])];this.f.artistasExternos=this.f.artistasExternos.filter(y=>y.mbid!==a.mbid);this.salvarRascunho();}}
 async carregarCidades(){const uf=this.f.uf;const n=++this.consultaCidade;this.cidades.set([]);if(!this.estados.includes(uf))return;try{const resp=await fetch(`https://servicodados.ibge.gov.br/api/v1/localidades/estados/${uf}/municipios?orderBy=nome`);if(!resp.ok)return;const dados:any[]=await resp.json();if(n===this.consultaCidade)this.cidades.set(dados.map(c=>c.nome));}catch{}}
 trocarEstado(){this.f.cidade='';this.localAlterado();void this.carregarCidades();this.salvarRascunho();}
 localAlterado(){this.f.latitude=null;this.f.longitude=null;this.tocar('mapa');}
 mudarCep(valor:string){const anterior=normalizarCep(this.f.cep);this.f.cep=valor;if(!anterior||anterior!==normalizarCep(valor))this.localAlterado();this.tocar('cep');}
 ajustarCep(){const cep=normalizarCep(this.f.cep);if(cep)this.f.cep=formatarCep(cep);}
 usarEnderecoCep(d:EnderecoCep){const mudouUF=this.f.uf!==d.uf;this.f.cep=formatarCep(d.cep);if(d.rua&&!mesmaRua(this.f.endereco,d.rua))this.f.endereco=d.rua;this.f.cidade=d.cidade;this.f.uf=d.uf;this.localAlterado();if(mudouUF)void this.carregarCidades();this.salvarRascunho();}
 confirmarLocal(ponto:{latitude:number;longitude:number}|null){this.tocar('mapa');this.f.latitude=ponto?.latitude??null;this.f.longitude=ponto?.longitude??null;this.salvarRascunho();}
 abrirRevisao(){this.erro.set('');this.tentouRevisar=true;try{this.validar();this.revisao=true;window.scrollTo({top:0,behavior:'smooth'});}catch(e:any){this.erro.set(e.message);const primeiro=this.listaErros[0];if(primeiro)this.irCampo(primeiro[0]);else window.scrollTo({top:0,behavior:'smooth'});}}
 limparPreview(tipo:string){if(this.previews[tipo])URL.revokeObjectURL(this.previews[tipo]);delete this.previews[tipo];}
 removerImagem(tipo:'capa'|'banner'|'planta'){this.versoesImagem[tipo]=(this.versoesImagem[tipo]||0)+1;this.erroImagem(tipo,'');this.limparFalha(tipo);this.tocar(tipo);this[tipo]=null;this.f[tipo]='';this.limparPreview(tipo);this.salvarRascunho();}
 removerGaleriaLocal(i:number){this.galeria.splice(i,1);const u=this.galeriaPreviews.splice(i,1)[0];if(u)URL.revokeObjectURL(u);}
 ngOnDestroy(){clearTimeout(this.timerArtista);this.destruido=true;this.buscaArtistaId++;for(const k of Object.keys(this.previews))this.limparPreview(k);for(const u of this.galeriaPreviews)URL.revokeObjectURL(u);}
 private get chave(){return `evena_v4_rascunho_${this.auth.getPerfilId()}`;}
 async ngOnInit(){try{await firstValueFrom(this.auth.atualizarSessao());this.empresa=this.auth.getSessao()?.empresa;await this.recarregarCategorias();try{this.artistas.set(await firstValueFrom(this.http.get<any[]>(API_URL+'/artistas')));}catch{this.mensagemArtistas.set('Catálogo local indisponível. Você pode adicionar nomes manualmente.');}if(this.id){const x:any=await firstValueFrom(this.http.get(API_URL+'/eventos/'+this.id));this.original=x;if(Array.isArray(x.artistasDetalhados))this.artistas.update(xs=>[...xs.filter(y=>!x.artistasDetalhados.some((z:any)=>z.id===y.id)),...x.artistasDetalhados]);const l=x.localizacoes?.[0]||{};this.f={...vazio(),...x,...l,informacoesAdicionais:x.informacoesAdicionais||'',categoria:0,categorias:(x.categorias||[]).map((c:any)=>c.id),perguntas:x.perguntas||[],datas:(x.datasDetalhadas||[]).map((d:any)=>({...d,dataHora:d.dataHora?.slice(0,16)||'',dataHoraFim:d.dataHoraFim?.slice(0,16)||''})),comodidades:(x.comodidades||[]).join(', '),artistas:Array.isArray(x.artistasDetalhados)?x.artistasDetalhados.map((a:any)=>a.id):this.artistas().filter(a=>(x.artistas||[]).includes(a.nome)).map(a=>a.id),linkIngresso:x.linkIngresso||'',linkTransmissao:x.linkTransmissao||'',imagens:x.imagens||[],planta:x.planta||'',banner:x.banner||'',capa:x.capa||''};}else{const raw=localStorage.getItem(this.chave);if(raw){this.f={...vazio(),...JSON.parse(raw)};this.aviso.set('Rascunho recuperado. Selecione novamente arquivos ainda não enviados.');}}const ids=Array.isArray(this.f.categorias)?this.f.categorias:[];this.f.categorias=[...new Set((ids.length?ids:(this.f.categoria?[this.f.categoria]:[])).map(Number).filter(x=>Number.isSafeInteger(x)&&x>0))];this.f.categoria=0;if(this.categorias().length){const validas=this.f.categorias.filter(id=>this.categorias().some(c=>c.id===id));if(validas.length!==this.f.categorias.length){this.aviso.set('Algumas categorias do rascunho não estão disponíveis. Confira a seleção antes de continuar.');this.f.categorias=validas;}}this.f.datas=Array.isArray(this.f.datas)?this.f.datas.map(d=>({...d,dataHora:String(d.dataHora||'').replace(/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}):00(?:\.0+)?$/,'$1'),dataHoraFim:String(d.dataHoraFim||'').replace(/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}):00(?:\.0+)?$/,'$1')})):[];this.f.latitude=this.f.latitude==null||String(this.f.latitude).trim()==='' ?null:Number(this.f.latitude);this.f.longitude=this.f.longitude==null||String(this.f.longitude).trim()==='' ?null:Number(this.f.longitude);if(this.f.pergunta&&this.f.resposta&&!this.f.perguntas.length){this.f.perguntas=[{pergunta:this.f.pergunta,resposta:this.f.resposta}];this.f.pergunta=this.f.resposta='';}if(!this.f.datas.length)this.f.datas=[{dataHora:'',dataHoraFim:''}];void this.carregarCidades();this.pronto.set(true);}catch(e:any){this.erro.set(e.error?.erro||e.message||'Falha ao carregar.');}}
 async recarregarCategorias(){try{const lista=await firstValueFrom(this.http.get<any[]>(API_URL+'/categorias'));this.categorias.set(lista.map(c=>({...c,id:Number(c.id)})).filter(c=>Number.isSafeInteger(c.id)&&c.id>0));}catch{this.categorias.set([]);}}
 async atualizarValidacao(){try{await firstValueFrom(this.auth.atualizarSessao());this.empresa=this.auth.getSessao()?.empresa;this.aviso.set(this.empresa?.validada?'Empresa aprovada. Você já pode enviar o evento.':'Situação da empresa: '+(this.empresa?.statusValidacao||'PENDENTE')+'. Corrija os dados se necessário.');}catch(e:any){this.erro.set(e.error?.erro||'Não foi possível atualizar a situação.');}}
 salvarRascunho(){if(this.id)return;try{localStorage.setItem(this.chave,JSON.stringify(this.f));this.aviso.set('Rascunho salvo neste navegador. Ao fechar a página, arquivos ainda não enviados precisarão ser selecionados novamente.');}catch{this.erro.set('Não foi possível salvar o rascunho.');}}
 limpar(){if(confirm('Descartar este rascunho?')){localStorage.removeItem(this.chave);this.f=vazio();this.limparBuscaArtista();for(const k of Object.keys(this.previews))this.limparPreview(k);for(const u of this.galeriaPreviews)URL.revokeObjectURL(u);for(const k of ['capa','banner','planta','galeria'])this.versoesImagem[k]=(this.versoesImagem[k]||0)+1;this.errosImagens.set({});this.falhasEnvio.set({});this.camposVistos.clear();this.tentouRevisar=false;this.galeriaPreviews=[];this.capa=this.banner=this.planta=null;this.galeria=[];this.revisao=false;this.aviso.set('Rascunho descartado.');}}
 async selecionar(ev:Event,tipo:'capa'|'banner'|'planta'|'galeria'){
  const el=ev.target as HTMLInputElement;const fs=Array.from(el.files||[]);el.value='';if(!fs.length)return;
  const versao=(this.versoesImagem[tipo]||0)+1;this.versoesImagem[tipo]=versao;this.tocar(tipo);this.erroImagem(tipo,'');this.limparFalha(tipo);
  this.imagensVerificando.update(n=>n+1);
  try{
   if(tipo==='galeria'&&fs.length+this.f.imagens.length>10)throw new Error('A galeria aceita até 10 imagens no total.');
   const conferidas:File[]=[];for(const file of fs){let imagem=await imagemConferida(file);if(tipo==='capa'||tipo==='banner'){const recorte=await recortarImagem(imagem,tipo);if(!recorte)return;imagem=recorte;}conferidas.push(imagem);}
   if(this.destruido||this.versoesImagem[tipo]!==versao)return;
   if(tipo==='galeria'){for(const u of this.galeriaPreviews)URL.revokeObjectURL(u);this.galeria=conferidas;this.galeriaPreviews=conferidas.map(f=>URL.createObjectURL(f));}
   else{this.limparPreview(tipo);this[tipo]=conferidas[0];this.previews[tipo]=URL.createObjectURL(conferidas[0]);}
   this.erro.set('');
  }catch(e:any){if(!this.destruido&&this.versoesImagem[tipo]===versao)this.erroImagem(tipo,e.message||'Não foi possível ler a imagem.');}
  finally{this.imagensVerificando.update(n=>Math.max(0,n-1));}
 }
 descartarFalhaImagem(tipo:string){this.erroImagem(tipo,'');this.limparFalha(tipo);}
 private async upload(file:File|null,anterior='',campo='capa'){
  if(!file)return anterior;const form=new FormData();form.append('arquivo',file);
  try{return (await firstValueFrom(this.http.post<{url:string}>(API_URL+'/arquivos/imagens',form))).url;}
  catch(e:any){const nome=({capa:'Capa',banner:'Banner',planta:'Mapa interno / planta',galeria:'Galeria'} as Record<string,string>)[campo]||campo;const detalhe=e.error?.erro||e.error?.message||(e.status===413?'Arquivo excede o limite do servidor.':e.status===0?'Falha na conexão. Tente novamente.':'Não foi possível enviar a imagem. Tente novamente.');const msg=nome+' — '+file.name+': '+detalhe;this.falhasEnvio.update(x=>({...x,[campo]:msg}));this.irCampo(campo);throw new Error(msg);}
 }
 readonly minDataEvento='1900-01-01T00:00'; readonly maxDataEvento='2100-12-31T23:59';
 dataEventoValida=dataEventoValida;
 conferirData(d:Data,campo:'dataHora'|'dataHoraFim',evento:Event){const el=evento.target as HTMLInputElement;this.tocar((campo==='dataHora'?'inicio':'fim')+this.f.datas.indexOf(d));const valor=el.value;if(valor&&!dataEventoValida(valor)){if(!/^\d{4}-/.test(valor)){d[campo]='';el.value='';}}this.salvarRascunho();}
 private validar(){this.ajustarCep();if(this.imagensVerificando())throw new Error('Aguarde a conferência dos arquivos de imagem.');if(this.listaErros.length)throw new Error('Confira os campos destacados abaixo antes de continuar.');}
 async publicar(){if(this.ocupado())return;this.erro.set('');this.tentouRevisar=true;this.falhasEnvio.set({});try{if(!this.empresa?.validada)throw new Error('A empresa precisa ser validada pelo administrador.');this.validar();const f=this.f;this.ocupado.set(true);
 await this.importarArtistas();
 f.capa=await this.upload(this.capa,f.capa,'capa');this.capa=null;this.limparPreview('capa');this.salvarRascunho();f.banner=await this.upload(this.banner,f.banner,'banner');this.banner=null;this.limparPreview('banner');this.salvarRascunho();f.planta=await this.upload(this.planta,f.planta,'planta');this.planta=null;this.limparPreview('planta');this.salvarRascunho();for(const file of [...this.galeria]){f.imagens.push(await this.upload(file,'','galeria'));this.removerGaleriaLocal(0);this.salvarRascunho();}this.salvarRascunho();const evento={titulo:f.titulo,descricao:f.descricao,informacoesAdicionais:f.informacoesAdicionais,classificacao:f.classificacao,formato:f.formato,visibilidade:this.id?(this.original?.visibilidade||'PUBLICO'):'PUBLICO',preco:Number(f.preco)||0,linkIngresso:f.linkIngresso||'',linkTransmissao:f.formato==='ONLINE'?f.linkTransmissao:'',capa:f.capa,banner:f.banner||'',planta:f.planta||'',imagens:f.imagens,comodidades:f.comodidades.split(',').map(x=>x.trim()).filter(Boolean)};
 const datas=f.datas.map(d=>({id:d.id,dataHora:d.dataHora.length===16?d.dataHora+':00':d.dataHora,dataHoraFim:d.dataHoraFim.length===16?d.dataHoraFim+':00':d.dataHoraFim}));const localizacoes=f.formato==='PRESENCIAL'?[{endereco:f.endereco,cidade:f.cidade,uf:f.uf,cep:f.cep,latitude:f.latitude,longitude:f.longitude,nomeEstabelecimento:f.nomeEstabelecimento}]:[];
 const payload={evento,datas,categorias:f.categorias,localizacoes,artistas:f.artistas,nomesArtistas:f.nomesArtistas,perguntas:f.perguntas,...(!this.id?{redesSociais:[]}:{})};
 const base=`${API_URL}/empresas/${this.empresa.id}/eventos`;
 if(!this.id){await firstValueFrom(this.http.post(base+'/publicar',payload));localStorage.removeItem(this.chave);}else await firstValueFrom(this.http.put(base+'/'+this.id,payload));
 alert('Evento enviado para análise administrativa.');this.router.navigate(['/perfil-organizador']);}catch(e:any){const msg=String(e.error?.erro||e.message||'Falha no envio.');this.erro.set(msg);if(this.listaErros.length)this.irCampo(this.listaErros[0][0]);else if(/categoria/i.test(msg)){this.falhasEnvio.update(x=>({...x,categorias:msg}));this.irCampo('categorias');void this.recarregarCategorias();}}finally{this.ocupado.set(false);}}
}
