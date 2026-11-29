# Banner da home — V4.1
- `GET /api/eventos/destaques`: lista ate cinco eventos publicos, publicados e vigentes. Fixados manualmente (mais recentes primeiro), depois visualizacoes decrescentes, depois ID decrescente como desempate.
- `PATCH /api/admin/eventos/{id}/destaque` com JSON `{"destacar":true}` ou `false`: requer administrador ativo, retorna evento atualizado e registra alteracao na auditoria. Retirar destaque devolve o evento ao ranking automatico, nao o oculta.
- `GET /api/eventos/{id}` incrementa contador quando evento e publico, publicado e vigente. Contagem de requisicoes, nao pessoas unicas; atualizacoes da pagina ou chamadas do app tambem contam. Listagens e carrossel nao incrementam.
- Campos adicionais `visualizacoes` (numero) e `destaqueManual` (booleano). O destaque fica registrado mesmo quando um evento perde elegibilidade, mas nao aparece na home ate voltar a ser elegivel.
- Os dados de destaque ficam em tabela separada para nao disparar a revisao de conteudo da V4.
- Contadores iniciam em zero; sem importacao de acessos historicos. Nenhum recurso Azure adicional.
- Para Flutter futuramente, consumir o mesmo GET /api/eventos/destaques.
