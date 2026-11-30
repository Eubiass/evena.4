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
 termoConta='';filtroEmpresa='PENDENTE';
 aba=signal('eventos');status='';pagina=0;lista=signal<any[]>([]);carregando=signal(false);ocupado=signal(false);erro=signal('');aviso=signal('');selecionado=signal<any>(null);acao='';motivo='';linkVerificado=false;titulo='';descricao='';ingresso='';transmissao='';imagemUrl=imagemUrl;private seq=0;
 ngOnInit(){this.carregar();}
 mudar(aba:string){if(this.ocupado())return;this.aba.set(aba);this.aviso.set('');this.pagina=0;this.selecionado.set(null);this.carregar();}
 async carregar(){const seq=++this.seq;this.carregando.set(true);this.erro.set('');this.lista.set([]);try{let url=`${API_URL}/admin/${this.aba()}`;if(this.aba()==='eventos')url+=`?pagina=${this.pagina}${this.status?'&status='+this.status:''}`;if(this.aba()==='logs')url+=`?pagina=${this.pagina}`;const dados=await firstValueFrom(this.aba()==='contas'?this.http.post<any[]>(`${API_URL}/admin/contas/pesquisar`,{termo:this.termoConta,pagina:this.pagina}):this.http.get<any[]>(url));if(seq===this.seq)this.lista.set(this.aba()==='empresas'?dados.filter(x=>this.filtroEmpresa==='todas'||(this.filtroEmpresa==='testes'?!!x.bl_teste:!x.bl_teste&&x.tx_status_validacao===this.filtroEmpresa)):dados);}catch(e:any){if(seq===this.seq)this.erro.set(e.error?.erro||(e.status===403?'Acesso restrito a administradores.':'Não foi possível carregar os dados.'));}finally{if(seq===this.seq)this.carregando.set(false);}}
 trocarPagina(n:number){this.pagina=Math.max(0,this.pagina+n);this.carregar();}
 abrir(x:any,a:string){this.aviso.set('');this.selecionado.set(x);this.acao=a;this.motivo='';this.linkVerificado=false;this.titulo=x.titulo||'';this.descricao=x.descricao||'';this.ingresso=x.linkIngresso||'';this.transmissao=x.linkTransmissao||'';this.erro.set('');}
 seguro(url:string):string|null{try{const u=new URL(url);return ['https:','http:'].includes(u.protocol)?u.href:null;}catch{return null;}}
 async confirmar(){const x=this.selecionado();if(!x||this.ocupado()||!this.motivo.trim())return;if(this.aba()==='eventos'&&['APROVAR','RESTAURAR'].includes(this.acao)&&(x.linkIngresso||x.linkTransmissao)&&!this.linkVerificado){this.erro.set('Confirme a análise manual de todos os links.');return;}this.ocupado.set(true);this.erro.set('');this.aviso.set('');let mensagem='Decisão registrada na auditoria.';try{if(this.aba()==='eventos'){await firstValueFrom(this.http.post(`${API_URL}/admin/eventos/${x.id}/moderacao`,{acao:this.acao,motivo:this.motivo,linkVerificado:this.linkVerificado,...(this.acao==='EDITAR'?{dados:{titulo:this.titulo,descricao:this.descricao,linkIngresso:this.ingresso,linkTransmissao:this.transmissao}}:{})}));}else if(this.aba()==='empresas'&&this.acao==='LIBERAR_TESTE'){await firstValueFrom(this.http.post(`${API_URL}/admin/contas/${x.id_perfil}/teste`,{motivo:this.motivo}));mensagem='Organizador de teste liberado. Peça para entrar novamente como organizador.';this.consultas.update(v=>{const n={...v};delete n[x.id_empresa];return n;});}else if(this.aba()==='empresas'){const validada=this.acao==='VALIDAR';const resultado=await firstValueFrom(this.http.patch<{validada:boolean;status:string}>(`${API_URL}/admin/empresas/${x.id_empresa}/validacao`,{validada,motivo:this.motivo}));const esperado=validada?'APROVADA':x.bl_validada?'REVOGADA':'REJEITADA';if(resultado?.validada!==validada||resultado.status!==esperado)throw new Error('Não foi possível confirmar a decisão da empresa. Atualize o painel.');mensagem=validada?'Empresa aprovada. O organizador já pode enviar eventos.':esperado==='REVOGADA'?'Autorização revogada.':'Empresa rejeitada.';this.consultas.update(v=>{const n={...v};delete n[x.id_empresa];return n;});}else if(this.aba()==='contas'){await firstValueFrom(this.http.post(`${API_URL}/admin/contas/${x.id}/${this.acao==='EXCLUIR_CONTA'?'excluir':'teste'}`,{motivo:this.motivo}));}else if(this.aba()==='denuncias'){await firstValueFrom(this.http.patch(`${API_URL}/admin/denuncias/${x.id_denuncia}`,{status:this.acao,motivo:this.motivo}));}this.selecionado.set(null);this.aviso.set(mensagem);await this.carregar();}catch(e:any){this.erro.set(e.error?.erro||(e.status>=500?'Não foi possível concluir a operação no servidor. Tente novamente.':e.status===403?'Você não tem permissão para esta operação.':e.status?'Não foi possível registrar a decisão.':e.message||'Falha ao registrar decisão.'));}finally{this.ocupado.set(false);}}
 consultas=signal<Record<number,{texto:string;ativa:boolean}>>({});
 async consultarCnpj(x:any){if(this.ocupado())return;this.ocupado.set(true);this.erro.set('');this.aviso.set('');this.consultas.update(v=>{const n={...v};delete n[x.id_empresa];return n;});try{const r=await firstValueFrom(this.http.get<{situacao:string;razaoSocial?:string;nomeFantasia?:string;ativa:boolean}>(`${API_URL}/admin/empresas/${x.id_empresa}/cnpj`));this.consultas.update(v=>({...v,[x.id_empresa]:{ativa:r.ativa,texto:r.situacao==='NAO_ENCONTRADO'?'CNPJ não encontrado na base consultada. Confira o número ou use o modo de teste para uma demonstração.':`${r.situacao}${r.razaoSocial?' — '+r.razaoSocial:''}${r.nomeFantasia?' / '+r.nomeFantasia:''}. ${r.ativa?'CNPJ ativo. Confira a titularidade antes de aprovar.':'CNPJ não ativo. A aprovação de empresa real não está disponível.'}`}}));}catch(e:any){this.erro.set(e.error?.erro||'Consulta indisponível.');}finally{this.ocupado.set(false);}}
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
