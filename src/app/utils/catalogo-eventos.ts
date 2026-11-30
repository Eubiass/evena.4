export const CATEGORIAS_EVENTO = ['Música', 'Esportes', 'eSports', 'Cultura', 'Gastronomia', 'Teatro', 'Festival', 'Tecnologia', 'Educação', 'Infantil', 'Networking', 'Workshop', 'Stand-up'];
export function chaveCategoria(v:string):string{return (v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();}
export function nomeCategoria(v:string):string{return CATEGORIAS_EVENTO.find(c=>chaveCategoria(c)===chaveCategoria(v))||v||'';}
export const ESTADOS_BR = ['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'];
export const COMODIDADES_EVENTO = ['Acessibilidade','Estacionamento','Wi-Fi','Alimentação','Banheiros','Segurança','Pet friendly','Espaço kids','Guarda-volumes','Ar-condicionado'];
