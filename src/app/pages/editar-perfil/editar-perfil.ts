import { recortarImagem } from '../../utils/recorte-imagem';
import { imagemConferida } from '../../utils/validacao-evento';
import { Component, inject, signal, OnInit, OnDestroy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { API_URL, API_ORIGIN, imagemUrl } from '../../config/api.config';
import { Header } from '../../shared/components/header/header';
import { Footer } from '../../shared/components/footer/footer';

@Component({standalone:true,imports:[FormsModule,RouterLink,Header,Footer],template:`
<app-header/>
<main class="v4-shell">
  <header class="v4-hero"><span>MINHA CONTA</span><h1>{{ titulo }}</h1><p>Deixe seu perfil com a sua identidade.</p></header>
  @if(erro()){<p role="alert" class="v4-error">{{erro()}}</p>}
  @if(aviso()){<p role="status" class="v4-note">{{aviso()}}</p>}
  @if(carregando()){<p aria-live="polite">Carregando seu perfil...</p>}
  @if(pronto()){
    <form class="v4-panel" (ngSubmit)="salvar()">
      <fieldset [disabled]="ocupado()">
        @if(!secaoImagem){
          <div class="v4-grid">
            <label>Nome<input name="nome" [(ngModel)]="f.nome" required></label>
            <label>Nome de exibição<input name="exibicao" [(ngModel)]="f.nomeExibicao" maxlength="100"></label>
            <label>Arroba<input name="arroba" [(ngModel)]="f.arroba" required maxlength="50"><small>Alterável a cada 30 dias.</small></label>
            <label>Telefone<input name="telefone" [(ngModel)]="f.telefone"></label>
          </div>
          <label>Sobre mim<textarea name="descricao" [(ngModel)]="f.descricao" rows="4"></textarea></label>
        }
        <div [class.v4-grid]="!secaoImagem">
          @if(secaoImagem!=='banner'){
            <label>Foto de perfil<input type="file" accept="image/png,image/jpeg,image/webp" (change)="selecionar($event,'foto')"><small>PNG, JPG ou WebP de até 5 MB.</small>
              @if(previews.foto||f.foto){<img class="v4-avatar" [src]="previews.foto||imagemUrl(f.foto)" alt="Prévia da foto de perfil">}
            </label>
          }
          @if(secaoImagem!=='foto'){
            <label>Banner do perfil — recomendado: 1600 × 400 px (4:1)<input type="file" accept="image/png,image/jpeg,image/webp" (change)="selecionar($event,'banner')"><small>PNG, JPG ou WebP de até 5 MB. Escolha Preencher no editor para ocupar todo o banner sem deformar a imagem. Para preservar a arte inteira, escolha Encaixar.</small>
              @if(previews.banner||f.banner){<img class="v4-thumb" [src]="previews.banner||imagemUrl(f.banner)" alt="Prévia do banner" style="width:100%;max-width:none;max-height:none;height:auto;aspect-ratio:4/1;object-fit:cover;background:#211638;display:block">}
            </label>
          }
        </div>
        @if(!secaoImagem){<p>O e-mail não pode ser alterado nesta versão.</p>}
        <div class="v4-actions"><a class="v4-secondary" [routerLink]="rotaVoltar">Voltar</a><button type="submit" class="v4-primary" [disabled]="!!secaoImagem && !arquivos[secaoImagem]">{{ocupado()?'Salvando…':'Salvar alterações'}}</button></div>
      </fieldset>
    </form>
    @if(!secaoImagem){
      @if(auth.getSessao()?.empresa?.validada){<section class="v4-panel"><h2>Site e redes sociais da empresa</h2><p>Os links serão públicos na página dos seus eventos. Informe URLs HTTPS completas.</p>@if(redesErro()){<p class="v4-error" role="alert">{{redesErro()}}</p>}@if(redesAviso()){<p class="v4-note">{{redesAviso()}}</p>}@if(redesProntas()){<form (ngSubmit)="salvarRedes()"><div class="v4-grid">@for(t of redesTipos;track t){<label>{{t}}<input type="url" [name]="t" [(ngModel)]="redes[t]" maxlength="500" placeholder="https://"></label>}</div><button class="v4-primary" [disabled]="ocupado()">Salvar links</button></form>}@else{<button type="button" class="v4-secondary" (click)="carregarRedes()">Carregar links</button>}</section>}
      <section class="v4-panel"><h2>Alterar senha</h2>
        <form (ngSubmit)="trocarSenha()">
          <label>Senha atual<input name="atual" type="password" autocomplete="current-password" [(ngModel)]="atual" required></label>
          <label>Nova senha<input name="nova" type="password" autocomplete="new-password" [(ngModel)]="nova" minlength="8" required></label>
          <button type="submit" class="v4-secondary" [disabled]="ocupado()">Alterar senha</button>
        </form>
      </section>
    }
  } @else if(!carregando()) {<a class="v4-secondary" [routerLink]="rotaVoltar">Voltar</a>}
</main><app-footer/>`,styles:['fieldset{border:0;padding:0;margin:0;min-width:0}']})
export class EditarPerfil implements OnInit, OnDestroy {
  auth=inject(AuthService);
  private http=inject(HttpClient);
  private route=inject(ActivatedRoute);
  private router=inject(Router);
  f={nome:'',nomeExibicao:'',arroba:'',telefone:'',descricao:'',foto:'',banner:''};
  arquivos:Record<'foto'|'banner',File|null>={foto:null,banner:null};
  previews:Record<'foto'|'banner',string>={foto:'',banner:''};
  secaoImagem:'foto'|'banner'|null=null;
  pronto=signal(false); carregando=signal(true); ocupado=signal(false); erro=signal(''); aviso=signal('');
  atual=''; nova=''; imagemUrl=imagemUrl;
  redesTipos=['SITE','INSTAGRAM','FACEBOOK','X','TIKTOK','YOUTUBE','LINKEDIN','DISCORD','WHATSAPP']; redes:Record<string,string>={}; redesProntas=signal(false); redesErro=signal(''); redesAviso=signal('');
  get titulo(){return this.secaoImagem==='foto'?'Alterar foto do perfil':this.secaoImagem==='banner'?'Alterar banner do perfil':'Editar perfil';}
  get rotaVoltar(){return this.auth.getSessao()?.empresa?'/perfil-organizador':'/perfil-usuario';}
  async ngOnInit(){
    const secao=this.route.snapshot.queryParamMap.get('secao');
    this.secaoImagem=secao==='foto'||secao==='banner'?secao:null;
    try{
      const p=await firstValueFrom(this.auth.atualizarSessao());
      for(const k of Object.keys(this.f) as (keyof typeof this.f)[])this.f[k]=p[k]||'';
      for(const k of ['foto','banner'] as const){if(this.f[k].startsWith(API_ORIGIN+'/uploads/'))this.f[k]=this.f[k].slice(API_ORIGIN.length);}
      this.pronto.set(true);
    }catch{this.erro.set('Não foi possível carregar seu perfil. Volte e tente novamente.');}
    finally{this.carregando.set(false);}
  }
  private limparPrevia(k:'foto'|'banner'){if(this.previews[k])URL.revokeObjectURL(this.previews[k]);this.previews[k]='';}
  ngOnDestroy(){this.limparPrevia('foto');this.limparPrevia('banner');}
  async selecionar(e:Event,k:'foto'|'banner'){
    const el=e.target as HTMLInputElement;const file=el.files?.[0];el.value='';if(!file||this.ocupado())return;
    this.ocupado.set(true);this.erro.set('');
    try{const imagem=await recortarImagem(await imagemConferida(file),k==='foto'?'foto':'perfil');if(!imagem)return;this.limparPrevia(k);this.arquivos[k]=imagem;this.previews[k]=URL.createObjectURL(imagem);}
    catch(e){this.erro.set(e instanceof Error?e.message:'Não foi possível editar a imagem.');}finally{this.ocupado.set(false);}
  }
  async salvar(){
    if(this.ocupado()||!this.pronto()||(this.secaoImagem&&!this.arquivos[this.secaoImagem]))return;
    this.ocupado.set(true);this.erro.set('');this.aviso.set('');
    try{
      const campos=this.secaoImagem?[this.secaoImagem]:['foto','banner'] as const;
      for(const k of campos){const file=this.arquivos[k];if(file){const form=new FormData();form.append('arquivo',file);this.f[k]=(await firstValueFrom(this.http.post<{url:string}>(API_URL+'/arquivos/imagens',form))).url;}}
      const dados=this.secaoImagem?{[this.secaoImagem]:this.f[this.secaoImagem]}:this.f;
      await firstValueFrom(this.http.put(`${API_URL}/perfis/${this.auth.getPerfilId()}`,dados));
      for(const k of campos){this.arquivos[k]=null;this.limparPrevia(k);}
      await firstValueFrom(this.auth.atualizarSessao());
      this.aviso.set('Perfil atualizado.');
      if(this.secaoImagem)await this.router.navigate([this.rotaVoltar]);
    }catch(e:any){this.erro.set(e.error?.erro||e.message||'Não foi possível salvar.');}
    finally{this.ocupado.set(false);}
  }
 async carregarRedes(){const empresa=this.auth.getSessao()?.empresa;if(!empresa?.validada)return;try{const lista=await firstValueFrom(this.http.get<{tipo:string;link:string}[]>(API_URL+'/empresas/'+empresa.id+'/redes-sociais'));this.redes=Object.fromEntries(lista.map(r=>[r.tipo,r.link]));this.redesProntas.set(true);}catch{this.redesErro.set('Não foi possível carregar as redes da empresa.');}}
 async salvarRedes(){const empresa=this.auth.getSessao()?.empresa;if(!empresa?.validada||!this.redesProntas()||this.ocupado())return;this.ocupado.set(true);this.redesErro.set('');this.redesAviso.set('');try{const dados=this.redesTipos.filter(t=>this.redes[t]?.trim()).map(tipo=>({tipo,link:this.redes[tipo].trim()}));await firstValueFrom(this.http.put(API_URL+'/empresas/'+empresa.id+'/redes-sociais',dados));this.redesAviso.set('Links públicos da empresa atualizados.');}catch(e:any){this.redesErro.set(e.error?.erro||'Não foi possível salvar os links.');}finally{this.ocupado.set(false);}}
  async trocarSenha(){
    if(this.ocupado()||this.secaoImagem)return;this.ocupado.set(true);this.erro.set('');
    try{await firstValueFrom(this.http.post(API_URL+'/perfis/me/alterar-senha',{senhaAtual:this.atual,novaSenha:this.nova}));this.atual=this.nova='';this.auth.logout();await this.router.navigate(['/login']);}
    catch(e:any){this.erro.set(e.error?.erro||'Não foi possível alterar a senha. Confira a senha atual.');}
    finally{this.ocupado.set(false);}
  }
}
