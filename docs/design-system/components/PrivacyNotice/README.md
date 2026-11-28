# PrivacyNotice (Aviso de privacidade)

Aviso de privacidade do portal (feature 009, PINF-02), na página `/privacidade` e no diálogo da revisão do envio.

**Onde:** `app-privacy-notice-content` (portal), com o texto em `features/privacy/privacy-notice.content.ts`. Não é
componente da lib.

**Estrutura:**

- Linha de versão logo abaixo do título, em `mat-sys-body-small` com `mat-sys-on-surface-variant`: "Versão 1.0 ·
  atualizada em 28/11/2026" (`portalDate`).
- Faixa "Versão para validação do DPO. Este texto ainda pode mudar." (`role="note"`), só quando o texto volta a aguardar
  validação: par de atenção `canal-warning-container` + `canal-on-warning-container`, borda `var(--canal-border)` e raio
  `mat-sys-corner-small`.
- Índice (só na página): `nav` "Seções do aviso" com um `mat-button` por seção. O botão rola até o `h2` da seção e põe o
  foco nele (`tabindex="-1"`); a URL não muda.
- Seções com `h2` em `mat-sys-title-medium`, parágrafos e listas; texto limitado a 65ch.
- Espaço reservado (dado da empresa ainda não informado): "[a preencher: contato do encarregado]", no mesmo par de
  atenção, com borda `canal-border`, para quem revisa achar todos de relance.

**Não** monte o texto como HTML: tudo é interpolado (CSP com Trusted Types). **Não** invente dado da empresa.
