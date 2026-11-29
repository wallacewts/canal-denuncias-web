# Contrato do simulador: relatórios (`tools/mock-api/reporting.mjs`)

Rotas no formato do `openapi/admin.json` (REPT-01 a 03 da API), conferidas por `reporting-contract.test.mjs`.

| Rota                                     | Sucesso                                                                                                              |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `GET /api/admin/v1/reporting/summary`    | 200 JSON do resumo do período (padrão 30 dias)                                                                       |
| `GET /api/admin/v1/reporting/monthly`    | 200 JSON com `months` meses (padrão 12), do mais antigo ao atual                                                     |
| `GET /api/admin/v1/reporting/export.csv` | 200 `text/csv; charset=utf-8`, BOM, `date,metric,group,count`, `Content-Disposition` com `indicadores-FROM-a-TO.csv` |

- Sem sessão: 401. Sessão sem `dashboard.read`: 403 `ACCESS_DENIED`.
- Validação como a API: `from`/`to` `AAAA-MM-DD` reais, `from ≤ to`, até 366 dias; `months` inteiro de 1 a 24;
  parâmetro desconhecido → 400 (corpo `ApiError` com o `code` do contrato, sem ecoar valor).
- `Cache-Control: no-store` em tudo.
- Dados determinísticos: categorias com a sentinela `SIMULADA` no nome; números fixos com pelo menos um `"<3"` e um `0`
  no cenário padrão; medianas com valor e uma nula.

## Cenários (`POST /__mock/scenario`, por `x-mock-session`)

| Chave             | Valores                                                                                                     |
| ----------------- | ----------------------------------------------------------------------------------------------------------- |
| `reporting`       | `default` \| `empty` (total 0, tudo 0, medianas nulas) \| `suppressed` (todo grupo `"<3"`) \| `error` (500) |
| `monthly`         | `default` \| `suppressed` (meses com `"<3"`) \| `error` (500)                                               |
| `reportingExport` | `ok` \| `error` (500)                                                                                       |

## Estatísticas

`reportingCalls` por rota (`summary`, `monthly`, `export`) com os parâmetros recebidos, para o e2e conferir que a
exportação usa o período aplicado e que nenhuma consulta é repetida sem ação.
