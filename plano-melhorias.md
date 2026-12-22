# Biblios — Plano de melhorias

## Auditoria de manutenção em 22/12/2026

A migração para Vue 3 foi concluída. O [histórico](plano-migracao.md) registra as comparações com React. Os testes atuais exercitam Vue. A revisão abaixo foi estática, com verificação focada da exportação em PDF.

### Coerência dos dados e dos relatórios

- [ ] **Prioridade alta — recortes de origem.** Em `src/vue/CollectionView.vue`, `results` incorpora `importedScope`, mas `exportDetails` omite a busca do Atlas e o grupo da Overview. O PDF pode exibir o total correto sem explicar o recorte. Derivar chips e descrição do relatório da mesma seleção. Testar o PDF após abrir uma busca do Atlas e um grupo da Overview na Collection.
- [ ] **Prioridade alta — conflitos.** A sessão distingue HTTP 409 de falhas de gravação. `WorkEditor.vue` e `CsvReview.vue` exibem mensagens genéricas. Explicar quando outra aba gravou antes e preservar a revisão do rascunho ou CSV. Conferir separadamente conflito entre abas e falha temporária.
- [ ] **Persistência.** `server/backups.js` rejeita a substituição integral pela API, enquanto `server/library.js` ainda implementa `replace` com testes próprios. Identificar consumidores de manutenção antes de retirar ou isolar esse caminho. Manter o teste de rejeição pela API.

### Clareza e coesão

- [ ] **Editor.** `WorkEditor.vue` coordena formulário, metadados, rascunhos e lote. Extrair primeiro a consulta e o cancelamento de metadados. Verificar que uma resposta atrasada não apaga uma edição manual e que desfazer preserva os valores digitados.
- [ ] **Exportações.** `CollectionExports.vue` e `OverviewExports.vue` duplicam a cópia de Markdown e o tratamento da área de transferência. Compartilhar a operação e manter em cada tela a escolha do recorte. Cobrir sucesso, indisponibilidade e rejeição da cópia.
- [ ] **Testes.** Os servidores Playwright em `e2e/server.mjs` e `e2e/preview-server.mjs` repetem a criação e a limpeza do SQLite temporário. Compartilhar esse ciclo e manter portas e diretórios independentes para execuções simultâneas.

### Correções desta revisão

O PDF passou a distinguir busca padrão e ampliada. Antes, o texto restringia a busca padrão a título e autor, embora o índice também incluísse país, idioma, categoria e tags. O cenário de exportação combina título e idioma. A limpeza removeu os recursos gráficos do modelo inicial, listas avulsas de países, um arquivo vazio e três scripts de consulta manual. As fontes do Atlas e do conciliador Calibre permanecem no projeto.

## Curadoria e evolução

- [ ] Revisar as classificações históricas das nações do Reino Unido no relatório privado `~/.biblios/reports/uk-history-*.csv`. O CSV perdeu granularidade antes da migração para SQLite (comparar `e67b60b` e `82b2727`). Das 144 obras gravadas como UK em 19/12/2026, 81 têm correspondência histórica por título, autor e ano (67 England, 8 Scotland, 3 Wales, 3 Northern Ireland). Validar essas correspondências antes de restaurar e investigar as 63 restantes sem inferir nacionalidade pelo autor. Preservar as nações na Collection e no Overview, com agrupamento territorial e detalhamento no Atlas. Fazer backup e simular antes de gravar.
- [ ] Avaliar a Timeline como forma de explorar o cânone por período histórico.
- [ ] Retomar a curadoria de anos, páginas e descrições com registro das fontes e simulação antes de importar. Consultar o Calibre somente em leitura e excluir suas estimativas de páginas da validação.
- [ ] Retomar as datas pendentes do Goodreads usando a primeira conclusão registrada em edição individual. Não inferir datas a partir de coletâneas ou da inclusão na estante.
