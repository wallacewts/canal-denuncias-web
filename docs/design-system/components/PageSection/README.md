# PageSection (Seção de página)

Seção com título de nível 2 e o mesmo ritmo vertical em todas as telas (feature 018).

**Seletor:** `<lib-section>` (`@canal/shared`).

**O consumidor fornece:** `heading` (obrigatório) e `headingId` (opcional; sem ele, um id é gerado). Ações da seção
(Atualizar, Editar) vão num elemento com o atributo `sectionActions`, à direita do título.

**Estrutura:** `section` com `aria-labelledby` ligado ao `h2`.

**Aparência:** título em `mat-sys-title-medium`, `space-075` abaixo do cabeçalho; ações quebram linha
(gap `space-050` `space-100`); `space-150` entre seções; a primeira e a última margem do conteúdo são zeradas.

**Não** use quando o título precisa receber foco por código (`tabindex="-1"`, como a "Tratativa" e as seções da
triagem) nem quando a seção não pode ter `aria-labelledby` (orientação da consulta, achado do Firefox na feature 003):
nesses casos a seção fica com marcação própria, no mesmo estilo.
