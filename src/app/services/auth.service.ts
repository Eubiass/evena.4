import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, switchMap, tap, of, shareReplay, finalize, catchError, throwError } from 'rxjs';
import { API_URL, imagemUrl } from '../config/api.config';
export interface PerfilResponse { id:number; nome:string; email?:string; telefone?:string; dataCriacao?:string; foto?:string; banner?:string; descricao?:string; site?:string; arroba?:string; nomeExibicao?:string; role?:string; }
export interface EmpresaResponse { id:number; cnpj?:string; nome:string; endereco?:string; setor?:string; perfil?:PerfilResponse; validada?:boolean; }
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
  constructor(private http:HttpClient) {}
  get accessToken(){return this.tokens?.accessToken;}
  get isAdmin(){return this.perfil?.role==='ADMIN';}
  get perfilAtual(){return this.perfil;}
  private guardarTokens(t:Tokens){this.tokens=t;this.expira=Date.now()+t.expiresIn*1000;}
  tokenValido():Observable<string|undefined>{return this.tokens && Date.now()>this.expira-30000 ? this.renovar().pipe(map(t=>t.accessToken)):of(this.accessToken);}
  renovar():Observable<Tokens>{
    if(this.renovando)return this.renovando;
    if(!this.tokens)return throwError(()=>new Error('Entre novamente.'));
    const g=this.geracao;
    this.renovando=this.http.post<Tokens>(`${API_URL}/auth/renovar`,{refreshToken:this.tokens.refreshToken}).pipe(tap(t=>{if(g!==this.geracao)throw new Error('Sessão encerrada');this.guardarTokens(t);}),catchError(e=>{if(g===this.geracao)this.limpar();return throwError(()=>e);}),finalize(()=>{this.renovando=undefined;}),shareReplay({bufferSize:1,refCount:false}));
    return this.renovando;
  }
  private iniciar(r:PerfilResponse & Tokens):Observable<PerfilResponse>{this.limpar();this.guardarTokens(r);const {accessToken,refreshToken,expiresIn,...perfil}=r;this.perfil=perfil;return this.atualizarSessao();}
  atualizarSessao():Observable<PerfilResponse>{return this.http.get<PerfilResponse & {empresa?:{id:number;validada:boolean}}>(`${API_URL}/perfis/me`).pipe(switchMap(r=>{const {empresa,...perfil}=r;this.perfil={...perfil,email:perfil.email||this.perfil?.email,foto:imagemUrl(perfil.foto),banner:imagemUrl(perfil.banner)};if(!empresa){this.empresa=null;return of(this.perfil);}return this.http.get<EmpresaResponse[]>(`${API_URL}/empresas`).pipe(map(lista=>{this.empresa={...(lista.find(x=>x.id===empresa.id)||(this.empresa?.id===empresa.id?this.empresa:{id:empresa.id,nome:perfil.nome})),validada:empresa.validada};return this.perfil!;}));}));}
  cadastrarUsuario(dados:{nome:string;email:string;senha:string;arroba?:string}):Observable<PerfilResponse>{return this.http.post<PerfilResponse & Tokens>(`${API_URL}/perfis/cadastrar`,{...dados,email:dados.email.trim().toLowerCase()}).pipe(switchMap(r=>this.iniciar(r)));}
  loginUsuario(email:string,senha:string):Observable<PerfilResponse>{return this.http.post<PerfilResponse & Tokens>(`${API_URL}/perfis/autenticar`,{email:email.trim().toLowerCase(),senha}).pipe(switchMap(r=>this.iniciar(r)));}
  cadastrarOrganizador(d:any):Observable<SessaoOrganizador>{return this.cadastrarUsuario({nome:d.nomeFantasia||d.razaoSocial,email:d.emailEmpresa,senha:d.senhaOrganizador}).pipe(switchMap(perfil=>this.http.post<EmpresaResponse>(`${API_URL}/empresas`,{perfilId:perfil.id,cnpj:d.cnpj,nome:d.nomeFantasia||d.razaoSocial,endereco:[d.endereco,d.numero,d.complemento,d.bairro,d.cidade,d.estado,d.cep].filter(Boolean).join(', '),setor:d.ramoEmpresa}).pipe(tap(e=>this.empresa={...e,validada:false}),map(()=>this.getSessao()!))));}
  login(email:string,senha:string):Observable<SessaoOrganizador>{return this.loginUsuario(email,senha).pipe(map(()=>{const s=this.getSessao();if(!s)throw new Error('Conta sem empresa. Entre como frequentador.');return s;}));}
  getSessaoUsuario(){return this.empresa && !this.isAdmin ? null:this.perfil;}
  getSessao():SessaoOrganizador|null{return this.perfil&&this.empresa?{perfil:this.perfil,empresa:this.empresa}:null;}
  getEmpresaId(){return this.empresa?.id??null;}
  getPerfilId(){return this.perfil?.id??null;}
  private limpar(){this.geracao++;this.perfil=null;this.empresa=null;this.tokens=null;this.expira=0;localStorage.removeItem('evena_sessao_usuario');localStorage.removeItem('evena_sessao');}
  logout(){if(this.tokens){this.http.post(`${API_URL}/auth/sair`,{}, {headers:{Authorization:`Bearer ${this.accessToken}`}}).subscribe({error:()=>{}});}this.limpar();}
  logoutUsuario(){this.logout();}
}
