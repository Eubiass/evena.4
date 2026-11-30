import type { ArtistaDetalhado } from "../../../../../models/evento";
import { Component, Input } from "@angular/core";

@Component({
  selector: "app-lineup-bloco",
  imports: [],
  templateUrl: "./lineup-bloco.html",
  styleUrl: "./lineup-bloco.css",
})
export class LineupBloco {
  @Input() artistas: string[] | undefined;
  @Input() detalhes: ArtistaDetalhado[] | undefined;
  get cards(): ArtistaDetalhado[]{const nomes=this.artistas??[];const dados=this.detalhes??[];return [...dados.filter(a=>nomes.includes(a.nome)),...nomes.filter(n=>!dados.some(a=>a.nome===n)).map((nome,i)=>({id:-(i+1),nome}))];}
  links(a:ArtistaDetalhado){return (Array.isArray(a.links)?a.links:[]).filter(l=>typeof l.url==='string'&&l.url.startsWith('https://'));}
}
