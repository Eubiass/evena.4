import { AfterViewInit, Component, ElementRef, EventEmitter, Input, OnChanges, OnDestroy, Output, SimpleChanges, ViewChild, ViewEncapsulation, signal } from '@angular/core';
import * as L from 'leaflet/dist/leaflet-src.esm.js';
import { mapsUrl } from '../../../config/api.config';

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
  @ViewChild('mapa',{static:true}) mapaEl!:ElementRef<HTMLDivElement>;
  private mapa?:L.Map;
  private resize?:ResizeObserver;
  private quadro=0;
  private camada?:L.TileLayer;
  private marcador?:L.Marker;
  private consulta?:AbortController;
  private cache=new Map<string,{ponto:Ponto;endereco:string}>();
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
      this.consulta?.abort();this.buscando.set(false);this.referencia.set('');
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
  confirmar(){const p=this.candidato();if(!p||this.zoom()<15)return;this.confirmado.set(true);this.localConfirmado.emit(p);this.aviso.set('Localização confirmada.');}
  remover(){this.localConfirmado.emit(null);this.candidato.set(null);this.confirmado.set(false);this.marcador?.remove();this.marcador=undefined;this.aviso.set('Localização removida. Selecione um novo ponto.');}
  async buscarCep(){
    const cep=this.cep.replace(/\D/g,'');
    if(cep.length!==8){this.erro.set('Informe um CEP com oito dígitos.');return;}
    if(!this.mapa||this.buscando())return;
    this.erro.set('');this.buscando.set(true);this.consulta?.abort();const ctrl=new AbortController();this.consulta=ctrl;
    try{
      let dados=this.cache.get(cep);
      if(!dados){
        const resp=await fetch('https://brasilapi.com.br/api/cep/v2/'+cep,{signal:ctrl.signal});if(!resp.ok)throw new Error('CEP não localizado.');
        const x=await resp.json();const c=x.location?.coordinates;
        if(c?.latitude==null||c?.longitude==null||String(c.latitude).trim()===''||String(c.longitude).trim()==='')throw new Error('O CEP não forneceu coordenadas.');
        const latitude=Number(c.latitude),longitude=Number(c.longitude);
        if(!Number.isFinite(latitude)||!Number.isFinite(longitude)||Math.abs(latitude)>90||Math.abs(longitude)>180)throw new Error('O CEP não forneceu coordenadas válidas.');
        dados={ponto:{latitude,longitude},endereco:[x.street,x.neighborhood,x.city,x.state].filter(Boolean).join(', ')};this.cache.set(cep,dados);
      }
      if(ctrl.signal.aborted||!this.vivo)return;
      this.referencia.set(dados.endereco||'Região do CEP informado');
      const ponto=L.latLng(dados.ponto.latitude,dados.ponto.longitude);this.mapa.setView(ponto,17);this.marcar(ponto,false);
      this.aviso.set('Posição aproximada pelo CEP. Ajuste o marcador até o ponto exato do evento e confirme.');
    }catch(e:any){if(!ctrl.signal.aborted&&this.vivo){this.erro.set((e.message||'Busca indisponível')+' Navegue pelo mapa ou consulte o endereço no Google Maps para encontrar o local.');}}
    finally{if(this.consulta===ctrl)this.buscando.set(false);}
  }
  ngOnDestroy(){this.vivo=false;cancelAnimationFrame(this.quadro);this.resize?.disconnect();this.consulta?.abort();this.mapa?.remove();}
}
