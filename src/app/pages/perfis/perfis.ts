import { Component, inject, signal, OnInit, OnDestroy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { API_URL, imagemUrl } from '../../config/api.config';
import { Header } from '../../shared/components/header/header';
import { Footer } from '../../shared/components/footer/footer';
interface Pessoa {id:number; nomeExibicao?:string; arroba:string; foto?:string; banner?:string; descricao?:string; dataCriacao?:string;}
@Component({standalone:true,imports:[FormsModule,RouterLink,Header,Footer],template:`
<app-header/><main class="v4-shell pessoas">
@if(id()){<a routerLink="/perfis" class="v4-secondary">← Voltar à pesquisa</a>
@if(carregando()){<p>Carregando perfil…</p>}
@if(perfil();as p){<article class="v4-panel perfil-publico">
<div class="capa-publica">@if(p.banner){<img [src]="imagemUrl(p.banner)" alt="Banner do perfil">}</div>
<div class="dados-publicos"><div class="avatar-publico">@if(p.foto){<img [src]="imagemUrl(p.foto)" alt="Foto do perfil">}@else{<span>{{inicial(p)}}</span>}</div>
<span class="rotulo">PERFIL PÚBLICO</span><h1>{{p.nomeExibicao || p.arroba}}</h1><p class="arroba">{{p.arroba}}</p>
@if(p.dataCriacao){<p class="membro">Membro desde {{data(p.dataCriacao)}}</p>}
<h2>Sobre</h2><p class="bio">{{p.descricao || 'Este perfil ainda não tem descrição.'}}</p></div></article>}}
@else{<header class="v4-hero"><span>COMUNIDADE EVENA</span><h1>Encontre pessoas</h1><p>Pesquise pelo nome de exibição ou arroba.</p></header>
<form class="v4-panel" (ngSubmit)="pagina=0;buscar()"><label>Pesquisar perfil<input name="termo" [(ngModel)]="termo" placeholder="Nome ou @arroba" minlength="2" maxlength="100" required></label><button class="v4-primary" [disabled]="carregando()">Pesquisar</button></form>
@if(carregando()){<p>Pesquisando…</p>}
<div class="resultados">@for(p of lista();track p.id){<a class="v4-panel pessoa" [routerLink]="['/perfis',p.id]"><div class="mini-avatar">@if(p.foto){<img [src]="imagemUrl(p.foto)" alt="Foto do perfil">}@else{<span>{{inicial(p)}}</span>}</div><div class="nome-pessoa"><h3>{{p.nomeExibicao || p.arroba}}</h3><p>{{p.arroba}}</p><span class="abrir">Ver perfil →</span></div></a>}</div>
@if(buscou()&&!lista().length&&!carregando()){<p>Nenhum perfil encontrado.</p>}
@if(pagina>0||lista().length===30){<div class="v4-actions"><button class="v4-secondary" [disabled]="pagina===0||carregando()" (click)="pagina=pagina-1;buscar()">Anterior</button><button class="v4-secondary" [disabled]="lista().length<30||carregando()" (click)="pagina=pagina+1;buscar()">Próxima</button></div>}}
@if(erro()){<p role="alert" class="v4-error">{{erro()}}</p>}
</main><app-footer/>`,styles:[`
.pessoas{min-width:0}.resultados{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:14px}.pessoa{display:flex;gap:16px;align-items:center;min-width:0;margin:0;text-decoration:none}.pessoa:hover,.pessoa:focus-visible{border-color:#7f59c5;box-shadow:0 6px 20px #2f1a6725}.nome-pessoa{min-width:0;flex:1}.nome-pessoa h3,.nome-pessoa p,.perfil-publico h1,.bio,.arroba{white-space:normal;overflow-wrap:anywhere;word-break:normal;max-width:100%}.nome-pessoa h3{margin:0;color:#2f1a67}.nome-pessoa p{margin:6px 0;color:#65547e}.abrir{font-size:13px;font-weight:600}.mini-avatar,.avatar-publico{display:grid;place-items:center;background:#eae3f7;color:#4b2786;border-radius:50%;overflow:hidden;flex-shrink:0;font-weight:700}.mini-avatar{width:58px;height:58px;font-size:22px}.mini-avatar img,.avatar-publico img{width:100%;height:100%;object-fit:cover}.perfil-publico{padding:0;overflow:hidden;margin-top:20px}.capa-publica{width:100%;aspect-ratio:4 / 1;height:auto;background:linear-gradient(120deg,#2f1a67,#6a48a6)}.capa-publica img{width:100%;height:100%;object-fit:cover}.dados-publicos{padding:0 28px 30px}.avatar-publico{position:relative;width:104px;height:104px;font-size:38px;margin-top:-52px;border:4px solid white;box-sizing:border-box}.rotulo{display:block;color:#65547e;font-size:12px;letter-spacing:1px;font-weight:600;margin-top:18px}.perfil-publico h1{font-size:clamp(24px,4vw,36px);color:#2f1a67;margin:8px 0}.arroba{color:#65418f;margin:0}.membro{color:#65547e;font-size:14px}.perfil-publico h2{margin-top:24px}.bio{white-space:pre-wrap;line-height:1.6}@media(max-width:480px){.dados-publicos{padding:0 18px 24px}}
`]})
export class Perfis implements OnInit,OnDestroy {
 private http=inject(HttpClient);private route=inject(ActivatedRoute);private sub?:Subscription;private req?:Subscription;
 id=signal('');termo='';pagina=0;lista=signal<Pessoa[]>([]);perfil=signal<Pessoa|null>(null);erro=signal('');buscou=signal(false);carregando=signal(false);imagemUrl=imagemUrl;
 ngOnInit(){this.sub=this.route.paramMap.subscribe(params=>{this.req?.unsubscribe();this.perfil.set(null);this.erro.set('');const id=params.get('id')||'';this.id.set(id);this.carregando.set(!!id);if(id){this.req=this.http.get<Pessoa>(API_URL+'/perfis/'+encodeURIComponent(id)).subscribe({next:p=>{this.perfil.set(p);this.carregando.set(false);},error:()=>{this.erro.set('Perfil indisponível.');this.carregando.set(false);}});}});}
 ngOnDestroy(){this.sub?.unsubscribe();this.req?.unsubscribe();}
 inicial(p:Pessoa){return (p.nomeExibicao||p.arroba.replace(/^@/,'')||'?').charAt(0).toUpperCase();}
 data(s:string){const d=new Date(s+'T12:00:00');return Number.isNaN(d.getTime())?s:d.toLocaleDateString('pt-BR',{month:'long',year:'numeric'});}
 buscar(){const termo=this.termo.trim();if(termo.length<2)return;this.req?.unsubscribe();this.erro.set('');this.carregando.set(true);this.req=this.http.get<Pessoa[]>(API_URL+'/perfis/pesquisar',{params:{termo,pagina:this.pagina}}).subscribe({next:v=>{this.lista.set(v);this.buscou.set(true);this.carregando.set(false);},error:()=>{this.erro.set('Não foi possível pesquisar. Tente novamente.');this.carregando.set(false);}});}
}
