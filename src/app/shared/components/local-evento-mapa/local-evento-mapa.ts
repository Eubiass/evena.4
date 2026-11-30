import { AfterViewInit, Component, ElementRef, EventEmitter, Input, OnChanges, OnDestroy, Output, SimpleChanges, ViewChild, ViewEncapsulation, signal } from '@angular/core';
import * as L from 'leaflet/dist/leaflet-src.esm.js';
import { mapsUrl } from '../../../config/api.config';
import { EnderecoCep, normalizarCep, formatarCep, enderecoPostal, divergeEndereco, resultadoMapa, numeroEndereco, consultaRua, consultaPhoton, resultadoPhoton, consultaRegiao, resultadoRegiao } from '../../../utils/cep-evento';

type Ponto = {latitude:number;longitude:number};

@Component({selector:'app-local-evento-mapa',standalone:true,templateUrl:'./local-evento-mapa.html',styleUrls:['./local-evento-mapa.css'],encapsulation:ViewEncapsulation.None})
export class LocalEventoMapa implements AfterViewInit, OnChanges, OnDestroy {
  @Input() cep='';
  @Input() endereco='';
  @Input() cidade='';
  @Input() uf='';
  @Input() latitude:number|null=null;
  @Input() longitude:number|null=null;
  @Output() localConfirmado=new EventEmitter<Ponto|null>();
  @Output() enderecoEscolhido=new EventEmitter<EnderecoCep>();
  @ViewChild('mapa',{static:true}) mapaEl!:ElementRef<HTMLDivElement>;
  private mapa?:L.Map;
  private resize?:ResizeObserver;
  private quadro=0;
  private camada?:L.TileLayer;
  private marcador?:L.Marker;
  private consulta?:AbortController;
  private cache=new Map<string,EnderecoCep>();
  private cacheMapa=new Map<string,Ponto>();
  private ultimaBuscaMapa=0;
  dadosCep=signal<EnderecoCep|null>(null);
  divergente=signal(false);
  private vivo=true;
  private ignorarLimpeza=false;
  candidato=signal<Ponto|null>(null);
  confirmado=signal(false);
  buscando=signal(false);
  pronto=signal(false);
  iniciando=signal(false);
  zoom=signal(4);
  aviso=signal('Informe o CEP e clique em Buscar pelo CEP, ou navegue até o local no mapa.');
  erro=signal('');
  referencia=signal('');
  get linkGoogle(){return mapsUrl([this.endereco,this.cidade,this.uf,this.cep].filter(Boolean).join(', '));}
  ngAfterViewInit(){queueMicrotask(()=>{if(this.vivo)this.tentarNovamente();});}
  tentarNovamente(){
    if(!this.vivo||this.iniciando())return;
    this.erro.set('');
    if(this.mapa&&this.pronto()){
      this.mapa.invalidateSize({pan:false});
      this.camada?.redraw();
      return;
    }
    this.iniciando.set(true);
    this.quadro=requestAnimationFrame(()=>{if(this.vivo)this.iniciarMapa();});
  }
  private iniciarMapa(){
    try{
      this.resize?.disconnect();
      this.mapa?.remove();
      this.mapa=undefined;
      this.marcador=undefined;
      this.mapa=L.map(this.mapaEl.nativeElement,{scrollWheelZoom:false,keyboard:true,maxZoom:19,minZoom:3});
      this.mapa.setView([-14.235,-51.9253],4);
      this.camada=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'});
      this.camada.on('tileerror',()=>this.erro.set('Parte do mapa não carregou. Confira a conexão e tente novamente.'));
      this.camada.addTo(this.mapa);
      this.mapa.on('zoomend',()=>this.zoom.set(this.mapa?.getZoom()??4));
      this.mapa.on('click',(ev:L.LeafletMouseEvent)=>{if(this.zoom()<15){this.aviso.set('Aproxime o mapa para selecionar o local com precisão.');return;}this.marcar(ev.latlng,false);});
      this.resize=new ResizeObserver(()=>this.mapa?.invalidateSize({pan:false}));
      this.resize.observe(this.mapaEl.nativeElement);
      this.pronto.set(true);
      this.sincronizar();
      this.mapa.invalidateSize({pan:false});
    }catch(e){
      console.error('EVENA: falha ao inicializar o mapa',e);
      this.pronto.set(false);
      this.resize?.disconnect();
      try{this.mapa?.remove();}catch{}
      this.mapa=undefined;this.marcador=undefined;this.camada=undefined;
      this.erro.set('Não foi possível iniciar o mapa. Clique em Tentar novamente.');
    }finally{this.iniciando.set(false);}
  }
  ngOnChanges(changes:SimpleChanges){
    if(changes['cep']||changes['endereco']||changes['cidade']||changes['uf']){
      this.consulta?.abort();this.buscando.set(false);this.referencia.set('');this.dadosCep.set(null);this.divergente.set(false);this.erro.set('');
      if(this.mapa&&this.latitude===null){this.candidato.set(null);this.marcador?.remove();this.marcador=undefined;this.confirmado.set(false);this.aviso.set('Endereço alterado. Selecione e confirme o local novamente.');}
    }
    if(this.mapa&&(changes['latitude']||changes['longitude'])){
      if(this.ignorarLimpeza&&this.latitude===null&&this.longitude===null){this.ignorarLimpeza=false;}else{this.ignorarLimpeza=false;this.sincronizar();}
    }
  }
  private sincronizar(){
    if(!this.mapa)return;
    if(this.latitude!==null&&this.longitude!==null&&Number.isFinite(Number(this.latitude))&&Number.isFinite(Number(this.longitude))){
      const p=L.latLng(Number(this.latitude),Number(this.longitude));
      const atual=this.candidato();if(!atual||atual.latitude!==p.lat||atual.longitude!==p.lng)this.mapa.setView(p,17);this.marcar(p,true);this.confirmado.set(true);this.aviso.set('Local confirmado. Você pode ajustar o marcador, se necessário.');
    }else{this.confirmado.set(false);this.candidato.set(null);this.marcador?.remove();this.marcador=undefined;}
  }
  private marcar(p:L.LatLng,confirmado:boolean){
    if(!this.mapa)return;
    if(!confirmado&&this.confirmado()){this.ignorarLimpeza=true;this.localConfirmado.emit(null);}
    this.candidato.set({latitude:p.lat,longitude:p.lng});
    if(!this.marcador){this.marcador=L.marker(p,{icon:L.divIcon({className:'evena-location-pin',html:'<span aria-hidden="true"></span>',iconSize:[32,38],iconAnchor:[16,38]}),keyboard:false,interactive:false}).addTo(this.mapa);}else this.marcador.setLatLng(p);
    this.confirmado.set(confirmado);
    if(!confirmado)this.aviso.set('Local selecionado. Confira o marcador e clique em Confirmar localização.');
  }
  marcarCentro(){if(this.mapa&&this.zoom()>=15)this.marcar(this.mapa.getCenter(),false);}
  mover(direcao:'norte'|'sul'|'leste'|'oeste'){
    const deltas={norte:[0,-80],sul:[0,80],leste:[80,0],oeste:[-80,0]};const d=deltas[direcao];this.mapa?.panBy([d[0],d[1]],{animate:false});
  }
  aproximar(){this.mapa?.zoomIn();}
  afastar(){this.mapa?.zoomOut();}
  confirmar(){const p=this.candidato();if(!p||this.zoom()<15||this.divergente()||this.buscando())return;this.confirmado.set(true);this.localConfirmado.emit(p);this.aviso.set('Localização confirmada.');}
  remover(){this.localConfirmado.emit(null);this.candidato.set(null);this.confirmado.set(false);this.marcador?.remove();this.marcador=undefined;this.aviso.set('Localização removida. Selecione um novo ponto.');}
  usarEnderecoCep(){const d=this.dadosCep();if(d)this.enderecoEscolhido.emit(d);}
  private async consultarPostal(cep:string,signal:AbortSignal):Promise<EnderecoCep>{
    const cache=this.cache.get(cep);if(cache)return cache;
    const urls=[`https://viacep.com.br/ws/${cep}/json/`,`https://brasilapi.com.br/api/cep/v1/${cep}`];
    for(const url of urls){
      if(signal.aborted)throw new Error('Consulta cancelada.');
      try{
        const resp=await fetch(url,{signal:AbortSignal.any([signal,AbortSignal.timeout(8000)]),cache:'no-store'});
        if(!resp.ok)continue;
        const d=enderecoPostal(await resp.json(),cep);
        if(d){this.cache.set(cep,d);return d;}
      }catch{if(signal.aborted)throw new Error('Consulta cancelada.');}
    }
    throw new Error('CEP não encontrado ou consulta indisponível. Confira os oito dígitos e tente novamente.');
  }
  private async buscarNominatim(params:URLSearchParams,signal:AbortSignal):Promise<any>{
    const espera=Math.max(0,1100-(Date.now()-this.ultimaBuscaMapa));
    if(espera)await new Promise(resolve=>setTimeout(resolve,espera));
    if(signal.aborted)return [];
    this.ultimaBuscaMapa=Date.now();
    try{const r=await fetch('https://nominatim.openstreetmap.org/search?'+params.toString(),{signal:AbortSignal.any([signal,AbortSignal.timeout(8000)]),referrerPolicy:'origin'});return r.ok?await r.json():[];}catch{return [];}
  }
  private async consultarMapa(d:EnderecoCep,numero:string,signal:AbortSignal):Promise<Ponto|null>{
    const chave=d.cep+'|'+numero;
    const cache=this.cacheMapa.get(chave);if(cache)return cache;
    let p=resultadoMapa(await this.buscarNominatim(consultaRua(d,numero),signal),d,numero);
    if(!p&&!signal.aborted){
      try{const r=await fetch('https://photon.komoot.io/api/?'+consultaPhoton(d,numero).toString(),{signal:AbortSignal.any([signal,AbortSignal.timeout(8000)]),referrerPolicy:'origin'});if(r.ok)p=resultadoPhoton(await r.json(),d,numero);}catch{}
    }
    if(!p&&numero&&!signal.aborted)p=resultadoMapa(await this.buscarNominatim(consultaRua(d,''),signal),d,numero);
    if(p&&!signal.aborted)this.cacheMapa.set(chave,p);
    return p;
  }
  async buscarCep(){
    const cep=normalizarCep(this.cep);
    if(!cep){this.erro.set('Informe um CEP válido com oito dígitos. Exemplo: 04661-200.');return;}
    if(!this.mapa||this.buscando())return;
    this.erro.set('');this.referencia.set('');this.dadosCep.set(null);this.divergente.set(false);
    this.buscando.set(true);this.consulta?.abort();const ctrl=new AbortController();this.consulta=ctrl;
    if(this.confirmado()){this.ignorarLimpeza=true;this.localConfirmado.emit(null);}
    this.confirmado.set(false);this.candidato.set(null);this.marcador?.remove();this.marcador=undefined;
    this.aviso.set('Consultando o CEP informado…');
    try{
      const dados=await this.consultarPostal(cep,ctrl.signal);
      if(ctrl.signal.aborted||!this.vivo)return;
      this.dadosCep.set(dados);
      this.referencia.set(formatarCep(cep)+' — '+[dados.rua,dados.bairro,dados.cidade,dados.uf].filter(Boolean).join(', '));
      if(divergeEndereco(dados,this.endereco,this.cidade,this.uf)||!this.endereco.trim()||!this.cidade.trim()){
        this.divergente.set(true);
        this.aviso.set('O endereço informado precisa ser conferido com o CEP. Use o endereço encontrado ou corrija o CEP e busque novamente.');
        return;
      }
      if(!dados.rua)throw new Error('Este CEP identifica uma região sem rua específica.');
      const numero=numeroEndereco(this.endereco,dados.rua);
      let p=await this.consultarMapa(dados,numero,ctrl.signal);
      if(ctrl.signal.aborted||!this.vivo)return;
      if(!p){
        let regiao=resultadoRegiao(await this.buscarNominatim(consultaRegiao(dados),ctrl.signal),dados);
        if(!regiao&&dados.bairro&&!ctrl.signal.aborted)regiao=resultadoRegiao(await this.buscarNominatim(consultaRegiao({...dados,bairro:''}),ctrl.signal),dados);
        if(ctrl.signal.aborted||!this.vivo)return;
        if(regiao){this.mapa.setView([regiao.ponto.latitude,regiao.ponto.longitude],regiao.zoom);this.aviso.set('Mapa aproximado para a região do CEP. A rua exata não foi encontrada. Navegue até o local e confirme o ponto.');return;}
        throw new Error('O CEP foi encontrado, mas os serviços de mapa não localizaram a rua ou a região.');
      }
      const ponto=L.latLng(p.latitude,p.longitude);this.mapa.setView(ponto,17);this.marcar(ponto,false);
      this.aviso.set('Rua localizada pelo endereço do CEP. Ajuste o marcador até o ponto exato do evento e confirme.');
    }catch(e:unknown){if(!ctrl.signal.aborted&&this.vivo){this.erro.set((e instanceof Error&&e.name!=='TimeoutError'&&e.name!=='TypeError'?e.message:'A consulta demorou ou ficou indisponível.')+' Você pode navegar pelo mapa ou conferir o endereço no Google Maps.');this.aviso.set('Nenhuma nova posição foi selecionada automaticamente.');}}
    finally{if(this.consulta===ctrl)this.buscando.set(false);}
  }
  ngOnDestroy(){this.vivo=false;cancelAnimationFrame(this.quadro);this.resize?.disconnect();this.consulta?.abort();this.mapa?.remove();}
}
