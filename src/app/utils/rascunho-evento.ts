export interface ImagensRascunho {
  capa: File | null;
  banner: File | null;
  planta: File | null;
  galeria: File[];
}

interface Registro<T> {
  dados: T;
  revisao: string;
  arquivos: string[];
  capa: string | null;
  banner: string | null;
  planta: string | null;
  galeria: string[];
}

let abertura: Promise<IDBDatabase> | undefined;

function banco(): Promise<IDBDatabase> {
  if (!abertura) {
    abertura = new Promise<IDBDatabase>((resolve, reject) => {
      const pedido = indexedDB.open('evena-rascunhos', 1);
      pedido.onupgradeneeded = () => {
        pedido.result.createObjectStore('formularios');
        pedido.result.createObjectStore('imagens');
      };
      pedido.onerror = () => reject(pedido.error);
      pedido.onsuccess = () => {
        const db = pedido.result;
        db.onversionchange = () => { db.close(); abertura = undefined; };
        resolve(db);
      };
    }).catch(erro => { abertura = undefined; throw erro; });
  }
  return abertura;
}

export class RascunhoEvento<T> {
  private revisao: string | undefined;
  private fila: Promise<void> = Promise.resolve();
  private ids = new WeakMap<File, string>();
  constructor(private chave: string) {}

  async recuperar(): Promise<{dados: T; imagens: ImagensRascunho} | undefined> {
    const db = await banco();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(['formularios', 'imagens']);
      const pedido = tx.objectStore('formularios').get(this.chave);
      let registro: Registro<T> | undefined;
      const arquivos = new Map<string, File>();
      tx.onabort = () => reject(tx.error || new Error('Falha ao recuperar as imagens.'));
      pedido.onsuccess = () => {
        registro = pedido.result;
        for (const id of registro?.arquivos || []) {
          const leitura = tx.objectStore('imagens').get(id);
          leitura.onsuccess = () => {
            if (!(leitura.result instanceof File)) { tx.abort(); return; }
            arquivos.set(id, leitura.result);
            this.ids.set(leitura.result, id);
          };
        }
      };
      tx.oncomplete = () => {
        this.revisao = registro?.revisao;
        if (!registro) { resolve(undefined); return; }
        const imagem = (id: string | null) => id ? arquivos.get(id)! : null;
        resolve({dados: registro.dados, imagens: {
          capa: imagem(registro.capa), banner: imagem(registro.banner), planta: imagem(registro.planta),
          galeria: registro.galeria.map(id => arquivos.get(id)!)
        }});
      };
    });
  }

  salvar(dados: T, imagens: ImagensRascunho): Promise<void> {
    const arquivos = new Map<string, File>();
    const identificar = (file: File | null) => {
      if (!file) return null;
      const id = this.ids.get(file) || crypto.randomUUID();
      this.ids.set(file, id);
      arquivos.set(id, file);
      return id;
    };
    const registro = {
      dados: structuredClone(dados), revisao: crypto.randomUUID(),
      capa: identificar(imagens.capa), banner: identificar(imagens.banner), planta: identificar(imagens.planta),
      galeria: imagens.galeria.map(file => identificar(file)!), arquivos: [...arquivos.keys()]
    };
    return this.gravar(registro, arquivos);
  }

  excluir(): Promise<void> { return this.gravar(undefined, new Map()); }

  private gravar(registro: Registro<T> | undefined, arquivos: Map<string, File>): Promise<void> {
    const operacao = this.fila.then(async () => {
      const db = await banco();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(['formularios', 'imagens'], 'readwrite');
        const formularios = tx.objectStore('formularios');
        const imagens = tx.objectStore('imagens');
        const leitura = formularios.get(this.chave);
        let conflito = false;
        leitura.onsuccess = () => {
          const anterior: Registro<T> | undefined = leitura.result;
          if (anterior?.revisao !== this.revisao) { conflito = true; tx.abort(); return; }
          const existentes = new Set(anterior?.arquivos || []);
          for (const id of existentes) if (!arquivos.has(id)) imagens.delete(id);
          for (const [id, file] of arquivos) if (!existentes.has(id)) imagens.put(file, id);
          if (registro) formularios.put(registro, this.chave);
          else formularios.delete(this.chave);
        };
        tx.oncomplete = () => { this.revisao = registro?.revisao; resolve(); };
        tx.onabort = () => reject(conflito
          ? new Error('Outra aba alterou o rascunho. Reabra o formulário para carregar a versão salva.')
          : new Error('Falha ao salvar neste navegador. Verifique o espaço livre e tente novamente.'));
      });
    });
    this.fila = operacao.catch(() => {});
    return operacao;
  }
}
