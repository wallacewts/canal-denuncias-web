# Data Model: Anexos e identificação opcional no portal

Tudo em memória, com escopo de rota. Nenhum tipo de resposta da API escrito à mão: os da API vêm do cliente gerado.

## Rascunho (`ReportDraftState`, rota-pai `/nova-denuncia`)

- `attachments: Signal<readonly File[]>` — arquivos escolhidos, na ordem de escolha; máximo `MAX_WIZARD_FILES` (5).
  `addAttachments(files)` devolve `{ added, rejected: { file, reason }[] }`; `removeAttachment(index)`. Entra em
  `hasData()` e é zerado por `clear()`.
- `form.identity`: grupo `{ choice: 'anonymous' | 'identified', name, jobTitle, contact }`. Com `identified`, `name`
  obrigatório; os três até `IDENTITY_TEXT_MAX` (200) e não só espaços. Voltar para `anonymous` limpa os três (`clear` dos
  campos). Grupo válido por padrão (`anonymous`), então a etapa é obrigatória no guard sem nunca bloquear quem não mexe.

## Corpo do envio (`toSubmission`)

- `identity` só com `choice === 'identified'`: `{ name, jobTitle?, contact? }`, opcionais vazios omitidos, textos como
  digitados. Tipo: `NonNullable<ReportSubmission['identity']>` (gerado).

## Andamento (`AttachmentUploads`, rota-pai `/nova-denuncia`)

```text
UploadItem = {
  id: number                  // índice local, para o track da lista
  name: string                // nome local do arquivo (só na tela)
  sizeBytes: number
  status: 'pending' | 'sending' | 'sent' | 'failed'
  failure: UploadFailure | null   // { reason, max?, retryAfterSeconds? }
}
```

- `items: Signal<UploadItem[]>`, `running: Signal<boolean>`, `failedCount`, `sentCount`.
- `start(receipt, files)`: abre o acesso, envia um por vez, encerra a credencial; `cancel()` (sair, concluir, inatividade
  e `ngOnDestroy`) interrompe, encerra a credencial e limpa.
- Credencial: campo privado, só durante `running`.

## Anexo da API (`features/attachments/attachment.model.ts`)

- `PublicAttachment = ApiBody<typeof reporterAttachmentsControllerUpload>` — `{ id, name, mimeType, sizeBytes, author,
messageId, sentOn }`.
- `toPublicAttachment(body)` e `toPublicAttachments(body)` conferem chaves exatas, id e `messageId` (22 caracteres
  base64url), `mimeType` e `author` do contrato (`Record` exaustivo), `sizeBytes` inteiro positivo, `sentOn` data.

## Acompanhamento (`TrackingViewState`)

- `TrackingView` ganha `attachments: readonly PublicAttachment[] | null` (`null` = não carregou).

## Formulário de mensagem (`TrackingMessages`)

- `files: Signal<UploadItem-like[]>` com o `File`, situação e motivo; `pendingMessageId: string | null` (id da mensagem
  já enviada cuja parte de anexos falhou, reusado na nova tentativa; zerado quando todos os anexos saem ou o texto muda).
