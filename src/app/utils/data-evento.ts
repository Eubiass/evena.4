export function dataEventoValida(valor:string):boolean {
  const m=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(valor||'');
  if(!m)return false;
  const [ano,mes,dia,hora,minuto]=m.slice(1).map(Number);
  if(ano<1900||ano>2100||mes<1||mes>12||dia<1||hora>23||minuto>59)return false;
  return dia<=new Date(Date.UTC(ano,mes,0)).getUTCDate();
}
