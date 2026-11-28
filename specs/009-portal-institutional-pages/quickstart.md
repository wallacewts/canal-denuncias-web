# Quickstart: páginas institucionais (feature 009)

## Ver as telas

```bash
npm run dev:up:mock      # portal em http://localhost:4201
```

- `/privacidade`: versão, data, índice (Enter num item leva o foco ao título da seção) e espaços reservados
  `[a preencher: …]`.
- `/nova-denuncia` → revisão → "Ler o aviso de privacidade": o mesmo texto no diálogo.
- `/ajuda`: perguntas fechadas; Tab até uma pergunta, Enter ou Espaço abre e fecha.
- `/qualquer-coisa` e `/nova-denuncia/inexistente`: "Página não encontrada", sem o endereço na tela.
- Indisponibilidade (simulador): `curl -X POST localhost:3000/__mock/scenario -H 'content-type: application/json' -d
'{"submit":"unavailable"}'` (ou `"categories":"unavailable"`), preencher o rascunho e enviar; voltar com
  `{"submit":"ok"}` e "Tentar de novo".

## Preencher os dados da empresa no aviso

Arquivo: `projects/portal/src/app/features/privacy/privacy-notice.content.ts`. Só quem publica o canal edita, por pull
request revisado pelo DPO.

1. Em `organization`, troque cada `null` pelo dado real: nome empresarial do controlador, CNPJ, endereço, nome do
   encarregado (ou da função, se a empresa preferir) e o canal de contato do encarregado. Use o que já é público no site
   da empresa; não coloque telefone ou e-mail pessoal.
2. Em `retentionDays`, coloque os prazos em dias que estão em vigor no backoffice (Configurações → retenção:
   `retention.invalidDays`, `retention.unsubstantiatedDays`, `retention.substantiatedDays`). Os valores iniciais do banco
   da API são 180, 365 e 1.825 dias, mas confira o que está configurado. **Sempre que alguém mudar esses prazos no
   backoffice, mude este arquivo e publique uma nova versão do aviso.**
3. Se o texto mudar, atualize antes `specs/009-portal-institutional-pages/contracts/privacy-notice-text.md` (ou o
   documento que o substituir em `docs/validacoes/aviso-de-privacidade.md`), depois o arquivo de conteúdo.
4. Texto mudou: `version` nova e `date` do dia da publicação; se a mudança ainda não foi aprovada pelo DPO, use
   `status: 'for-dpo-review'` (a faixa de validação volta a aparecer) e troque para `'validated'` depois da aprovação.
5. Rode `npm test`: o teste `pendingFields` mostra os campos que ainda faltam; atualize a lista esperada no teste e a
   pendência em `docs/validacoes/aviso-de-privacidade.md`, no backlog e no README.

## Testes

```bash
npm test                         # unitários (conteúdo, páginas, indisponibilidade)
npm run test:scripts             # simulador com os cenários novos
npm run lint && npm run check:styles
npm run build && npm run check:build   # bundle inicial do portal abaixo de 440 kB
flock <trava dos e2e> npm run e2e      # e2e do portal (rotas, a11y, layout, ajuda, aviso, 404, indisponibilidade)
```
