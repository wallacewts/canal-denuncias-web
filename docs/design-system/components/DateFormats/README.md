# DateFormats

Os dois formatos de data do canal: o portal mostra só o dia, para reduzir a chance de cruzar horários com outros registros; o backoffice mostra data e hora exatas.

**Pipes:** `portalDate` (`dd/MM/yyyy`) e `staffDateTime` (`dd/MM/yyyy HH:mm:ss`), sobre `formatAppDate` (`@canal/shared`).

**O consumidor fornece:** `Date` ou texto ISO. Uma data sem hora (`AAAA-MM-DD`, como a data de recebimento) mostra sempre o mesmo dia, em qualquer fuso. Valor vazio ou inválido vira texto vazio, nunca "Invalid Date".

**Regra:** **nunca** mostre hora ao denunciante. Em listas de datas, use `font-variant-numeric: tabular-nums` (como a linha do tempo).
