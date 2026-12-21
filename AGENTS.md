# Verificação de funcionalidades

Sempre que precisar conferir uma funcionalidade, crie e inclua no projeto um teste Playwright que exercite o comportamento pela interface. Execute o teste como parte da verificação e mantenha-o na suíte em `e2e/`. Use o banco SQLite temporário da suíte para os testes que gravam dados.

## Commits frequentes

Faça commits pequenos e frequentes ao concluir cada alteração coerente e verificada. Descreva o objetivo da mudança na mensagem do commit.

## Cobertura dos testes unitários

Mantenha a cobertura dos testes unitários acima de 95%. Execute `npm run test:coverage` para conferir a cobertura e acrescente testes para os comportamentos ainda sem cobertura.
