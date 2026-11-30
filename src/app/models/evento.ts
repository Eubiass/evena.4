export interface ArtistaDetalhado {id:number;nome:string;mbid?:string|null;links?:{tipo:string;url:string}[];}

export interface DiaFestival {
  horario?: string;
  nomeSemana: string;
  numeroDia: string;
  mesAno?: string;
  descricaoEspecifica?: string;
  artistasDoDia?: string[];
}

export interface Evento {
  formato?: string;
  id: number;
  statusEvento?: string;
  linkVerificado?: boolean;
  googleMapsUrl?: string;
  galeria?: string[];
  planta?: string;
  dataHoraFim?: string;
  titulo: string;
  preco: number;
  imagem: string;
  imagemAlternativa?: string;
  descricao?: string;
  informacoesAdicionais?: string;

  horario: string;
  horarioAbertura?: string;
  dataExibicao: string;

  datasOcorrencia: string[];
  sessoes?: {dataHora:string;dataHoraFim:string|null}[];
  diasDetalhados?: DiaFestival[];

  intervalo?: {
    inicio: string;
    fim: string;
  };

  localNome: string;
  enderecoCompleto?: string;
  exibirMapa?: boolean;

  cidade: string;
  uf: string;

  lat: number;
  lng: number;

  distancia?: number;

  categoria: string;
  categorias?: string[];
  comodidades?: string[];
  perguntas?: {id:number;pergunta:string;resposta:string}[];
  artista?: string[];
  artistasDetalhados?: ArtistaDetalhado[];

  linkCompra?: string;
  classificacao?: string;
  organizadorNome?: string;
  organizadorPerfilId?: number;
  organizadorFoto?: string;
  organizadorVerificado?: boolean;
  organizadorRedes?: {tipo:string;link:string}[];

  acessibilidade?: boolean;
  estacionamento?: boolean;
  wifi?: boolean;

  online?: string;
}