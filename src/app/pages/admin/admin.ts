import { Component, inject, signal, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { API_URL, imagemUrl } from '../../config/api.config';
import { Header } from '../../shared/components/header/header';
@Component({selector:'app-admin',standalone:true,imports:[FormsModule,RouterLink,Header],templateUrl:'./admin.html',styleUrl:'./admin.css'})
export class Admin implements OnInit {
 private http=inject(HttpClient);auth=inject(AuthService);private router=inject(Router);
 abas=[{id:'eventos',nome:'Eventos',icon:'bi-calendar-event'},{id:'empresas',nome:'Empresas e CNPJ',icon:'bi-building'},{id:'denuncias',nome:'Denúncias',icon:'bi-flag'},{id:'contas',nome:'Contas',icon:'bi-people'},{id:'logs',nome:'Auditoria',icon:'bi-clock-history'}];
 termoConta='';
 aba=signal('eventos');status='';pagina=0;lista=signal<any[]>([]);carregando=signal(false);ocupado=signal(false);erro=signal('');aviso=signal('');selecionado=signal<any>(null);acao='';motivo='';linkVerificado=false;titulo='';descricao='';ingresso='';transmissao='';imagemUrl=imagemUrl;private seq=0;
 ngOnInit(){this.carregar();}
 mudar(aba:string){this.aba.set(aba);this.pagina=0;this.selecionado.set(null);this.carregar();}
 async carregar(){const seq=++this.seq;this.carregando.set(true);this.erro.set('');this.lista.set([]);try{let url=`${API_URL}/admin/${this.aba()}`;if(this.aba()==='eventos')url+=`?pagina=${this.pagina}${this.status?'&status='+this.status:''}`;if(this.aba()==='logs')url+=`?pagina=${this.pagina}`;const dados=await firstValueFrom(this.aba()==='contas'?this.http.post<any[]>(`${API_URL}/admin/contas/pesquisar`,{termo:this.termoConta,pagina:this.pagina}):this.http.get<any[]>(url));if(seq===this.seq)this.lista.set(dados);}catch(e:any){if(seq===this.seq)this.erro.set(e.error?.erro||(e.status===403?'Acesso restrito a administradores.':'Não foi possível carregar os dados.'));}finally{if(seq===this.seq)this.carregando.set(false);}}
 trocarPagina(n:number){this.pagina=Math.max(0,this.pagina+n);this.carregar();}
 abrir(x:any,a:string){this.selecionado.set(x);this.acao=a;this.motivo='';this.linkVerificado=false;this.titulo=x.titulo||'';this.descricao=x.descricao||'';this.ingresso=x.linkIngresso||'';this.transmissao=x.linkTransmissao||'';this.erro.set('');}
 seguro(url:string):string|null{try{const u=new URL(url);return ['https:','http:'].includes(u.protocol)?u.href:null;}catch{return null;}}
 async confirmar(){const x=this.selecionado();if(!x||this.ocupado()||!this.motivo.trim())return;if(this.aba()==='eventos'&&['APROVAR','RESTAURAR'].includes(this.acao)&&(x.linkIngresso||x.linkTransmissao)&&!this.linkVerificado){this.erro.set('Confirme a análise manual de todos os links.');return;}this.ocupado.set(true);this.erro.set('');try{if(this.aba()==='eventos'){await firstValueFrom(this.http.post(`${API_URL}/admin/eventos/${x.id}/moderacao`,{acao:this.acao,motivo:this.motivo,linkVerificado:this.linkVerificado,...(this.acao==='EDITAR'?{dados:{titulo:this.titulo,descricao:this.descricao,linkIngresso:this.ingresso,linkTransmissao:this.transmissao}}:{})}));}else if(this.aba()==='empresas'){await firstValueFrom(this.http.patch(`${API_URL}/admin/empresas/${x.id_empresa}/validacao`,{validada:this.acao==='VALIDAR',motivo:this.motivo}));}else if(this.aba()==='contas'){await firstValueFrom(this.http.post(`${API_URL}/admin/contas/${x.id}/${this.acao==='EXCLUIR_CONTA'?'excluir':'teste'}`,{motivo:this.motivo}));}else if(this.aba()==='denuncias'){await firstValueFrom(this.http.patch(`${API_URL}/admin/denuncias/${x.id_denuncia}`,{status:this.acao,motivo:this.motivo}));}this.selecionado.set(null);this.aviso.set('Decisão registrada na auditoria.');await this.carregar();}catch(e:any){this.erro.set(e.error?.erro||e.message||'Falha ao registrar decisão.');}finally{this.ocupado.set(false);}}
 consultas=signal<Record<number,string>>({});
 async consultarCnpj(x:any){if(this.ocupado())return;this.ocupado.set(true);this.erro.set('');try{const r=await firstValueFrom(this.http.get<{situacao:string;razaoSocial?:string;nomeFantasia?:string;ativa:boolean}>(`${API_URL}/admin/empresas/${x.id_empresa}/cnpj`));this.consultas.update(v=>({...v,[x.id_empresa]:`${r.situacao} — ${r.razaoSocial||'Sem razão social retornada'}${r.nomeFantasia?' / '+r.nomeFantasia:''} (${r.ativa?'CNPJ ativo; confira a titularidade':'não aprovado'})`}));}catch(e:any){this.erro.set(e.error?.erro||'Consulta indisponível.');}finally{this.ocupado.set(false);}}
 async alternarDestaque(x:any){
   if(this.ocupado())return;
   this.ocupado.set(true);this.erro.set('');this.aviso.set('');
   try {
     const novo=await firstValueFrom(this.http.patch<any>(`${API_URL}/admin/eventos/${x.id}/destaque`,{destacar:!x.destaqueManual}));
     this.lista.update(lista=>lista.map(item=>item.id===x.id&&this.aba()==='eventos'?novo:item));
     this.aviso.set(novo.destaqueManual?'Evento destacado no banner.':'Evento voltou ao ranking automático.');
   } catch(e:any){this.erro.set(e.error?.erro||'Não foi possível alterar o destaque.');}
   finally{this.ocupado.set(false);}
 }
 sair(){this.auth.logout();this.router.navigate(['/']);}
}
