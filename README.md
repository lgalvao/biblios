# Biblios

[Plano de melhorias e retomada](./plano-melhorias.md)

Biblioteca local em React e SQLite. Use Node 24.12 ou posterior com o módulo nativo
`node:sqlite` e npm. Ambiente testado com Node 26.7.

## Uso

- Instale as dependências com `npm ci`.
- Em uma instalação nova, execute `npm run db:init` uma vez. Esse comando usa a semente pública e não recupera a curadoria privada. Cria
  `~/.biblios/biblios.db` a partir de `src/data/data.json` e
  `src/data/region-mapping.json`. Verifica o conteúdo e recusa sobrescrever um banco.
- Execute `npm run dev` e abra http://localhost:3000. O build também funciona com
  `npm run build` seguido de `npm run preview`. A API local é necessária.
- Para usar outra base, defina `BIBLIOS_DB` com um caminho absoluto antes de
  executar os comandos, preferencialmente fora do diretório servido pelo Vite.
- Rode `npm test -- --run`, `npm run lint` e `npm run build` para verificar o projeto.

## Dados e recuperação

O banco guarda os livros, a ordem do catálogo e os mapeamentos do Atlas.
Os CSV e JSON antigos são referências históricas. Os scripts antigos de
curadoria, incluindo `npm run fill-pages`, operam nesses arquivos e não alteram o SQLite. O navegador ignora a
cópia antiga em localStorage. Se duas abas salvarem a partir da mesma versão,
a segunda precisa recarregar e reaplicar a alteração.

Use `npm run db:backup` para criar uma cópia SQLite consistente. O comando
imprime o caminho da cópia. Guarde uma cópia em outro dispositivo. O banco
fica fora do Git. Exportar CSV serve para intercâmbio e não inclui os IDs
nem os mapeamentos do Atlas. A importação CSV substitui o catálogo após
confirmação e gera um backup SQLite antes da substituição.

Para restaurar, pare os servidores, preserve o banco atual em outra pasta
e copie o backup escolhido para `~/.biblios/biblios.db`. Reinicie o servidor
e recarregue as abas. Para conferir um backup sem substituir a base, use
`BIBLIOS_DB=/caminho/backup.db npm run db:audit`. Para abrir a interface, use
`npm run preview` após o build com BIBLIOS_DB apontando para uma cópia descartável.

## Histórico de leitura

Edite a obra para informar as datas opcionais de início e conclusão. Cada obra
guarda um par de datas. Informar a conclusão marca a obra como lida. A caixa
de seleção rápida permite registrar a leitura sem atribuir uma data. Ao
desmarcar uma obra com data de conclusão, o sistema pede confirmação antes
de apagar a conclusão e mantém o início.

O filtro In progress mostra obras iniciadas e ainda não concluídas. O painel
agrupa leituras pelo ano de conclusão e separa as sem data. O CSV completo
inclui StartedOn e FinishedOn no formato AAAA-MM-DD. O CSV resumido da
tabela mantém as quatro colunas originais.

## Qualidade do acervo

Execute `npm run db:audit` para verificar o SQLite em modo somente leitura.
A auditoria compara os campos de cada obra depois de exportar e reimportar
o CSV em memória. Mostra possíveis duplicatas por título e autor, divergências,
lacunas geográficas e descrições vazias ou genéricas. Uma coincidência de título
e autor pode representar edições distintas. A auditoria não exclui registros.

Para substituir o catálogo, use o CSV completo do Biblios. As doze colunas
originais são obrigatórias e as duas colunas de datas são opcionais.
Arquivos de outros serviços e exportações resumidas precisam de conversão
e revisão antes de qualquer substituição.

## Conferência com o Calibre

Execute `npm run db:calibre` com Python 3.9 ou superior. O script lê as duas
bases com SQLite em modo somente leitura e compara os hashes SHA-256 antes e
depois. Não execute o antigo `merge_calibre.py` para essa tarefa. Ele opera
sobre arquivos históricos e usa critérios menos restritivos.

O caminho vem de `CALIBRE_OVERRIDE_DATABASE_PATH` no ambiente ou no arquivo
`~/Library/Preferences/calibre/macos-env.txt`. Para informar outro banco, use
`npm run db:calibre -- --calibre "/caminho/metadata.db"`. O Biblios aceita
`BIBLIOS_DB`. Se disponível, o relatório local de leituras
`~/.biblios/reconcile/datas-goodreads.csv` fornece títulos alternativos e IDs
para registros já conciliados. O argumento `--goodreads` permite indicar outro
relatório no mesmo formato. As hipóteses de tradução em
`scripts/title_candidates.csv` exigem revisão.

Cada execução cria uma pasta privada em `~/.biblios/reports`. Abra
`relatorio.html` no navegador. O CSV contém uma linha por par de registros
e uma linha para cada obra sem candidato. O JSON guarda totais e hashes.
O relatório contém trechos de comentários locais. Trate-o como privado.

Uma correspondência forte exige um único registro de cada lado e igualdade
do título e do autor após normalização. Casos de autoria múltipla, abreviações,
traduções e colisões ficam para revisão. O dígito verificador do ISBN não
comprova a identidade da edição. Os comentários podem conter resenhas ou
notas pessoais. Nunca use o ano ou idioma de uma tradução como substituto
automático dos originais. A contagem de páginas do Calibre é excluída.
Para conferir páginas impressas, identifique o ISBN, formato e editora da edição
e confronte com o catálogo da editora ou o exemplar.

Testes do conciliador: `python3 -B scripts/test_reconcile_calibre.py`.
