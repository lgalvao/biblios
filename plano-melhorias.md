# Biblios — Plano de melhorias

## 1. UX da Collection e manutenção do acervo

Diagnóstico de 19/12/2026 em 1366×768, 820×680 e 375×812, com revisão do código. Propostas em ordem de execução. Dar o mesmo peso a explorar o cânone e a cadastrar, pesquisar e corrigir obras. Manter leitura como informação secundária.

O P1 e o P2 foram concluídos. A atualização seletiva por CSV em Settings usa IDs, prévia por campo e backup automático. A restauração local do SQLite foi verificada. A validação compartilhada e os testes de recuperação de migrações foram ampliados. A recuperação de rascunhos e a comparação de edições em conflito foram implementadas.

### Verificação de cada bloco

Incluir e executar testes Playwright dos fluxos pela interface, conforme AGENTS.md. Cobrir as garantias de transação e recuperação com testes do servidor. Verificar temas claro e escuro, teclado e toque nas três larguras do diagnóstico. Conferir a navegação entre Collection, Overview e Atlas. Remover do plano os itens concluídos.

A suíte unitária passou de 89,17% para 95,17% de cobertura de linhas. O Playwright verifica a navegação por teclado, o retorno de foco ao fechar o cadastro, o foco ao alternar o modo e ao revisar duplicatas, o contraste do campo de cadastro em lote e os alvos de toque no editor.

O PDF de estatísticas agora detalha o recorte, resume o total na primeira página e mostra o percentual de cada grupo. As tabelas repetem o cabeçalho quando continuam em outra página. O Playwright confere a exportação com nomes em grafia latina com acentos e outros diacríticos.

## 2. Preparação para migrar a interface para Vue 3

A sessão de persistência do acervo foi extraída para JavaScript sem dependência da interface. Os testes de IDs, revisões, conflitos e concorrência exercitam essa sessão diretamente. O Vue monta a sessão e apresenta seu estado. Os filtros da Collection e a preparação do cadastro em lote também são testados diretamente em JavaScript. A preparação devolve as obras válidas, as linhas inválidas e as opções da revisão de duplicatas. O cadastro individual normaliza os campos e verifica possíveis duplicatas em JavaScript, e o Atlas calcula a seleção e a ordem das obras fora do componente.

A suíte usa papéis e nomes acessíveis para os controles revisados e identificadores estáveis para os contêineres de rolagem.

- [ ] **Componentes.** Revisar outras extrações durante a migração, quando houver lógica de negócio que possa ser compartilhada com a nova interface.

- [ ] Migrar a interface para Vue 3 após as extrações prioritárias. Preservar os contratos da API e do SQLite e usar a suíte Playwright para conferir os mesmos fluxos na nova interface.

## 3. Para depois da estabilização

- [ ] Revisar as classificações históricas das nações do Reino Unido no relatório privado `~/.biblios/reports/uk-history-*.csv`. O CSV perdeu granularidade antes da migração para SQLite (comparar `e67b60b` e `82b2727`). Das 144 obras gravadas como UK em 19/12/2026, 81 têm correspondência histórica por título, autor e ano (67 England, 8 Scotland, 3 Wales, 3 Northern Ireland). Validar essas correspondências antes de restaurar e investigar as 63 restantes sem inferir nacionalidade pelo autor. Preservar as nações na Collection e no Overview, com agrupamento territorial e detalhamento no Atlas. Fazer backup e simular antes de gravar.
- [ ] Avaliar a Timeline como forma de explorar o cânone por período histórico.
- [ ] Retomar a curadoria de anos, páginas e descrições com registro das fontes e simulação antes de importar. Consultar o Calibre somente em leitura e excluir suas estimativas de páginas da validação.
- [ ] Retomar as datas pendentes do Goodreads usando a primeira conclusão registrada em edição individual. Não inferir datas a partir de coletâneas ou da inclusão na estante.
