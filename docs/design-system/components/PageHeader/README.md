# PageHeader

Título da página como `h1`, com subtítulo opcional; `focus()` move o foco para o título quando a tela ou a etapa muda.

**Seletor:** `<lib-page-header>` (`@canal/shared`).

**O consumidor fornece:** `title` (obrigatório), `subtitle` (opcional) e a ação principal da página, se houver, num elemento com o atributo `pageActions` ("Exportar CSV", "Cadastrar pessoa", "Sair" do acompanhamento): fica à direita do título e passa para baixo dele quando não cabe (feature 018). Para anunciar a troca de etapa, chame `focus()` pelo `viewChild`.

**Aparência:** título em `mat-sys-headline-small`, quebra palavras longas (`overflow-wrap: anywhere`); subtítulo em `mat-sys-on-surface-variant` com margem `space-025`; margem inferior `space-150`. O título tem `tabindex="-1"`: recebe foco por código, mas não entra na ordem de tabulação. O segundo exemplo mostra o título com o anel de foco (`2px solid mat-sys-primary`).

**Use** um por tela, sempre no topo. **Não** ponha protocolo, chave ou trecho do relato no título.
