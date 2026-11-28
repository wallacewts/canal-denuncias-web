# Aviso de privacidade do portal

Feature 009 (PINF-02). Texto em `projects/portal/src/app/features/privacy/privacy-notice.content.ts`, transcrito de
`specs/009-portal-institutional-pages/contracts/privacy-notice-text.md`. Mudou um, mude o outro na mesma mudança.

## Validação do texto

- **28/11/2026:** o usuário informou que o texto pode ser considerado validado pelo DPO, inclusive os trechos que antes
  pediam conferência: base legal (LGPD, art. 7º, II e IX, e art. 11, II, "a"), compartilhamento com autoridades só
  quando a lei exigir ou por ordem judicial, suspensão do apagamento por obrigação legal (art. 16), backups por tempo
  indeterminado (D26), trilha de auditoria por 5 anos (D49) e direitos das pessoas citadas no relato. Identificação
  opcional e anexos são descritos com a ressalva "quando disponível", porque ainda não estão no formulário.
- O conteúdo está com `status: 'validated'`, versão `1.0` e data `2026-11-28`. Por isso a faixa "Versão para validação
  do DPO" não aparece. Se o texto mudar sem nova aprovação, use `status: 'for-dpo-review'` (a faixa volta) e troque para
  `'validated'` depois da aprovação, sempre com versão e data novas.
- Continuam para o RIPD (fora deste repositório): o risco dos backups indeterminados (D26) e o prazo da trilha (D49).

## Pendência: dados da empresa e prazos de retenção

Não são texto do DPO e ainda não foram informados. Aparecem na tela como "[a preencher: …]" e são listados pelo teste
`pendingFields` (`privacy-notice.content.spec.ts`). Não fazem o teste nem o build falharem.

| Campo                             | Rótulo na tela                   | Onde conferir                                              |
| --------------------------------- | -------------------------------- | ---------------------------------------------------------- |
| `organization.controllerName`     | nome do controlador              | Dados públicos da empresa                                  |
| `organization.controllerDocument` | CNPJ do controlador              | Dados públicos da empresa                                  |
| `organization.controllerAddress`  | endereço do controlador          | Dados públicos da empresa                                  |
| `organization.dpoName`            | nome do encarregado              | Nome do encarregado ou da função, como a empresa preferir  |
| `organization.dpoContact`         | contato do encarregado           | Canal de contato público (nunca e-mail pessoal)            |
| `retentionDays.invalid`           | prazo para denúncia inválida     | Backoffice, Configurações: `retention.invalidDays`         |
| `retentionDays.unsubstantiated`   | prazo para denúncia improcedente | Backoffice, Configurações: `retention.unsubstantiatedDays` |
| `retentionDays.substantiated`     | prazo para denúncia procedente   | Backoffice, Configurações: `retention.substantiatedDays`   |

Os valores iniciais do banco da API para os prazos são 180, 365 e 1.825 dias, mas o aviso deve mostrar o que está
configurado. Como preencher: `specs/009-portal-institutional-pages/quickstart.md`. Ao preencher um campo, atualize a
lista esperada no teste, esta tabela, o backlog (`docs/tarefas/04-portal-paginas-institucionais.md`) e o README.

**Risco aceito:** não há rota pública de parâmetros, então os prazos do aviso são copiados à mão. Sempre que alguém
mudar um prazo de retenção no backoffice, este arquivo e o aviso precisam mudar juntos (a mudança vale só para denúncias
encerradas depois, D65).

## Conferência de fidelidade (a cada mudança do texto)

O texto precisa continuar descrevendo o que o sistema faz. Antes de publicar uma nova versão, confira cada linha da
tabela R10 de `specs/009-portal-institutional-pages/research.md` contra as decisões em vigor
(`canal-denuncias-api/docs/adr/README.md`):

- [ ] Sem cadastro; protocolo e chave; só o resumo da chave guardado (D05, D16)
- [ ] Contato só pelo acompanhamento, sem e-mail (D06)
- [ ] Relato, mensagens e anexos cifrados, chaves em cofre (D08, D40)
- [ ] Identidade opcional, separada, com revelação por justificativa e aprovação de outra pessoa (D09, D24)
- [ ] Sem IP e sem cookies no portal; sem telemetria (D18, D38, D39, D46)
- [ ] Quem lê: equipe designada, gestão, DPO só leitura, conflito de interesse (D10/D54, D20, D60, D85)
- [ ] Prazo por desfecho a partir do encerramento; mudança só para encerramentos futuros (D14, D65, D83)
- [ ] Apagamento por destruição das chaves; ficam só dados estatísticos (D14, RET-02)
- [ ] Backups por tempo indeterminado, fora do alcance do apagamento (D26)
- [ ] Trilha com data e hora exatas, sem IP do denunciante, lida só por quem audita, por 5 anos (D11, D25, D46, D49)
- [ ] Equipe vê data e hora exatas das mensagens; o denunciante, só a data (D87)
