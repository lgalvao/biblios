# Biblios — Plano de melhorias

## Auditoria de manutenção em 22/12/2026

A migração para Vue 3 foi concluída. O [histórico](plano-migracao.md) registra as comparações com React. Os testes atuais exercitam Vue.

### Melhorias concluídas

- [x] O PDF da Collection usa os mesmos filtros de origem exibidos na tela. Playwright confere a seleção de país e busca do Atlas e o autor da Overview.
- [x] Os diálogos de edição e CSV distinguem conflito de revisão de falha de gravação e orientam a recarga.
- [x] Removida a substituição integral do catálogo. A API rejeita `replace`. O teste de transação verifica a reversão de uma edição parcial quando uma obra do lote não existe.
- [x] `useWorkMetadata.js` concentra sugestões, cancelamento e desfazer. Playwright verifica a interrupção da consulta ao digitar.
- [x] `copyMarkdown.js` compartilha a cópia e a restauração de foco entre Collection e Overview.
- [x] `e2e/server.mjs` inicializa e limpa o SQLite temporário em desenvolvimento e preview, com uma pasta por execução.

Lint e build passaram. Os 257 testes unitários atingiram 95,34% de cobertura de linhas. Passaram dez cenários Playwright focados e o cenário de preview.

### Correções desta revisão

O PDF passou a distinguir busca padrão e ampliada. Antes, o texto restringia a busca padrão a título e autor, embora o índice também incluísse país, idioma, categoria e tags. O cenário de exportação combina título e idioma. A limpeza removeu os recursos gráficos do modelo inicial, listas avulsas de países, um arquivo vazio e três scripts de consulta manual. As fontes do Atlas e do conciliador Calibre permanecem no projeto.

## Curadoria e evolução

- [ ] Revisar as classificações históricas das nações do Reino Unido no relatório privado `~/.biblios/reports/uk-history-*.csv`. O CSV perdeu granularidade antes da migração para SQLite (comparar `e67b60b` e `82b2727`). Das 144 obras gravadas como UK em 19/12/2026, 81 têm correspondência histórica por título, autor e ano (67 England, 8 Scotland, 3 Wales, 3 Northern Ireland). Validar essas correspondências antes de restaurar e investigar as 63 restantes sem inferir nacionalidade pelo autor. Preservar as nações na Collection e no Overview, com agrupamento territorial e detalhamento no Atlas. Fazer backup e simular antes de gravar.
- [ ] Avaliar a Timeline como forma de explorar o cânone por período histórico.
- [ ] Retomar a curadoria de anos, páginas e descrições com registro das fontes e simulação antes de importar. Consultar o Calibre somente em leitura e excluir suas estimativas de páginas da validação.
- [ ] Retomar as datas pendentes do Goodreads usando a primeira conclusão registrada em edição individual. Não inferir datas a partir de coletâneas ou da inclusão na estante.
