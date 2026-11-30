interface Candidato {
  nome: string;
  descricao?: string;
}

function normalizar(valor: string): string {
  return valor.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

function umaEdicao(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  if (a.length > b.length) return umaEdicao(b, a);
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + Number(a.length === b.length)) === b.slice(i + 1);
}

export function filtrarArtistas<T extends Candidato>(busca: string, artistas: T[]): T[] {
  const q = normalizar(busca);
  if (!q) return [];
  const compacto = q.replace(/ /g, '');
  const derivado = /\b(cover|tributo|tribute|parodia|parody)\b/;
  const grupos: T[][] = [[], [], []];
  for (const artista of artistas) {
    const nome = normalizar(artista.nome);
    if (!derivado.test(q) && derivado.test(nome + ' ' + normalizar(artista.descricao || ''))) continue;
    const n = nome.replace(/ /g, '');
    if (n === compacto) grupos[0].push(artista);
    else if (compacto.length >= 4 && umaEdicao(compacto, n)) grupos[1].push(artista);
    else if (nome.startsWith(q + ' ') || (q.length >= 3 && (' ' + nome).includes(' ' + q)))
      grupos[2].push(artista);
  }
  return (grupos.find(g => g.length) || []).slice(0, 8);
}
