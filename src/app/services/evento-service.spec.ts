import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { EventoService } from './evento-service';
import { API_URL } from '../config/api.config';

describe('EventoService: imagens do destaque', () => {
  let service: EventoService;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(EventoService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());
  it('prioriza a capa e usa o banner apenas se a capa estiver vazia', () => {
    let imagens: string[] = [];
    service.getDestaques().subscribe(eventos => imagens = eventos.map(e => e.imagem));
    http.expectOne(`${API_URL}/eventos/destaques`).flush([
      { id: 1, capa: '/capa.jpg', banner: '/banner.jpg' },
      { id: 2, capa: ' ', banner: '/banner.jpg' },
      { id: 3, capa: null, banner: null }
    ]);
    expect(imagens).toEqual(['/capa.jpg', '/banner.jpg', '']);
  });
});
