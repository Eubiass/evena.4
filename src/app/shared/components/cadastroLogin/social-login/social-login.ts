import { AfterViewInit, ChangeDetectorRef, Component, ElementRef, EventEmitter, OnDestroy, Output, ViewChild, NgZone } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom, timeout } from 'rxjs';
import { AuthService } from '../../../../services/auth.service';
import { API_URL } from '../../../../config/api.config';

type GoogleId = {
  initialize(config: {client_id:string; nonce:string; callback:(r:{credential:string})=>void; auto_select:boolean}):void;
  renderButton(el:HTMLElement, options:{theme:string;size:string;shape:string;text:string;locale:string;width:number;logo_alignment:string}):void;
};
type GoogleConfig = {habilitado:boolean;clientId?:string;nonce?:string};
let carregamento:Promise<GoogleId>|undefined;
function googleId():GoogleId|undefined {
  return (window as Window & {google?:{accounts?:{id?:GoogleId}}}).google?.accounts?.id;
}
function carregarGoogle():Promise<GoogleId> {
  const existente=googleId();
  if(existente)return Promise.resolve(existente);
  if(carregamento)return carregamento;
  carregamento=new Promise<GoogleId>((resolve,reject)=>{
    const script=document.createElement('script');
    script.src='https://accounts.google.com/gsi/client?hl=pt_BR';
    script.async=true;
    script.referrerPolicy='strict-origin-when-cross-origin';
    const timer=window.setTimeout(()=>{script.remove();reject(new Error('O Google demorou para responder.'));},15000);
    script.onload=()=>{window.clearTimeout(timer);const id=googleId();if(id)resolve(id);else reject(new Error('Google indisponível.'));};
    script.onerror=()=>{window.clearTimeout(timer);script.remove();reject(new Error('Não foi possível carregar o Google.'));};
    document.head.appendChild(script);
  }).catch(e=>{carregamento=undefined;throw e;});
  return carregamento;
}

@Component({selector:'app-social-login',imports:[],templateUrl:'./social-login.html',styleUrl:'./social-login.css'})
export class SocialLogin implements AfterViewInit,OnDestroy {
  @Output() googleSuccess=new EventEmitter<void>();
  @ViewChild('googleHost',{static:true}) host!:ElementRef<HTMLDivElement>;
  mensagem='Carregando Google…';
  ocupado=false;
  pronto=false;
  vincular=false;
  private credential='';
  private destruido=false;
  private tentativa=0;
  constructor(private http:HttpClient,private auth:AuthService,private zone:NgZone,private cdr:ChangeDetectorRef){}
  ngAfterViewInit(){void this.preparar();}
  ngOnDestroy(){this.destruido=true;this.credential='';this.tentativa++;}
  private atualizar(){if(!this.destruido)this.cdr.markForCheck();}
  async preparar(){
    const atual=++this.tentativa;
    this.pronto=false;this.vincular=false;this.credential='';this.host.nativeElement.replaceChildren();this.mensagem='Carregando Google…';this.atualizar();
    try{
      const cfg=await firstValueFrom(this.http.post<GoogleConfig>(`${API_URL}/auth/google/config`,{}).pipe(timeout(20000)));
      if(this.destruido||atual!==this.tentativa)return;
      if(!cfg.habilitado||!cfg.clientId||!cfg.nonce){this.mensagem='Login com Google ainda não configurado.';this.atualizar();return;}
      const google=await carregarGoogle();
      if(this.destruido||atual!==this.tentativa)return;
      google.initialize({client_id:cfg.clientId,nonce:cfg.nonce,auto_select:false,callback:r=>this.zone.run(()=>{if(!this.destruido&&atual===this.tentativa&&!this.ocupado){this.credential=r.credential;this.vincular=false;this.autenticar();}})});
      this.host.nativeElement.replaceChildren();
      google.renderButton(this.host.nativeElement,{theme:'outline',size:'large',shape:'rectangular',text:'continue_with',locale:'pt_BR',width:Math.min(400,Math.max(200,this.host.nativeElement.clientWidth)),logo_alignment:'left'});
      this.pronto=true;this.mensagem='';this.atualizar();
    }catch{if(!this.destruido&&atual===this.tentativa){this.mensagem='Google indisponível. Tente novamente.';this.atualizar();}}
  }
  autenticar(senha?:string){
    if(this.ocupado||!this.credential)return;
    if(this.vincular&&!senha){this.mensagem='Informe sua senha atual do EVENA.';return;}
    this.ocupado=true;this.mensagem='Entrando…';this.atualizar();
    this.auth.loginGoogle(this.credential,senha).subscribe({next:()=>{
      if(this.destruido)return;
      this.credential='';this.vincular=false;this.ocupado=false;this.mensagem='';this.atualizar();this.googleSuccess.emit();
    },error:e=>{
      if(this.destruido)return;
      this.ocupado=false;
      const msg=e?.error?.erro;
      if(e?.status===409&&msg==='VINCULAR_GOOGLE'){this.vincular=true;this.mensagem='Esta conta precisa de uma confirmação única de segurança. Digite sua senha do EVENA para vincular o Google; os próximos logins serão diretos.';}
      else{this.mensagem=typeof msg==='string'?msg:'Não foi possível entrar com Google. Tente novamente.';}
      this.atualizar();
    }});
  }
}
