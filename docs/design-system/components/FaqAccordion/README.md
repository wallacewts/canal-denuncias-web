# FaqAccordion (Perguntas frequentes)

Perguntas da ajuda do portal (feature 009, PINF-03).

**Onde:** `app-help-page` (portal), com o texto em `features/help/help.content.ts`. Acordeão do CDK (`cdkAccordion multi`) com
botões nativos. O `MatExpansionModule` não é usado: o `FocusKeyManager` dele ia para o bundle inicial do portal (+5 kB).

**Estrutura:**

- `PageHeader` "Ajuda" com subtítulo.
- Um painel por pergunta, todos fechados ao abrir a página; vários podem ficar abertos.
- Cada pergunta é um `h2` (`mat-sys-title-small`) com um botão de largura total (`aria-expanded`, `aria-controls`,
  Enter e Espaço), que quebra linha em telas estreitas; camada de hover em `mat-sys-surface-container`; indicador em CSS
  (seta feita com borda `currentColor`, `aria-hidden`), sem fonte de ícones.
- A resposta é uma região (`role="region"`, `aria-labelledby`) escondida com `hidden` quando fechada.
- Bloco com borda `var(--canal-border)` e raio `mat-sys-corner-small`; divisor entre perguntas também em `canal-border`.
- A resposta tem parágrafos curtos e links internos (`routerLink`) para as telas citadas.
- Largura de leitura de 65ch.

**Não** cite como fixo um prazo que a empresa configura. **Não** use ícone além do indicador em CSS.
