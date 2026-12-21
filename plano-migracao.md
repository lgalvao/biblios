# Migração do Biblios para Vue 3

## Objetivo e estratégia

Migrar a interface do Biblios para Vue 3 mantendo o uso local, o visual, os dados e os fluxos existentes. A migração termina quando a versão Vue passa pelos mesmos cenários de uso e o projeto pode ser instalado, testado e executado sem React.

A proposta é desenvolver em uma branch dedicada, com uma entrada Vue temporária ao lado da entrada React. Cada página monta uma única aplicação. A versão React continua disponível para comparação até a troca final. Isso evita adaptar componentes de um framework para montar dentro do outro.

O trabalho fica restrito ao cliente e às ferramentas de desenvolvimento. Manter os endpoints, o esquema SQLite, a geração de backups, os contratos de revisão e os formatos de importação e exportação. Deixar mudanças de produto e curadoria para o plano de melhorias.

## Decisões de arquitetura

| Área | Escolha e motivo |
| --- | --- |
| Componentes | Vue 3 com Single File Components, Composition API e `<script setup>` em JavaScript. Manter o idioma dos controles e os estilos atuais. |
| Estado do acervo | Uma store Pinia para compartilhar a sessão, o estado de sincronização e os dados derivados entre as telas. |
| Navegação | Manter as abas e a pilha de exploração em um composable criado pelo componente raiz. Adotar Vue Router se surgir a necessidade de URLs próprias, favoritos por tela ou integração com o histórico do navegador. |
| Estado local | Usar `ref` e `computed` para campos, filtros, ordenação e painéis. Reservar `watch` para efeitos como gravar rascunhos e aplicar o tema. |
| Interface | Reaproveitar Bootstrap, CSS, SVG e ícones equivalentes de `lucide-vue-next`. Preservar os diálogos nativos. |
| Carregamento | Usar `defineAsyncComponent` nas telas e editores carregados sob demanda. Manter a geometria do Atlas fora do carregamento inicial da Collection. |
| Ferramentas | Manter Vite, Vitest, jsdom, Testing Library e Playwright. Adicionar `@vitejs/plugin-vue`, `eslint-plugin-vue`, `@testing-library/vue` e `@vue/test-utils`. |

### Contrato entre a interface e os dados

- Criar uma única instância de `createLibrarySession` por aplicação dentro da store. Receber os estados publicados em um `shallowRef` e expor `books`, `pristine` e `syncStatus` por propriedades computadas. Usar `storeToRefs` quando for necessário desestruturar o estado.
- Delegar `load`, `save` e `saveMappings` à sessão. Iniciar a carga no componente raiz e cancelar a requisição ao desmontar. Manter a revisão e a proteção contra gravações simultâneas em `src/librarySession.js`.
- Tratar os registros publicados como somente leitura. Editar uma cópia local, inclusive das tags. Publicar alterações no acervo após a confirmação do servidor. Manter IDs numéricos, páginas opcionais e datas nos formatos atuais.
- Preservar as chaves existentes de tema em `localStorage` e de rascunho em `sessionStorage`. Restaurar o rascunho depois da carga do acervo, respeitando os conflitos detectados por `recoverFields`.
- Manter referências a elementos do DOM e posições de rolagem junto à interface. Restaurar foco e rolagem após `nextTick` e a montagem do conteúdo assíncrono.

## Progresso na branch `migracao/vue3`

A entrada `/vue.html` já monta Vue 3 e Pinia, usa a sessão de acervo compartilhada e apresenta métricas, busca inicial e recuperação de falha na carga. A entrada `/` continua disponível para comparação. Vite gera as duas páginas, e ESLint, Vitest e Playwright já reconhecem a entrada Vue. O ambiente verificado usa Node 26.7.0 e npm 12.2.3.

A Collection em Vue já exibe uma tabela com busca, filtros básicos e avançados, ordenação e carregamento progressivo. Os detalhes da obra incluem descrição expansível. A marcação de leitura grava pela sessão compartilhada, com confirmação antes de remover a data de conclusão. A exclusão em duas etapas e o desfazer também usam essa sessão e preservam o ID. A exploração por autor, país, idioma e século já preserva o histórico da Collection, com retorno aos filtros, à ordenação, à descrição expandida, ao foco e à rolagem. A entrada Vue reaproveita o cabeçalho, as métricas e as cores do Biblios. A Collection tem menus e filtros adaptados às três larguras de teste, com tabela compacta no celular. Collection, Overview e Atlas já estão disponíveis na navegação Vue. O Overview agora inclui categorias, totais por escopo, gráficos por continente e cronologia, índice pesquisável com ordenação e paginação, CSV de indicadores e histórico de leitura. Seleções do Overview aplicam a categoria e o agrupamento à Collection. O Atlas oferece mapa, filtros geográficos e seleção de obras; zoom, arraste e países relacionados ainda faltam. O retorno à tela de origem e o editor de mapeamentos também seguem pendentes. Os cenários específicos de Vue preparam obras pela API no SQLite temporário e interagem diretamente com a entrada Vue.

O cadastro individual e a edição já usam um diálogo Vue. O formulário reaproveita a normalização, a validação e a revisão de possíveis duplicatas. A edição conserva o ID. Em conflito, o diálogo conserva os valores enquanto estiver aberto. O cadastro em lote já aceita categoria geral, aponta linhas inválidas e permite salvar só os itens sem duplicatas ou incluir todos após revisão. Os rascunhos individuais e em lote são recuperados na mesma aba. Após conflito, o editor incorpora alterações externas aos campos que o usuário deixou intactos e exige revisão dos campos alterados nas duas versões. O editor consulta metadados, preserva campos preenchidos, indica valores sugeridos e permite desfazer sugestões. A Collection exporta CSV, listas Markdown e estatísticas em Markdown e PDF. Em Settings, a exportação completa conserva IDs, e a atualização seletiva por CSV mostra os valores atuais e propostos antes de salvar.

## Ordem de execução

Cada etapa deve deixar a branch executável. Fazer commits pequenos por mudança verificada. Os itens abaixo são pendências da migração.

### 1. Registrar a referência em React

- [ ] Criar a branch e registrar o commit de origem e as versões de Node e npm. Conferir a compatibilidade das dependências Vue com as versões instaladas de Vite e Vitest.
- [ ] Executar lint, build, cobertura e Playwright. Registrar falhas intermitentes e os resultados por suíte. A última medição disponível foi de 304 testes Vitest e 95,38% de linhas. Há 16 cenários Playwright, com uma correção no cenário de exportação validada em execução parcial. Repetir a suíte completa antes de usar esses resultados como referência.
- [ ] Registrar o comportamento das abas, dos filtros e do retorno à tela de origem. Incluir cenários Playwright para lacunas encontradas. Usar dados fictícios e o SQLite temporário da suíte.

### 2. Preparar a entrada Vue e a sessão

- [x] Configurar Vite para as duas entradas durante a transição. Manter React em `/` e montar Vue em `/vue.html` com `src/vue/main.js` e `App.vue`. Configurar o build para incluir as duas páginas e preservar a instalação da API local em desenvolvimento e preview.
- [x] Adaptar ESLint e Vitest para arquivos Vue. Verificar que a cobertura inclui os novos arquivos `.vue`. Manter os testes de módulos JavaScript e do servidor em suas suítes atuais.
- [ ] Centralizar a abertura da aplicação nos testes Playwright em um helper que selecione a entrada. Cobrir também as abas adicionais abertas nos cenários de conflito. Executar cada versão com banco temporário novo, evitando interferência entre execuções.
- [ ] Implementar a store, cabeçalho, resumo, tema, abas, categoria global e estados de carga, acervo vazio, erro e conflito. Testar a store com uma instância Pinia nova por teste.

**Critério de saída** — Vue carrega o catálogo, mostra as mesmas métricas e permite recuperar uma falha de carregamento. React segue passando na suíte de referência.

### 3. Migrar a Collection e as ações básicas

- [ ] Portar `CountryFlag`, `SortHeader`, `WorkDetails` e `BookTable`. Compor busca, filtros e ordenação com `collectionSearch.js`, `collectionFilters.js` e as funções existentes de ordenação.
- [ ] Preservar busca por frase, filtros combinados, carregamento progressivo, expansão, histórico de exploração e retorno com foco e rolagem. Manter os identificadores `collection-scroll` e `collection-table-scroll`.
- [ ] Portar a marcação de leitura, a confirmação para limpar a data de conclusão, a exclusão em dois passos e a ação de desfazer com o mesmo ID.

**Critério de saída** — Para o mesmo catálogo e filtros, as duas interfaces apresentam os mesmos IDs na mesma ordem. A leitura e a restauração persistem após recarregar.

### 4. Migrar cadastro, edição e recuperação

- [ ] Portar `BookModal` com os módulos `workForm.js`, `batchReview.js`, `workDraft.js` e `workMetadata.js`. Preservar as sugestões por autor, a consulta de metadados, o cancelamento de consultas e a opção de desfazer sugestões.
- [ ] Cobrir cadastro individual, edição com o mesmo ID, campos opcionais, tags, datas e validação de páginas. Conferir linhas inválidas, categoria geral e as duas opções de revisão de duplicatas no lote.
- [ ] Verificar o diálogo por teclado e toque, foco inicial, alternância de modos, descarte, recuperação após falha e comparação de edições entre abas. Testar um rascunho criado no React e recuperado no Vue na mesma aba e origem.

**Critério de saída** — As gravações enviam os mesmos campos e ações. Um conflito conserva os dados digitados e impede uma nova gravação com revisão obsoleta.

### 5. Migrar relatórios e ferramentas do catálogo

- [ ] Portar `ReportActions`, `CatalogTools` e `CsvReview`. Reutilizar os geradores existentes de CSV, Markdown e PDF.
- [ ] Validar a lista filtrada de sete colunas, o Markdown reimportável em lote e o catálogo completo com IDs. Verificar a prévia de atualizações seletivas, campos em branco, `[CLEAR]`, cancelamento, backup e conflito entre abas.
- [ ] Conferir o conteúdo dos arquivos baixados, incluindo escopo, contagens e grafia dos nomes no PDF. Comparar dados e texto, pois datas e metadados do arquivo podem variar.

**Critério de saída** — Exportar, revisar e aplicar alterações conserva as obras fora da seleção e os campos omitidos.

### 6. Migrar Overview e Atlas

- [x] Portar `Dashboard`, `OverviewIndex` e `ReadingHistory` com `overview.js` e `reading.js`. Preservar pesquisa de indicadores, paginação, agrupamentos e escopos de exportação.
- [ ] Portar `MapView` e `WorldMap` com `atlasSelection.js`, `worldMapData.js` e `atlasGeometry.js`. Conferir zoom, arraste, países relacionados, seleção geográfica e ordem do CSV.
- [ ] Manter a Collection montada ao trocar de aba. Preservar a tela de origem enquanto o usuário explora uma seleção. Validar o retorno com categoria, consulta, ordenação, foco e rolagem, inclusive em `overview-scroll`.
- [ ] Portar `MappingsEditor` por último. Verificar alterações em regiões e aliases, atualização das obras afetadas e recuperação dos mapeamentos anteriores em caso de conflito.

**Critério de saída** — As duas entradas passam pelos mesmos cenários completos do Playwright. Os resultados da Collection correspondem à seleção de origem no Overview e no Atlas.

### 7. Tornar Vue a entrada principal

- [ ] Registrar o último commit verificado com as duas entradas. Mover a montagem Vue para `/`, remover a página temporária e simplificar a configuração de testes.
- [ ] Remover os componentes, hooks, adaptadores de teste, pacotes e configurações exclusivos de React. Revisar também a divisão de pacotes no Vite, regras do ESLint, lockfile e documentação de execução.
- [ ] Fazer uma instalação limpa com `npm ci`. Executar todos os comandos de validação, conferir o build em preview com SQLite temporário e verificar que o pacote final está livre de dependências React.
- [ ] Atualizar o plano de melhorias e registrar os resultados da migração. Integrar a branch após a validação final.

## Política de testes e conclusão

| Verificação | Critério |
| --- | --- |
| `npm run lint` e `npm run build` | Ambos passam em cada etapa, incluindo o build final só com Vue. |
| `npm run test:coverage` | Cobertura global de linhas acima de 95%, conforme a métrica adotada no projeto. Acompanhar também funções, instruções e ramificações. Manter os módulos migrados na medição. |
| Testes de componentes | Portar os cenários de comportamento de cada componente antes de retirar os equivalentes React. Usar interações reais da Testing Library e aguardar atualizações reativas. |
| `npm run test:e2e` | Executar os fluxos disponíveis a cada etapa e a suíte inteira na troca final. Incluir no projeto um teste Playwright para cada funcionalidade conferida, conforme `AGENTS.md`. |
| Interface | Conferir os temas claro e escuro em 1366×768, 820×680 e 375×812, com teclado, foco, contraste e toque. Usar papéis, nomes acessíveis e identificadores estáveis para rolagem. |
| Dados | Preservar o SQLite pessoal durante os testes. Conferir IDs, revisões, rascunhos e persistência após recarregar usando o banco temporário. |

## Reversão

Durante a coexistência, usar a entrada React para reproduzir regressões. Se a troca final falhar, reverter o commit de troca e os de remoção do React, reinstalar as dependências do lockfile correspondente e repetir a suíte de referência. O plano mantém o contrato de dados para permitir a reversão da interface sem restaurar uma cópia antiga do acervo.
