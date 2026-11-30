import { switchMap, catchError, of } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  ChangeDetectorRef,
  Component, DestroyRef, inject,
  OnInit
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { AuthService } from '../../services/auth.service';
import { API_URL, mapsUrl } from '../../config/api.config';
import { ActivatedRoute } from '@angular/router';

import { Evento } from '../../models/evento';
import { EventoService } from '../../services/evento-service';

import { Hoteis } from '../../shared/components/hoteis/hoteis';
import { HeaderDetalhe } from '../../shared/components/detalhes-evento/header-detalhe/header-detalhe';
import { InfoEsquerda } from '../../shared/components/detalhes-evento/info-esquerda/info-esquerda';
import { CheckoutSidebar } from '../../shared/components/detalhes-evento/checkout-sidebar/checkout-sidebar';
import { Header } from '../../shared/components/header/header';
import { Footer } from '../../shared/components/footer/footer';

@Component({
  selector: 'app-detalhes-evento',
  standalone: true,
  imports: [
    CommonModule,
    HeaderDetalhe,
    Hoteis,
    InfoEsquerda,
    CheckoutSidebar,
    Header,
    Footer
  ],
  templateUrl: './detalhes-evento.html',
  styleUrl: './detalhes-evento.css'
})
export class DetalhesEvento implements OnInit {
  private destroyRef=inject(DestroyRef);
  evento?: Evento;
  diaSelecionadoIndex = 0;
  erro = '';
  fotoIndex = 0;
  get fotos(){return [...new Set([this.evento?.imagem,...(this.evento?.galeria||[])].filter((x): x is string=>!!x))];}
  mudarFoto(delta:number){if(this.fotos.length)this.fotoIndex=(this.fotoIndex+delta+this.fotos.length)%this.fotos.length;}
  get hotelUrl(){const e=this.evento;if(!e||!e.exibirMapa)return '';return mapsUrl(`hotéis perto de ${e.enderecoCompleto||''}, ${e.cidade}, ${e.uf}, ${e.lat}, ${e.lng}`);}

  constructor(
    private route: ActivatedRoute,
    private eventoService: EventoService,
    private cdr: ChangeDetectorRef,
    private http: HttpClient,
    private auth: AuthService
  ) {}

  ngOnInit(): void {
    this.route.paramMap.pipe(
      switchMap(params => {
        this.evento=undefined;
        this.erro='';
        return this.eventoService.obterEventoPorSlug(params.get('slug') || '').pipe(
          catchError(() => { this.erro='Evento indisponível.'; return of(undefined); })
        );
      }),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(evento => {
      this.evento=evento;
      this.fotoIndex=0;
      this.diaSelecionadoIndex=0;
      if(!evento && !this.erro)this.erro='Evento não encontrado.';
      if(evento && this.auth.accessToken && evento.statusEvento==='PUBLICADO')
        this.http.post(API_URL+'/perfis/me/historico/'+evento.id,{}).subscribe({error:()=>{}});
      this.cdr.markForCheck();
    });
    window.scrollTo(
      0,
      0
    );
  }

  mudarDia(
    index: number
  ): void {
    this.diaSelecionadoIndex =
      index;
  }
}