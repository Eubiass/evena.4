import { describe, expect, it } from 'vitest';
import { filtrarArtistas } from './busca-artista';

const banda = { nome: 'Linkin Park' };
const parodia = { nome: 'Linkin Park', descricao: 'parody' };
const cover = { nome: 'Linkin Park Cover Ribeirão' };
const bandas = [parodia, cover, { nome: '1StepKloser', descricao: 'tribute band' },
  { nome: 'Chester Bennington' }, banda, { nome: 'Projekt Xero – Linkin Park Tribute' }];
const laufey = [{ nome: 'Laufey' }, { nome: 'Laufey Soffía' }, { nome: 'Laufey Jensdóttir' },
  { nome: 'Laufey Sigurðardóttir' }, { nome: 'Laufeyjar Sonr' }, { nome: 'Karlotta Laufey Halldórsdóttir' }];

describe('relevância das atrações', () => {
  it('seleciona a banda original', () => expect(filtrarArtistas('linkin park', bandas)).toEqual([banda]));
  it('prioriza o nome artístico exato', () => expect(filtrarArtistas('Laufey', laufey)).toEqual([laufey[0]]));
  it('aceita a busca explícita por um cover', () => expect(filtrarArtistas('linkin park cover', bandas)).toEqual([cover]));
  it('aceita variações de acento', () => expect(filtrarArtistas('laufey soffia', laufey)).toEqual([laufey[1]]));
  it('aceita um erro de digitação', () => expect(filtrarArtistas('lauffey', laufey)).toEqual([laufey[0]]));
  it('mantém homônimos quando há dados insuficientes para distingui-los', () => {
    const nomes = [{ nome: 'Sol', descricao: 'cantora' }, { nome: 'Sol', descricao: 'banda' }];
    expect(filtrarArtistas('sol', nomes)).toEqual(nomes);
  });
  it('permite busca por nome incompleto', () => expect(filtrarArtistas('linkin', bandas)).toEqual([banda]));
  it('não sugere nomes sem relação', () => expect(filtrarArtistas('outro artista', bandas)).toEqual([]));
});
