# StatusChip

Rótulo de status em pílula: o significado está sempre no texto e a cor só reforça (WCAG 1.4.1).

**Seletor:** `<lib-status-chip>` (`@canal/shared`).

**O consumidor fornece:** `label` (obrigatório, o texto do status) e `tone`: `neutral` (padrão), `info`, `success`, `warning` ou `danger`.

**Aparência:** padding `space-0125` `space-0625`, raio `mat-sys-corner-full` (pílula), `mat-sys-label-large`, borda `border-hairline` na cor do texto. Cada tom é um par contêiner + "on" (veja as notas das cores); todos passam de 7:1 nos quatro temas (info 7,26:1, success 7,26:1, warning 7,27:1, danger 7,24:1, neutral ≥11:1).

**Mapeamento no portal:** Recebida → neutral, Em análise → info, Aguardando sua resposta → warning, Encerrada → neutral, Concluída → success. Status desconhecido aparece como "Em análise". (O "Prazo vencido" do exemplo de danger é só ilustrativo.)

**Cores (feature 006):** success na terciária verde e warning no par amarelo do canal (`canal-warning-container` + `canal-on-warning-container`); os cinco fundos são distinguíveis entre si (ΔE\*ab ≥ 13 nos quatro temas) e o e2e `design-tokens.spec.ts` mede contraste e distância nos dois apps, em claro e escuro. A cor só reforça: nunca crie um status que dependa só dela.

**Mapeamento no backoffice (equipe):** Ativa → success, Bloqueada → warning, Desativada → neutral, "Aguardando o primeiro acesso" → warning, "Você" → neutral.

**Não** use estilo inline para trocar a cor; só o `tone`.
