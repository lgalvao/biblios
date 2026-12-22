# Migração do Biblios para Vue 3

## Objetivo e estratégia

Concluir a interface Vue 3 mantendo o uso local, os dados e os fluxos do Biblios. Após a validação visual do usuário, a aplicação Vue passou a ser a única entrada em `/` e o código React foi removido.

Durante a migração, React serviu como referência para comparar telas e comportamentos. A troca final foi feita depois da validação visual expressa do usuário.

O trabalho fica restrito ao cliente e às ferramentas de desenvolvimento. Manter os endpoints, o esquema SQLite, a geração de backups, os contratos de revisão e os formatos de importação e exportação. Deixar mudanças de produto e curadoria para o plano de melhorias.

## Decisões de arquitetura

| Área | Escolha e motivo |
| --- | --- |
| Componentes | Vue 3 com Single File Components, Composition API e `<script setup>` em JavaScript. Manter o idioma dos controles e os estilos atuais. |
| Estado do acervo | Uma store Pinia para compartilhar a sessão, o estado de sincronização e os dados derivados entre as telas. |
| Navegação | Manter as abas e a pilha de exploração em um composable criado pelo componente raiz. Adotar Vue Router se surgir a necessidade de URLs próprias, favoritos por tela ou integração com o histórico do navegador. |
| Estado local | Usar `ref` e `computed` para campos, filtros, ordenação e painéis. Reservar `watch` para efeitos como gravar rascunhos e aplicar o tema. |
| Interface | Reaproveitar Bootstrap, CSS, SVG e ícones equivalentes de `@lucide/vue`. Preservar os diálogos nativos. |
| Carregamento | Usar `defineAsyncComponent` nas telas e editores carregados sob demanda. Manter a geometria do Atlas fora do carregamento inicial da Collection. |
| Ferramentas | Manter Vite, Vitest, jsdom, Testing Library e Playwright. Adicionar `@vitejs/plugin-vue`, `eslint-plugin-vue`, `@testing-library/vue` e `@vue/test-utils`. |

### Contrato entre a interface e os dados

- Criar uma única instância de `createLibrarySession` por aplicação dentro da store. Receber os estados publicados em um `shallowRef` e expor `books`, `pristine` e `syncStatus` por propriedades computadas. Usar `storeToRefs` quando for necessário desestruturar o estado.
- Delegar `load`, `save` e `saveMappings` à sessão. Iniciar a carga no componente raiz e cancelar a requisição ao desmontar. Manter a revisão e a proteção contra gravações simultâneas em `src/librarySession.js`.
- Tratar os registros publicados como somente leitura. Editar uma cópia local, inclusive das tags. Publicar alterações no acervo após a confirmação do servidor. Manter IDs numéricos, páginas opcionais e datas nos formatos atuais.
- Preservar as chaves existentes de tema em `localStorage` e de rascunho em `sessionStorage`. Restaurar o rascunho depois da carga do acervo, respeitando os conflitos detectados por `recoverFields`.
- Manter referências a elementos do DOM e posições de rolagem junto à interface. Restaurar foco e rolagem após `nextTick` e a montagem do conteúdo assíncrono.

## Histórico da migração

O Vue 3 com Pinia é a única aplicação em `/`. `index.html` carrega `src/vue/main.js`; o build produz apenas a entrada Vue.

### Inventário de recursos revisados

- Collection com busca, filtros, ordenação, descrição expansível, leitura, exclusão e desfazer, edição, exportação, exploração e retorno preservando consulta, filtros, foco e rolagem.
- Cadastro individual e em lote, validação, detecção de duplicatas, rascunhos, recuperação de conflitos e consulta de metadados com opção de desfazer sugestões.
- Overview com categorias, cronologia, pesquisa, paginação, histórico de leitura e exportações de indicadores e estatísticas.
- Atlas com mapa, zoom, seleção de país, filtros, retorno à Collection e editor de regiões e aliases.
- Exportações CSV, Markdown e PDF e atualização seletiva por CSV, com IDs e revisão dos campos alterados.
- Comparação Playwright React/Vue para Collection, Overview, Atlas, editor de mapeamentos, exportações, desfazer do último item e larguras de tablet e celular.

### Medição anterior à auditoria em 5c9db6d

| Comando | Resultado |
| --- | --- |
| `npm run lint` | Passou. |
| `npm run build` | Passou com as entradas React e Vue. |
| `npm run test:coverage` | 361 testes passaram; cobertura de linhas 95,09% (acima da meta de 95%). |
| `npm run test:e2e` | 35 cenários passaram, incluindo comparações React/Vue e captura de telas. |

Os screenshots ficam em `test-results/` e incluem as telas React e Vue da Collection em 375 px e 820 px, além dos fluxos de Overview, Atlas, mapeamentos e exclusão. Os arquivos são artefatos locais ignorados pelo Git.

### Validação visual final em 22/12/2026

O usuário validou a versão Vue. Os testes de tablet e celular confirmam cabeçalho estável, tabela legível, controles dentro da tela e carregamento automático por rolagem.

## Auditoria de paridade em 5c9db6d

Na época desta auditoria, a migração ainda estava aberta. A medição anterior reúne React, Vue e código compartilhado. A cobertura de linhas em src/vue foi 94,33%, com 88,99% em CollectionView.vue. Dos 35 cenários anteriores, 16 eram da referência React, 15 dos arquivos Vue (um deles recupera rascunho do React) e quatro de vue-parity. A suíte completa não foi reexecutada nesta auditoria.

### P1 — Divergências reproduzidas com Playwright

Em 22/12/2026, corrigi os dois casos em `CollectionView.vue`. `e2e/vue-review.pw.js` compara os fluxos React e Vue com o SQLite temporário, usa seletores acessíveis e registra capturas em 1366×768. Os cenários não usam mais `test.fail`.

- [x] **Filtro da linha ampliava a seleção.** Autor, país, idioma e categoria agora só atualizam o filtro correspondente. A consulta e a categoria atual permanecem ativas; a exploração global continua disponível nos detalhes. O Playwright confirma que uma obra fora da consulta continua oculta. `CollectionView.spec.js` cobre o filtro da linha e separa esse caso da exploração em detalhes.
- [x] **A rolagem parava em 50 obras.** Em celular, o overflow horizontal da tabela Vue também criava um contêiner vertical que interceptava a rolagem antes de ela chegar ao cartão da Collection. A regra móvel agora deixa esse contêiner visível, como no React. `e2e/vue-review.pw.js` usa rolagem real para confirmar o carregamento automático em desktop e celular.

### Verificação das correções P1 em 22/12/2026

| Comando | Resultado |
| --- | --- |
| `npm run lint` | Passou. |
| `npm run build` | Passou com as entradas React e Vue. |
| `npm run test:coverage` | 363 testes passaram; cobertura global de linhas 95,11%. |
| `npm run test:e2e -- e2e/vue-entry.pw.js e2e/vue-review.pw.js e2e/work-form.pw.js` | 15 cenários passaram. |
| `npm run test:e2e` | 37 cenários passaram, sem falhas esperadas. |

Os testes unitários também confirmam a observação do fim da lista.

### P1 — Riscos identificados e correções

- [x] **Falha ao gravar.** A tela permanece montada quando uma gravação falha e oferece recarga explícita. Após recarregar, o CSV é recalculado contra os dados e a revisão atuais. O editor de mapeamentos conserva alterações locais, mostra o snapshot salvo mais recente e exige confirmação antes de tentar gravar novamente. Os testes Playwright simulam erro de escrita, conflito real entre abas, recarga e nova gravação; também verificam os dados persistidos no SQLite.
- [x] **Tags e rascunhos.** `WorkEditor.vue` agora mantém `tagInput` separado das tags confirmadas, normaliza novas tags e impede duplicatas. O teste unitário cobre confirmação por botão e teclado, remoção e duplicatas. O Playwright percorre React → Vue e Vue → React, recupera tags confirmadas e texto pendente e confirma no SQLite que só as tags confirmadas foram salvas.

### Verificação da recuperação de gravações em 22/12/2026

| Comando | Resultado |
| --- | --- |
| `npm run lint` | Passou. |
| `npm run build` | Passou com as entradas React e Vue. |
| `npm run test:coverage` | 368 testes passaram; cobertura global de linhas 95,29%. |
| `npm run test:e2e -- e2e/vue-save-recovery.pw.js` | 3 cenários passaram: falha de gravação, conflito de mapeamentos e conflito de CSV. |

### P2 — Diferenças no código e nas capturas anteriores

- [x] **Overview e navegação.** Vue agora mantém a Overview em seu próprio painel rolável e salva `scrollTop` ao abrir uma seleção. A navegação preserva foco, busca, categoria, ordem do índice e posição; a seleção também devolve o foco ao botão de retorno e zera a rolagem da tabela Collection. Clicar em Collection recolhe os detalhes expandidos. `e2e/vue-overview-parity.pw.js` compara esses fluxos com React e salva capturas antes e depois do retorno.
- [x] **Editor.** Vue oferece sugestões de autores, idiomas e tags calculadas a partir do catálogo e de continentes e regiões do Atlas; mantém a lista de países. O Playwright compara as opções disponíveis em React e Vue e preenche o autor pelo teclado. Outro cenário compara sugestões de metadados e confirma que desfazer não apaga o título nem as páginas digitadas manualmente.
- [x] **Avisos.** Vue agora encerra os avisos após 4,5 segundos, reinicia o prazo quando chega outro e limpa o timer ao desmontar. O Playwright usa relógio controlado para comparar exclusões consecutivas, desfazer e expiração. Diferença de foco registrada: Vue foca Undo e depois a obra restaurada; React deixa o foco no documento. A versão final mantém o foco em Undo para facilitar o uso do teclado.
- [x] **Tabela.** Em 820 px, Vue agora mantém o ano em uma linha, reserva nos cabeçalhos o mesmo espaço dos ícones de ordenação do React e usa imagens de bandeira de 20×15 px com fallback por emoji. As classes das colunas estão aplicadas ao cabeçalho e às células. Em 375 px, a tabela preserva os metadados na linha móvel sem transbordar a página. `e2e/vue-table-parity.pw.js` compara React/Vue, títulos longos, alturas e larguras das células, ano, bandeira e campos móveis a 820 e 375 px nos dois temas. A maior diferença medida entre células no tablet é 10 px na coluna de título; a quebra do título e a altura da linha permanecem iguais.

### Verificação da tabela em 22/12/2026

| Comando | Resultado |
| --- | --- |
| `npm run lint` | Passou. |
| `npm run build` | Passou com as entradas React e Vue. |
| `npm run test:coverage` | 371 testes passaram; cobertura global de linhas 95,31%. A entrada Vue ficou em 95,06%. |
| `npm run test:e2e -- e2e/vue-table-parity.pw.js` | 1 cenário passou nos oito estados de viewport e tema; capturas salvas em `test-results/`. |
| `npm run test:e2e` | 44 cenários passaram, incluindo fluxos exclusivos e comparações React/Vue. |

### Verificação do editor em 22/12/2026

| Comando | Resultado |
| --- | --- |
| `npm run lint` | Passou. |
| `npm run build` | Passou com as entradas React e Vue. |
| `npm run test:coverage` | 369 testes passaram; cobertura global de linhas 95,29%. |
| `npm run test:e2e -- e2e/vue-editor-suggestions.pw.js e2e/vue-metadata.pw.js` | 2 cenários passaram em React e Vue. |

### Verificação dos avisos em 22/12/2026

| Comando | Resultado |
| --- | --- |
| `npm run lint` | Passou. |
| `npm run build` | Passou com as entradas React e Vue. |
| `npm run test:coverage` | 369 testes passaram; cobertura global de linhas 95,23%. |
| `npm run test:e2e -- e2e/vue-notifications.pw.js` | 1 cenário passou, cobrindo expiração, avisos consecutivos, desfazer e foco. |

### Verificação da Overview em 22/12/2026

| Comando | Resultado |
| --- | --- |
| `npm run lint` | Passou. |
| `npm run build` | Passou com as entradas React e Vue. |
| `npm run test:coverage` | 368 testes passaram; cobertura global de linhas 95,30%. |
| `npm run test:e2e` | 41 cenários passaram, incluindo a comparação Overview React/Vue e recuperação de gravações. |

### Critérios para encerrar a revisão

- [x] **Paridade funcional ampliada.** `vue-parity.pw.js` compara sequências ordenadas, IDs e autores dos resultados, inclusive títulos duplicados, consulta e total. A comparação exercita arraste do Atlas, seleção de país relacionado e retorno à Collection. `vue-atlas-export-parity.pw.js` compara CSV do Atlas (conteúdo, ordenação e nome), exportação Markdown reimportada pela interface com revisão de duplicatas e texto extraído do PDF entre React e Vue.
- [x] **Formulários, capturas e acessibilidade.** `vue-form-parity.pw.js` salva capturas pareadas de cadastro, edição, lote, revisão de duplicatas e prévia CSV com dados, tema claro e viewport iguais. Confere valores, texto de revisão e geometria dos campos. Exercita toque, teclado, foco e alvos de toque em celular (375 px), tablet (820 px) e desktop (1366 px), nos temas claro e escuro. As capturas de mapeamentos após a inclusão e busca de alias também usam o mesmo catálogo e estado.
- [x] **Cabeçalho compacto e estável.** Os espaçamentos compactos agora são globais; o cabeçalho e a navegação mantêm a mesma altura ao passar de Collection para Atlas. `vue-header-parity.pw.js` compara as duas entradas em 1366 px e 820 px.
- [x] Repetir lint, build, cobertura e Playwright sem falhas esperadas. A cobertura de linhas ficou em 95,41% global e 95,13% em `src/vue`; os 51 cenários E2E passaram na versão Vue.
- [x] Concluir a validação visual do usuário, incluindo os fluxos de Collection, Overview, Atlas e formulários.
- [x] Após essa validação, tornar Vue a entrada principal, remover React em commit separado, reinstalar com `npm ci` e validar o preview de produção com SQLite temporário.

### Verificação da paridade ampliada em 22/12/2026

| Comando | Resultado |
| --- | --- |
| `npm run test:e2e -- e2e/vue-review.pw.js` | 3 cenários passaram; inclui rolagem real no desktop e no celular. |
| `npm run test:e2e -- e2e/vue-header-parity.pw.js` | 1 cenário passou nas duas entradas e em 1366 px e 820 px. |
| `npm run test:e2e -- e2e/vue-entry.pw.js e2e/vue-parity.pw.js e2e/vue-atlas-export-parity.pw.js e2e/vue-form-parity.pw.js` | 19 cenários passaram. |
| `npm run test:e2e -- e2e/vue-form-parity.pw.js` | 2 cenários passaram após a inclusão da comparação do marcador obrigatório. |
| `npm run lint` | Passou. |
| `npm run build` | Passou com as entradas React e Vue. |
| `npm run test:coverage` | 371 testes passaram; cobertura de linhas 95,33% global e 95,13% em `src/vue`. |
| `npm run test:e2e` | 49 cenários passaram, sem falhas esperadas. |

As capturas de cadastro e mapeamentos foram inspecionadas lado a lado. O formulário Vue também mostra o ícone de busca de metadados e o marcador de campo obrigatório usados na referência React. O usuário validou a experiência Vue antes da remoção do React.

### Consistência dos seletores em 22/12/2026

- Category não exibe rótulo ao lado do select nas versões React e Vue; ambas mantêm o nome acessível `Category`.
- O seletor de país do Atlas começa em `All countries`, e o resumo mostra apenas a contagem e `country`/`countries`.
- `e2e/selector-copy.pw.js` verifica os dois aplicativos em 1366 px e 375 px, muda a categoria, seleciona e limpa um país e confere os textos do Atlas.

| Comando | Resultado |
| --- | --- |
| `npm run test:e2e -- e2e/selector-copy.pw.js` | 1 cenário passou nas duas versões. |
| `npm run test:coverage` | 371 testes passaram; cobertura de linhas 95,33% global e 95,13% em `src/vue`. |
| `npm run lint` | Passou. |
| `npm run build` | Passou com as entradas React e Vue. |

A suíte E2E completa não foi repetida para esta alteração de texto e apresentação: o cenário focado percorre os controles afetados nas duas versões.

### Correção do botão “Show more” em 22/12/2026

- O botão persistia sempre que havia mais resultados além dos 50 inicialmente carregados. Removi-o para manter o carregamento automático por rolagem, igual ao React.
- `e2e/vue-review.pw.js` agora usa 152 obras de teste e confirma carregamentos sucessivos, ausência do botão em React/Vue no desktop e rolagem automática no Vue a 375 px.

| Comando | Resultado |
| --- | --- |
| `npm run test:e2e -- e2e/vue-review.pw.js` | 3 cenários passaram, cobrindo várias páginas em desktop e celular e filtros de linha. |
| `npm run test:coverage` | 371 testes passaram; cobertura de linhas 95,33% global e 95,13% em `src/vue`. |
| `npm run lint` | Passou. |
| `npm run build` | Passou com as entradas React e Vue. |

## Política de testes, commits e reversão

- Criar e manter um teste Playwright em `e2e/` sempre que conferir uma funcionalidade. Usar o SQLite temporário da suíte para gravações.
- Manter a cobertura global de linhas acima de 95% e fazer commits pequenos por alteração coerente e verificada.
- As comparações React/Vue feitas durante a revisão permanecem registradas nos testes históricos. A aplicação final usa somente Vue em `/`.
- Se uma futura troca de entrada falhar, reverter o commit da troca e o commit separado de remoção do React. Preservar o contrato de dados e repetir os testes com o banco temporário.

## Fechamento da migração em 22/12/2026

| Verificação | Resultado |
| --- | --- |
| `npm ci` | Instalou as dependências limpas após a remoção dos pacotes React. |
| `npm run lint` | Passou. |
| `npm run test:coverage` | 260 testes passaram; cobertura de linhas 95,41% global e 95,13% em `src/vue`. |
| `npm run test:e2e` | 51 cenários passaram com SQLite temporário. |
| `npm run test:e2e:preview` | 1 cenário passou no build de produção e servidor de preview com SQLite temporário. |

O teste de preview reconstrói a aplicação, cria um banco descartável e exercita `/` via interface e API. `e2e/server.mjs --preview` e `playwright.preview.config.mjs` mantêm essa checagem disponível para futuras alterações.

## Atualização de dependências em 22/12/2026

- Atualizei `@lucide/vue` para 1.95.0 e `globals` para 17.15.1.
- Fixei versões seguras de `editorconfig` 4.x e `glob` 15.x para a árvore do `js-beautify` usada por `@vue/test-utils`; as versões corrigidas usam `minimatch` 11.x.
- `npm ci` instalou o lockfile atualizado; `npm audit` encontrou 0 vulnerabilidades e `npm outdated` não listou dependências pendentes dentro das faixas atuais.
- Lint, cobertura (260 testes, 95,41% de linhas global), Playwright (51 cenários) e preview de produção (1 cenário) passaram.
