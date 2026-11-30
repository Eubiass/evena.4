import { describe, expect, it } from 'vitest';
import { agoraBrasilia, dataEventoValida, diaSeguinte, formatarHorario } from './data-evento';

describe('horários do evento', () => {
  it('mantém o horário ao avançar para o dia seguinte', () => {
    expect(diaSeguinte('2028-02-28T23:30')).toBe('2028-02-29T23:30');
    expect(diaSeguinte('2028-12-31T01:00')).toBe('2029-01-01T01:00');
  });
  it('recusa datas impossíveis e respeita o último ano aceito', () => {
    expect(dataEventoValida('2027-02-29T10:00')).toBe(false);
    expect(diaSeguinte('2100-12-31T23:00')).toBe('');
  });
  it('usa a data de Brasília mesmo quando já virou o dia em UTC', () => {
    expect(agoraBrasilia(new Date('2026-12-01T02:30:00Z'))).toBe('2026-11-30T23:30');
    expect(formatarHorario('2026-12-01T00:30:00')).toBe('01/12/2026 às 00:30');
  });
});
