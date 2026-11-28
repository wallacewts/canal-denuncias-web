# StatusChip

Rótulo de status em pílula: o significado está sempre no texto e a cor só reforça (WCAG 1.4.1).

**Seletor:** `<lib-status-chip>` (`@canal/shared`).

**O consumidor fornece:** `label` (obrigatório, o texto do status) e `tone`: `neutral` (padrão), `info`, `success`, `warning` ou `danger`.

**Aparência:** padding `space-0125` `space-0625`, raio `chip-radius` (999px), `mat-sys-label-large`, borda `border-hairline` na cor do texto. Cada tom é um par contêiner + "on" (veja as notas das cores); todos passam de 7:1 nos quatro temas.

**Mapeamento no portal:** Recebida → neutral, Em análise → info, Aguardando sua resposta → warning, Encerrada → neutral, Concluída → success. Status desconhecido aparece como "Em análise". (O "Prazo vencido" do exemplo de danger é só ilustrativo.)

**Atenção:** como o tema usa uma única paleta, `tertiary` = `primary`: **success e info têm a mesma cor**. Nunca crie um status que dependa só da cor.

**Não** use estilo inline para trocar a cor; só o `tone`.
