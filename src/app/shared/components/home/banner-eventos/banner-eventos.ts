import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { Subscription } from 'rxjs';
import { EventoService } from '../../../../services/evento-service';
import { Router } from '@angular/router';
import { Evento } from '../../../../models/evento';

@Component({
  selector: 'app-banner-eventos',
  standalone: true,
  imports: [],
  templateUrl: './banner-eventos.html',
  styleUrl: './banner-eventos.css',
})
export class BannerEventos implements OnInit, OnDestroy {
  listaBanner: Evento[] = []; // Começa vazia
  index = 0;
  timer: ReturnType<typeof setInterval> | undefined;
  pausado = false;
  private mouseDentro = false;
  private focoDentro = false;

  private carregamento?: Subscription;
  erro = false;

  readonly fallbackBanner = '/nomeEvena.svg';

  tratarErroImagemBanner(event: Event): void {
    const img = event.target as HTMLImageElement;
    const evento = this.listaBanner[this.index];
    const alternativa = evento?.imagemAlternativa;
    const atual = img.getAttribute('src');
    if (alternativa && atual !== alternativa && atual !== this.fallbackBanner) { img.src = alternativa; }
    else if (atual !== this.fallbackBanner) { img.src = this.fallbackBanner; }
  }

  private touchStartX = 0;
  private touchEndX = 0;
  private isMoving = false; // Proteção para não clicar enquanto desliza

  // CORREÇÃO: Injetado o 'Router' dentro do construtor
  constructor(
    private eventoService: EventoService,
    private cdr: ChangeDetectorRef,
    private router: Router
  ) {}

  ngOnInit() {
    this.carregamento = this.eventoService.getDestaques().subscribe({
      next: eventos => {
        this.listaBanner = eventos;
        this.index = 0;
        this.iniciarTimer();
        this.cdr.markForCheck();
      },
      error: () => { this.erro = true; this.cdr.markForCheck(); }
    });
  }

  ngOnDestroy() {
    this.carregamento?.unsubscribe();
    this.pararTimer();
  }

  iniciarTimer() {
    this.pararTimer();
    if (this.listaBanner.length < 2 || this.pausado || this.mouseDentro || this.focoDentro) return;
    this.timer = setInterval(() => {
      this.proximo(false);
    }, 4000);
  }

  pararTimer() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = undefined;
    }
  }

  proximo(manual: boolean = true) {
    if (this.listaBanner.length === 0) return;
    this.index = (this.index + 1) % this.listaBanner.length;
    this.cdr.detectChanges();
    if (manual) {
      this.iniciarTimer();
    }
  }

  anterior() {
    if (this.listaBanner.length === 0) return;
    this.index = (this.index - 1 + this.listaBanner.length) % this.listaBanner.length;
    this.cdr.detectChanges();
    this.iniciarTimer();
  }

  irPara(i: number) {
    if (!Number.isInteger(i) || i < 0 || i >= this.listaBanner.length) return;
    this.index = i;
    this.iniciarTimer(); // Reinicia o contador de 4 segundos
    this.cdr.detectChanges(); // Garante que a bolinha mude de cor na hora
  }

  handleKeyboardEvent(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      if (event.key === 'ArrowRight') this.proximo(); else this.anterior();
    }
  }

  alternarPausa(): void { this.pausado = !this.pausado; this.iniciarTimer(); }
  mouseNoBanner(dentro: boolean): void { this.mouseDentro = dentro; this.iniciarTimer(); }
  focoNoBanner(event: FocusEvent, dentro: boolean): void {
    if (!dentro && event.relatedTarget instanceof Node && (event.currentTarget as HTMLElement).contains(event.relatedTarget)) return;
    this.focoDentro = dentro;
    this.iniciarTimer();
  }
  cancelarToque(): void { this.isMoving = false; this.iniciarTimer(); }

  touchStart(e: TouchEvent) {
    this.touchStartX = e.changedTouches[0].screenX;
    this.isMoving = false;
    this.pararTimer();
  }

  touchEnd(e: TouchEvent) {
    this.touchEndX = e.changedTouches[0].screenX;
    const diff = Math.abs(this.touchStartX - this.touchEndX);
    
    if (diff > 50) {
      this.isMoving = true;
      setTimeout(() => { this.isMoving = false; }, 350);
    }
    
    this.handleSwipe();
  }

  handleSwipe() {
    const threshold = 50;
    const diff = this.touchStartX - this.touchEndX;

    if (Math.abs(diff) > threshold) {
      if (diff > 0) this.proximo();
      else this.anterior();
    }
    this.iniciarTimer();
  }

  abrirEvento(id: number) {
    if (this.isMoving) return;
    
    // Gera o slug com base no título antes de navegar
    const slug = String(id);
    this.router.navigate(['/detalhes-evento', slug]);
  }

  // Função para converter o título em slug (se você já tiver uma global, pode importar)
  gerarSlug(texto: string): string {
    return texto
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-') // <-- Adicione isso aqui para garantir um único hífen
      .trim();
  }
}
