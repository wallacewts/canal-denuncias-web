# Aviso de privacidade do portal

Feature 009 (PINF-02). Texto em `projects/portal/src/app/features/privacy/privacy-notice.content.ts`, transcrito de
`specs/009-portal-institutional-pages/contracts/privacy-notice-text.md`. Mudou um, mude o outro na mesma mudança.

## Validação do texto

- **28/11/2026:** o usuário informou que o texto pode ser considerado validado pelo DPO, inclusive os trechos que antes
  pediam conferência: base legal (LGPD, art. 7º, II e IX, e art. 11, II, "a"), compartilhamento com autoridades só
  quando a lei exigir ou por ordem judicial, suspensão do apagamento por obrigação legal (art. 16), backups por tempo
  indeterminado (D26), trilha de auditoria por 5 anos (D49) e direitos das pessoas citadas no relato. Identificação
  opcional e anexos eram descritos com a ressalva "quando disponível", porque ainda não estavam no formulário.
- **29/11/2026 (versão 1.1, feature 014 do front):** identificação opcional e anexos entraram no formulário (PNEW-07,
  PNEW-08, PTRK-03), e a ressalva "quando disponível" saiu dos dois trechos (seção do cuidado com os dados e seção "Se
  você quiser se identificar"), sem outra mudança de sentido. O usuário confirmou que o aviso continua `'validated'`, com
  versão e data novas: a validação de 28/11/2026 já descrevia as duas funções.
- O conteúdo está com `status: 'validated'`, versão `1.1` e data `2026-11-29`. Por isso a faixa "Versão para validação
  do DPO" não aparece. Se o texto mudar sem nova aprovação, use `status: 'for-dpo-review'` (a faixa volta) e troque para
  `'validated'` depois da aprovação, sempre com versão e data novas.
- Continuam para o RIPD (fora deste repositório): o risco dos backups indeterminados (D26) e o prazo da trilha (D49).

## Dados da empresa e prazos de retenção (demonstração)

Não são texto do DPO. **28/11/2026 (feature 013, decisão do usuário):** os 5 dados da empresa foram preenchidos com dados
de **demonstração**, claramente fictícios, e os 3 prazos com os valores atuais da API.

**29/11/2026 (decisão do usuário):** o aviso fica com os dados de demonstração (empresa e encarregado fictícios). A troca
pelos dados reais deixa de ser pendência obrigatória antes de produção. Continua **recomendado trocar os dados da empresa
pelos reais quando houver dados reais** e conferir os prazos na tela de Configurações do backoffice. Um campo que voltar a ser
`null` aparece como "[a preencher: …]" e é listado por `pendingFields` (`privacy-notice.content.spec.ts`).

| Campo                             | Valor atual                                           | Origem / onde conferir                                            |
| --------------------------------- | ----------------------------------------------------- | ----------------------------------------------------------------- |
| `organization.controllerName`     | Empresa Exemplo Ltda.                                 | Exemplo fictício; trocar pelos dados públicos da empresa          |
| `organization.controllerDocument` | 00.000.000/0001-00                                    | Exemplo fictício; trocar pelos dados públicos da empresa          |
| `organization.controllerAddress`  | Rua Exemplo, 100, Centro, São Paulo/SP, CEP 00000-000 | Exemplo fictício; trocar pelos dados públicos da empresa          |
| `organization.dpoName`            | Encarregado Exemplo                                   | Exemplo fictício; nome do encarregado ou da função                |
| `organization.dpoContact`         | dpo@exemplo.com.br                                    | Exemplo fictício; canal de contato público (nunca e-mail pessoal) |
| `retentionDays.invalid`           | 180 dias                                              | API: `retention.invalidDays` (desfecho nulo, denúncia inválida)   |
| `retentionDays.unsubstantiated`   | 365 dias                                              | API: `retention.unsubstantiatedDays` (improcedente)               |
| `retentionDays.substantiated`     | 1.825 dias                                            | API: `retention.substantiatedDays` (procedente ou parcial)        |

Os prazos são os valores iniciais do banco da API (migração `SeedCatalog`; chaves e limites em
`src/modules/catalog/settings-catalog.ts`). Como trocar: `specs/009-portal-institutional-pages/quickstart.md`. Ao mudar um
valor, atualize o teste (`privacy-notice.content.spec.ts`), esta tabela e, se for a troca pelos dados reais, o backlog
(`docs/tarefas/04-portal-paginas-institucionais.md`) e o README.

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
