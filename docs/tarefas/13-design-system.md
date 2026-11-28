# 13 · Design system

**Objetivo:** os dois apps seguem um único design system (`docs/design-system/`), com os problemas de base corrigidos e
as telas já entregues ajustadas ao padrão. **Prioridade:** vem antes das próximas etapas da ordem de implementação.

**Depende de (backend):** nada.

**Telas existentes:** todas as entregues nas etapas 1 a 5 (portal: início, nova denúncia, protocolo, consulta,
acompanhamento e mensagens; backoffice: entrada, primeiro acesso, telas protegidas, avisos de expiração, "Meu perfil" e
"Usuários e perfis").

**Problemas encontrados no levantamento:**

1. Contraste: `mat-sys-outline-variant` sobre `mat-sys-surface` dá 1,62:1 no tema claro e cerca de 2:1 no escuro, abaixo
   de 3:1 para bordas (WCAG 1.4.11). Aparece na borda dos cartões de mensagem do acompanhamento e do card do
   `PagePlaceholder`.
2. O código pede `font-weight: 600`, mas só os pesos 400, 500 e 700 do Roboto estão no bundle: o navegador desenha 700.
3. O tema recebe uma única paleta, então o terciário é igual ao primário: no `StatusChip`, os tons `success` e `info`
   têm a mesma cor (só o texto diferencia).

---

### DSYS-01 · Design system no repositório

**Estimativa:** P · **Marco:** MVP · **Depende de:** nada

**Critérios de aceite**

- [x] `docs/design-system/` com `README.md` (voz, fundamentos visuais, acessibilidade e privacidade), `tokens.json`
      (cores dos quatro temas, tipografia, espaçamento, raios, sombras) e `components/<Nome>/README.md` com os
      `preview.html` de referência, sem as fontes (os apps já as empacotam).
- [x] `AGENTS.md` e `docs/tarefas/README.md` dizem que toda tela nova segue `docs/design-system/` e que mudança no
      visual atualiza o design system junto.

### DSYS-02 · Bordas com contraste de 3:1

**Estimativa:** P · **Marco:** MVP · **Depende de:** DSYS-01

**Critérios de aceite**

- [x] Um token de borda do canal (por exemplo, `--canal-border` = `mat-sys-outline`) substitui `mat-sys-outline-variant`
      onde a borda delimita um conteúdo (cartões de mensagem do acompanhamento, card do `PagePlaceholder`, cartões da
      equipe e qualquer outro uso encontrado).
- [x] Teste automatizado que falha se o contraste da borda sobre `mat-sys-surface` ficar abaixo de 3:1 nos quatro temas
      (`portal-light`, `portal-dark`, `backoffice-light`, `backoffice-dark`), lendo as cores calculadas no navegador
      nos e2e (claro e escuro emulados).
- [x] `mat-sys-outline-variant` só aparece como divisor decorativo, documentado como tal.

### DSYS-03 · Pesos de fonte do bundle

**Estimativa:** P · **Marco:** MVP · **Depende de:** DSYS-01

**Critérios de aceite**

- [x] Nenhum `font-weight: 600` no código dos apps e da lib: termos de lista (`dt`) e etapa atual usam 500 ou 700,
      decidido e documentado no design system.
- [x] Uma checagem automática (lint de regras ou `check:build`) reprova peso de fonte que não está no bundle
      (qualquer valor fora de 400, 500 e 700).

### DSYS-04 · Status distinguíveis no tema

**Estimativa:** M · **Marco:** MVP · **Depende de:** DSYS-01

**Critérios de aceite**

- [x] O tema dos dois apps recebe uma paleta terciária própria, e os cinco tons do `StatusChip` (neutral, info,
      success, warning, danger) têm cores diferentes entre si nos quatro temas.
- [x] Cada par contêiner + "on" do `StatusChip` passa de 4,5:1 nos quatro temas, verificado por teste automatizado (e2e
      com as cores calculadas) e pelo axe.
- [x] O significado continua no texto (WCAG 1.4.1); a cor só reforça.
- [x] Bundle inicial dos dois apps medido; o do portal sem crescimento além do necessário, justificado no plano.

### DSYS-05 · Telas do portal no padrão

**Estimativa:** M · **Marco:** MVP · **Depende de:** DSYS-02, DSYS-03, DSYS-04

**Critérios de aceite**

- [x] Início, nova denúncia (todas as etapas e a revisão), protocolo gerado, consulta, acompanhamento, mensagens e saída
      usam só tokens e componentes do design system (nada de cor, espaço, raio ou peso solto) e seguem a voz
      documentada.
- [x] Axe sem violação séria ou crítica, 320 px e zoom de 200% sem rolagem horizontal, nos dois esquemas de cor (claro
      e escuro).
- [x] Nenhuma mudança nas regras de privacidade (URL, armazenamento, console) nem na CSP.

### DSYS-06 · Telas do backoffice no padrão

**Estimativa:** M · **Marco:** MVP · **Depende de:** DSYS-02, DSYS-03, DSYS-04

**Critérios de aceite**

- [x] Entrada (login e código), primeiro acesso (senha, autenticador, códigos), telas protegidas (Shell, menu, acesso
      negado), avisos de expiração, "Meu perfil" e o que restar de "Usuários e perfis" depois da etapa 5 usam só
      tokens e componentes do design system e seguem a voz documentada.
- [x] Axe sem violação séria ou crítica, 320 px e zoom de 200% sem rolagem horizontal, nos dois esquemas de cor.
- [x] Nenhuma mudança na sessão, nas permissões nem na CSP.

### DSYS-07 · Design system atualizado depois das correções

**Estimativa:** P · **Marco:** MVP · **Depende de:** DSYS-02 a DSYS-06

**Critérios de aceite**

- [x] `tokens.json` com os tokens novos (borda do canal, paleta terciária) e os valores de contraste medidos nos quatro
      temas.
- [x] `README.md` sem a "falha conhecida" de contraste, sem a nota de `font-weight: 600` e sem a nota de terciário igual
      ao primário; `StatusChip` com as cores novas de cada tom.
- [x] `preview.html` dos componentes afetados atualizados.
