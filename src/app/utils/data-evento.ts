export function dataEventoValida(valor:string):boolean {
  const m=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(valor||'');
  if(!m)return false;
  const [ano,mes,dia,hora,minuto]=m.slice(1).map(Number);
  if(ano<1900||ano>2100||mes<1||mes>12||dia<1||hora>23||minuto>59)return false;
  return dia<=new Date(Date.UTC(ano,mes,0)).getUTCDate();
}

export function formatarHorario(valor: string): string {
  if (!valor) return '';
  const [dia, hora] = valor.split('T');
  return dia.split('-').reverse().join('/') + ' às ' + (hora || '').slice(0, 5);
}

export function diaSeguinte(valor: string): string {
  if (!dataEventoValida(valor)) return '';
  const dia = new Date(valor + ':00Z');
  dia.setUTCDate(dia.getUTCDate() + 1);
  const proximo = dia.toISOString().slice(0, 16);
  return dataEventoValida(proximo) ? proximo : '';
}

const relogioBrasilia = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
});

export function agoraBrasilia(instante = new Date()): string {
  const partes = Object.fromEntries(relogioBrasilia.formatToParts(instante).map(p => [p.type, p.value]));
  return partes['year']+'-'+partes['month']+'-'+partes['day']+'T'+partes['hour']+':'+partes['minute'];
}
