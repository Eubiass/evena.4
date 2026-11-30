import { CommonModule } from '@angular/common';
import {
  Component,
  inject,
  Input, OnChanges
} from '@angular/core';
import {
  DomSanitizer,
  SafeResourceUrl
} from '@angular/platform-browser';

import { Evento } from '../../../../../models/evento';

@Component({
  selector: 'app-localizacao-bloco',
  standalone: true,
  imports: [
    CommonModule
  ],
  templateUrl: './localizacao-bloco.html',
  styleUrl: './localizacao-bloco.css'
})
export class LocalizacaoBloco implements OnChanges {
  @Input()
  evento?: Evento;

  private sanitizer =
    inject(DomSanitizer);

  mapaUrl: SafeResourceUrl | null = null;
  ngOnChanges(): void {
    const e=this.evento;
    this.mapaUrl=e?.exibirMapa && e.formato!=='ONLINE' && Number.isFinite(e.lat) && Number.isFinite(e.lng)
      ? this.sanitizer.bypassSecurityTrustResourceUrl('https://maps.google.com/maps?q='+e.lat+','+e.lng+'&z=15&output=embed')
      : null;
  }

  abrirNoMaps(): void {
    if (
      !this.evento
        ?.enderecoCompleto
    ) {
      return;
    }

    const enderecoQuery =
      encodeURIComponent(
        this.evento.exibirMapa ? `${this.evento.lat},${this.evento.lng}` : `${this.evento.localNome || ''} ${this.evento.enderecoCompleto} ${this.evento.cidade} ${this.evento.uf}`
      );

    window.open(
      `https://www.google.com/maps/search/?api=1&query=${enderecoQuery}`,
      '_blank', 'noopener,noreferrer'
    );
  }
}