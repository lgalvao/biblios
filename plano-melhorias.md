# Biblios — Plano de melhorias

## 1. Qualidade técnica e experiência de edição

- [ ] **Identificadores permanentes.** Transferir a geração de IDs para a persistência. Evitar reutilização após exclusão e definir como preservar a identidade das obras na reimportação de CSV, inclusive com homônimos e linhas reordenadas.
- [ ] **Validação e persistência.** Compartilhar as regras de validação entre formulário, importação e servidor. Ampliar testes locais de migração do SQLite, falhas de gravação e recuperação.
- [ ] **Rascunhos.** Permitir recuperar alterações após recarregar a página e comparar campos em conflito antes de salvar. Testar com duas abas e falha de rede.
- [ ] **Componentes.** Separar lógica de filtros, edição e agregação da apresentação em BookTable, BookModal, Dashboard, MapView e MappingsEditor. Fazer uma extração por vez, com testes de regressão.
- [ ] **Acessibilidade.** Rever foco, contraste, navegação por teclado e alvos de toque no cadastro individual e em lote.
- [ ] **Importação e relatórios.** Conferir Unicode, aspas e campos multilinha em CSV, caracteres especiais em PDF e avisos de perda de dados antes de substituir a coleção.
- [ ] **Proteção do acervo.** Criar uma cópia criptografada em dispositivo independente e testar a restauração do SQLite e dos relatórios privados.

## 2. Para depois da estabilização

- [ ] Revisar as classificações históricas das nações do Reino Unido no relatório privado `~/.biblios/reports/uk-history-*.csv`. O CSV perdeu granularidade antes da migração para SQLite (comparar `e67b60b` e `82b2727`). Das 144 obras gravadas como UK em 19/12/2026, 81 têm correspondência histórica por título, autor e ano (67 England, 8 Scotland, 3 Wales, 3 Northern Ireland). Validar essas correspondências antes de restaurar e investigar as 63 restantes sem inferir nacionalidade pelo autor. Preservar as nações na Collection e no Overview, com agrupamento territorial e detalhamento no Atlas. Fazer backup e simular antes de gravar.
- [ ] Avaliar a Timeline como forma de explorar o cânone por período histórico.
- [ ] Retomar a curadoria de anos, páginas e descrições com registro das fontes e simulação antes de importar. Consultar o Calibre somente em leitura e excluir suas estimativas de páginas da validação.
- [ ] Retomar as datas pendentes do Goodreads usando a primeira conclusão registrada em edição individual. Não inferir datas a partir de coletâneas ou da inclusão na estante.
