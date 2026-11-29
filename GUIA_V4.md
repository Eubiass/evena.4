# EVENA Web V4 — atualização para homologação

Base: `evena.4-main (9).zip`. API usada: a V4 publicada no App Service `evena-api-v3`. Nenhuma alteração no banco ou na API, e nenhum recurso novo do Azure é necessário para este frontend. O app Flutter ainda precisa de integração própria.

## Instalar e validar

Node.js 24 LTS (mesma versão do workflow existente). Na pasta com `package.json`: `npm install` e `npm run build`. Não publique se a compilação falhar. O ambiente de preparação não conseguiu baixar os pacotes do npm (DNS EAI_AGAIN); o build Angular, strictTemplates e testes E2E não foram executados. A sintaxe/transpilação TypeScript de 126 arquivos e 5 verificações da lógica de distância/ordenação/filtragem de hospedagens passaram. Testes de componentes originais são scaffolds e não representam uma homologação completa.

`npm start` serve a interface local, mas as chamadas reais podem ser bloqueadas pelo CORS: a API foi configurada para aceitar somente o domínio HTTPS do site no Azure. Para desenvolvimento, autorize temporariamente `http://localhost:4200` junto com a origem de produção em EVENA_CORS_ORIGINS e remova ao terminar. Nunca exponha chaves, credenciais ou tokens no repositório. Antes de transmitir credenciais reais, confirme que o alerta do Google Safe Browsing do domínio da API foi resolvido.

## Publicar na hospedagem existente

Use uma branch de revisão no repositório `Eubiass/evena.4`. Preserve o `.git` do clone, não copie `node_modules`, `dist`, `.angular` ou secrets. Compare as alterações com a versão mais recente de main; se seu colega alterou os mesmos arquivos, faça merge em vez de sobrescrever. O workflow `main_evena.yml` mantém os secrets OIDC originais, constrói Angular e publica no App Service `evena` apenas em main. Pull requests fazem build sem deploy. Removido o workflow antigo `azure-static-web-apps-calm-ground-019910b0f.yml`; remova-o também do clone após confirmar que a hospedagem antiga não é usada. Não use force push. O proprietário precisa autorizar o PR e confirmar os secrets existentes.

## Uso das telas

- Login/cadastro: tokens JWT em memória e refresh serializado. Atualizar a página ou fechar a aba exige novo login; sem cookies HttpOnly do backend não guardamos refresh em localStorage. Logout revoga sessões conforme API. Login social e recuperação por e-mail ainda não estão integrados (não há rotas para isso).
- Perfil: editar nome, nome de exibição, arroba, descrição, telefone, fotos, banner e senha. Busca em Pessoas. Organizador pendente pode visualizar sua conta; criação/listagem privada de eventos aguarda validação CNPJ. Se cadastro da empresa falhar depois de cadastrar o perfil, entre como frequentador e use Configurações > Cadastrar empresa.
- Criação: novo formulário responsivo nas cores EVENA; categoria real do banco, datas com término, preço, link de ingresso/transmissão, CEP, coordenadas (copie do Maps), galeria, capa, banner, planta, comodidades, artistas previamente cadastrados e uma pergunta opcional. O envio usa a rota atômica. Rascunhos de texto e URLs já enviadas ficam locais por perfil, arquivos ainda não enviados precisam ser selecionados novamente. Edição de eventos existentes usa requisições separadas e pode salvar parcialmente se uma falhar; categoria e FAQ existentes são preservadas. O backend não fornece endpoint atômico de edição completa. Depois da edição, o evento volta à revisão.
- Admin: `/admin` requer papel ADMIN no backend. Filas reais de eventos, empresas, denúncias e logs. A aprovação/ restauração exige conferir links, e todas as decisões precisam de motivo. É análise manual, não scanner de URLs ou consulta automática à Receita. Use o script de promoção de admin separado, somente depois de criar sua conta pelo site. Não exponha o script/credenciais no frontend. Reentre na conta depois da promoção.
- Ingressos: abre apenas URL aprovada, sem busca alternativa de ingressos não verificados. Denúncias vão à API. Galeria, planta e fim são exibidos nos detalhes. Histórico/favoritos usam a API.
- Hotéis: clique em Mostrar hospedagens em eventos presenciais. Busca por até 3 km no Overpass/OpenStreetMap, distância em linha reta, cache em memória de 30 min e limite de 10 resultados. Dados reais quando o serviço responde; pode estar desatualizado, vazio ou indisponível. Atribuição OSM na interface. Botão alternativo abre Google Maps por Maps URLs, sem chave. Sem preços, disponibilidade ou reservas; para Google Places dentro do site, seria preciso API e controle de cobrança. Overpass público é apenas para projeto pequeno e uso leve. Evite consultas automáticas em massa. Fontes: https://wiki.openstreetmap.org/wiki/Overpass_API e https://developers.google.com/maps/documentation/urls/get-started?hl=pt-br

## Checklist de homologação (após build)

1. Home carrega sem dados fictícios; categorias aparecem; eventos vazios até aprovação.
2. Cadastro pelo site, login, renovar sessão, logout, editar perfil e pesquisar arroba.
3. Cadastrar empresa legítima; verificar bloqueio do criador enquanto CNPJ pendente. Promover uma conta autorizada; verificar que conta comum não acessa /admin.
4. Validar CNPJ no painel, criar evento futuro com fim posterior, coordenadas reais, capa, galeria e planta; verificar upload e links, pendência e aprovação manual. Confirmar que evento pendente não aparece para visitante.
5. Conferir detalhes, favoritos e histórico, denúncias, logs, edição e nova aprovação. Testar hotéis e fallback Maps.
6. Atualizar Flutter separadamente e testar site e app usando as mesmas contas, eventos e imagens.

Limitações: nenhum teste de escrita no Azure foi realizado durante a preparação. O banco novo está vazio de usuários/eventos conforme últimas consultas. Imagens antigas não foram recuperadas. Armazenamento atual permanece no HOME do App Service da API; não é Blob Storage e tem limite de cota. Não foram implementadas chamadas de avaliações, insígnias, seguidores, OAuth ou redefinição por e-mail sem suporte real no backend. O mapa incorporado existente usa URL de embed legada e pode depender de disponibilidade do Google; o link oficial de Maps é a alternativa.
