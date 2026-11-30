import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, switchMap, tap, of, shareReplay, finalize, catchError, throwError, firstValueFrom, timeout, defer } from 'rxjs';
import { API_URL, imagemUrl } from '../config/api.config';
export interface PerfilResponse { id:number; nome:string; email?:string; telefone?:string; dataCriacao?:string; foto?:string; banner?:string; descricao?:string; site?:string; arroba?:string; nomeExibicao?:string; role?:string; }
export interface EmpresaResponse { id:number; cnpj?:string; nome:string; endereco?:string; setor?:string; perfil?:PerfilResponse; validada?:boolean; teste?:boolean; statusValidacao?:string; }
export interface SessaoOrganizador { perfil:PerfilResponse; empresa:EmpresaResponse; }
interface Tokens { accessToken:string; refreshToken:string; expiresIn:number; }
@Injectable({providedIn:'root'})
export class AuthService {
  private perfil: PerfilResponse|null = null;
  private empresa: EmpresaResponse|null = null;
  private tokens: Tokens|null = null;
  private expira = 0;
  private renovando?: Observable<Tokens>;
  private geracao=0;
  private readonly chaveSessao = 'evena_refresh_v42';
  private readonly chavePersistente = 'evena_refresh_persistente_v489';
  private lembrarSessao=false;
  private lerRefresh():string|null {
    try { return this.lembrarSessao ? localStorage.getItem(this.chavePersistente) : sessionStorage.getItem(this.chaveSessao); } catch { return null; }
  }
  private salvarRefresh(token:string|null):void {
    try {
      if(!token){sessionStorage.removeItem(this.chaveSessao);localStorage.removeItem(this.chavePersistente);this.lembrarSessao=false;return;}
      if(this.lembrarSessao){localStorage.setItem(this.chavePersistente,token);sessionStorage.removeItem(this.chaveSessao);}
      else{sessionStorage.setItem(this.chaveSessao,token);}
    } catch {
      if(token){this.lembrarSessao=false;try{sessionStorage.setItem(this.chaveSessao,token);}catch{}}
    }
  }
  lembrarNesteDispositivo(lembrar:boolean):void {
    const token=this.tokens?.refreshToken;if(!token)return;
    this.lembrarSessao=lembrar;
    try{if(!lembrar)localStorage.removeItem(this.chavePersistente);}catch{}
    this.salvarRefresh(token);
  }
  async restaurarSessao():Promise<void> {
    try{this.lembrarSessao=!sessionStorage.getItem(this.chaveSessao)&&!!localStorage.getItem(this.chavePersistente);}catch{}
    if(!this.lerRefresh())return;
    try {
      await firstValueFrom(this.renovar());
      await firstValueFrom(this.atualizarSessao().pipe(timeout(30000)));
    } catch(e:any) { if(e?.status===401||e?.status===403)this.limpar();else{this.perfil=null;this.empresa=null;this.tokens=null;this.expira=0;} }
  }
  constructor(private http:HttpClient) {}
  get accessToken(){return this.tokens?.accessToken;}
  get isAdmin(){return this.perfil?.role==='ADMIN';}
  get perfilAtual(){return this.perfil;}
  private guardarTokens(t:Tokens){this.tokens=t;this.expira=Date.now()+t.expiresIn*1000;this.salvarRefresh(t.refreshToken);}
  tokenValido():Observable<string|undefined>{return this.tokens && Date.now()>this.expira-30000 ? this.renovar().pipe(map(t=>t.accessToken)):of(this.accessToken);}
  renovar():Observable<Tokens>{
    if(this.renovando)return this.renovando;
    const g=this.geracao;
    const executar=async()=>{
      if(g!==this.geracao)throw new Error('Sessão encerrada.');
      const refresh=this.lembrarSessao?this.lerRefresh():(this.tokens?.refreshToken||this.lerRefresh());
      if(!refresh)throw new Error('Entre novamente.');
      const t=await firstValueFrom(this.http.post<Tokens>(`${API_URL}/auth/renovar`,{refreshToken:refresh}).pipe(timeout(30000)));
      if(g!==this.geracao){this.revogar(t.accessToken);throw new Error('Sessão encerrada.');}
      if(this.lembrarSessao&&this.lerRefresh()!==refresh)throw new Error('Sessão alterada em outra aba.');
      this.guardarTokens(t);return t;
    };
    this.renovando=defer(async (): Promise<Tokens> => { if(this.lembrarSessao&&navigator.locks) return await navigator.locks.request(this.chavePersistente,executar); return await executar(); }).pipe(catchError(e=>{if(g===this.geracao&&(e?.status===401||e?.status===403))this.limpar();return throwError(()=>e);}),finalize(()=>{this.renovando=undefined;}),shareReplay({bufferSize:1,refCount:false}));
    return this.renovando;
  }
  private iniciar(r:PerfilResponse & Tokens):Observable<PerfilResponse>{this.limpar();this.guardarTokens(r);const {accessToken,refreshToken,expiresIn,...perfil}=r;this.perfil=perfil;return this.atualizarSessao();}
  atualizarSessao():Observable<PerfilResponse>{return this.http.get<PerfilResponse & {empresa?:{id:number;validada:boolean}}>(`${API_URL}/perfis/me`).pipe(switchMap(r=>{const {empresa,...perfil}=r;this.perfil={...perfil,email:perfil.email||this.perfil?.email,foto:imagemUrl(perfil.foto),banner:imagemUrl(perfil.banner)};if(!empresa){this.empresa=null;return of(this.perfil);}return this.http.get<EmpresaResponse>(`${API_URL}/empresas/${empresa.id}/dados`).pipe(map(dados=>{this.empresa=dados;return this.perfil!;}));}));}
  cadastrarUsuario(dados:{nome:string;email:string;senha:string;arroba?:string}):Observable<PerfilResponse>{return this.http.post<PerfilResponse & Tokens>(`${API_URL}/perfis/cadastrar`,{...dados,email:dados.email.trim().toLowerCase()}).pipe(switchMap(r=>this.iniciar(r)));}
  loginGoogle(credential:string,senha?:string):Observable<PerfilResponse>{return this.http.post<PerfilResponse & Tokens>(`${API_URL}/auth/google/autenticar`,{credential,senha}).pipe(switchMap(r=>this.iniciar(r)));}
  loginUsuario(email:string,senha:string):Observable<PerfilResponse>{return this.http.post<PerfilResponse & Tokens>(`${API_URL}/perfis/autenticar`,{email:email.trim().toLowerCase(),senha}).pipe(switchMap(r=>this.iniciar(r)));}
  cadastrarOrganizador(d:any):Observable<SessaoOrganizador>{return this.cadastrarUsuario({nome:d.nomeFantasia||d.razaoSocial,email:d.emailEmpresa,senha:d.senhaOrganizador}).pipe(switchMap(perfil=>this.http.post<EmpresaResponse>(`${API_URL}/empresas`,{perfilId:perfil.id,cnpj:d.cnpj,nome:d.nomeFantasia||d.razaoSocial,endereco:[d.endereco,d.numero,d.complemento,d.bairro,d.cidade,d.estado,d.cep].filter(Boolean).join(', '),setor:d.ramoEmpresa}).pipe(tap(e=>this.empresa={...e,validada:false}),map(()=>this.getSessao()!))));}
  login(email:string,senha:string):Observable<SessaoOrganizador>{return this.loginUsuario(email,senha).pipe(map(()=>{const s=this.getSessao();if(!s)throw new Error('Conta sem empresa. Entre como frequentador.');return s;}));}
  getSessaoUsuario(){return this.empresa && !this.isAdmin ? null:this.perfil;}
  getSessao():SessaoOrganizador|null{return this.perfil&&this.empresa?{perfil:this.perfil,empresa:this.empresa}:null;}
  getEmpresaId(){return this.empresa?.id??null;}
  getPerfilId(){return this.perfil?.id??null;}
  private limpar(){this.geracao++;this.perfil=null;this.empresa=null;this.tokens=null;this.expira=0;this.salvarRefresh(null);try{localStorage.removeItem('evena_sessao_usuario');localStorage.removeItem('evena_sessao');}catch{/* armazenamento indisponível */}}
  private revogar(token:string):void {
    this.http.post(`${API_URL}/auth/sair`,{}, {headers:{Authorization:`Bearer ${token}`}}).subscribe({error:()=>{}});
  }
  logout(){
    const tokens=this.tokens, refresh=this.lembrarSessao?this.lerRefresh():tokens?.refreshToken||this.lerRefresh(), pendente=!!this.renovando;
    const valido=!!tokens&&Date.now()<this.expira-5000&&(!this.lembrarSessao||tokens.refreshToken===refresh);
    this.limpar();
    if(pendente)return; // renovação em voo revogará o token que receber
    if(valido&&tokens){this.revogar(tokens.accessToken);return;}
    if(refresh)this.http.post<Tokens>(`${API_URL}/auth/renovar`,{refreshToken:refresh}).subscribe({next:t=>this.revogar(t.accessToken),error:()=>{}});
  }
  logoutUsuario(){this.logout();}
}
