# Migração do Biblios para Vue 3

## Objetivo e estratégia

Concluir a interface Vue 3 mantendo o uso local, os dados e os fluxos do Biblios. O React permanece disponível em `/` até o usuário validar a experiência Vue. A entrada Vue fica em `/vue.html` durante a revisão; só depois da validação ocorre a troca final.

A migração é feita em uma branch dedicada e mantém as duas entradas independentes. O React serve como referência para comparar telas e comportamentos. Não remover a entrada, os componentes ou as dependências React antes da validação do usuário.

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

O Vue 3 com Pinia está disponível em `/vue.html`; React permanece em `/`. Node 26.7.0 e npm 12.2.3. Vite constrói as duas entradas e mantém seus pacotes separados.

### Implementado

- [x] Collection com busca, filtros, ordenação, descrição expansível, leitura, exclusão e desfazer, edição, exportação, exploração e retorno preservando consulta, filtros, foco e rolagem.
- [x] Cadastro individual e em lote, validação, detecção de duplicatas, rascunhos, recuperação de conflitos e consulta de metadados com opção de desfazer sugestões.
- [x] Overview com categorias, cronologia, pesquisa, paginação, histórico de leitura e exportações de indicadores e estatísticas.
- [x] Atlas com mapa, zoom, seleção de país, filtros, retorno à Collection e editor de regiões e aliases.
- [x] Exportações CSV, Markdown e PDF e atualização seletiva por CSV, com IDs e revisão dos campos alterados.
- [x] Comparação Playwright React/Vue para Collection, Overview, Atlas, editor de mapeamentos, exportações, desfazer do último item e larguras de tablet e celular.

### Verificações mais recentes

| Comando | Resultado |
| --- | --- |
| `npm run lint` | Passou. |
| `npm run build` | Passou com as entradas React e Vue. |
| `npm run test:coverage` | 361 testes passaram; cobertura de linhas 95,09% (acima da meta de 95%). |
| `npm run test:e2e` | 35 cenários passaram, incluindo comparações React/Vue e captura de telas. |

Os screenshots ficam em `test-results/` e incluem as telas React e Vue da Collection em 375 px e 820 px, além dos fluxos de Overview, Atlas, mapeamentos e exclusão. Os arquivos são artefatos locais ignorados pelo Git.

### Pontos para validação visual do usuário

As capturas em 820 px mostram diferenças de largura e quebra de texto entre as colunas de ano, país, idioma e categoria. As bandeiras também diferem em alguns países: a tela React usa imagens e Vue usa emojis. Os testes confirmam alinhamento do contêiner, ausência de transbordamento horizontal da página e os fluxos funcionais; esses detalhes visuais ainda precisam da sua revisão.

## Próximos passos

1. [ ] Validar React em `/` e Vue em `/vue.html` com o mesmo catálogo, principalmente Collection em 820 px e 375 px. Indicar quais diferenças de tabela, bandeiras, foco ou espaçamento devem ser ajustadas.
2. [ ] Corrigir as diferenças confirmadas e incluir um cenário Playwright para cada comportamento conferido. Repetir lint, build, cobertura e a suíte E2E completa. Manter a cobertura de linhas acima de 95%.
3. [ ] Após a validação da interface, concluir a troca da entrada principal para Vue e remover React em uma etapa separada. Fazer instalação limpa e repetir todas as verificações antes de encerrar a migração.

## Política de testes, commits e reversão

- Criar e manter um teste Playwright em `e2e/` sempre que conferir uma funcionalidade. Usar o SQLite temporário da suíte para gravações.
- Manter a cobertura global de linhas acima de 95% e fazer commits pequenos por alteração coerente e verificada.
- Manter `/` como referência React até a validação visual do usuário. Durante esse período, reproduzir regressões em ambas as entradas e comparar capturas e resultados dos fluxos.
- Se uma futura troca de entrada falhar, reverter somente os commits de troca e remoção. Preservar o contrato de dados e repetir os testes com o banco temporário.
