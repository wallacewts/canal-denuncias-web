# Quickstart: Mensagens no detalhe, filtro por categoria e bloqueio de toda a equipe

```bash
npm run dev:mock-api            # simulador na porta 3000
npm run start:backoffice        # http://localhost:4300 (senha senha-correta-SIMULADA, código 123456)
```

1. Entre como `gestora.SIMULADA@canal.test`, abra `/denuncias`, escolha "Categoria" = "Vazamento de dados" e confira o
   endereço com `categoryId`; abra uma denúncia e volte: o filtro continua.
2. Abra a denúncia 5 (em apuração): "Aguardar o denunciante" está indisponível com "Envie uma mensagem ao denunciante
   antes."; na aba "Mensagens", envie uma pergunta: a mensagem aparece com o seu nome e o botão fica disponível.
3. Entre como `dpo.SIMULADA@canal.test` e abra a mesma denúncia: a conversa aparece, sem o campo de envio.
4. Como Gestora, na aba "Conflitos de interesse", escolha "Bloquear pessoa": a lista traz Analistas, Gestora e DPO com
   os perfis; escolher a própria Gestora mostra o aviso de perda do acesso.

Checagens: `npm run lint`, `npm run lint:rules`, `npm test`, `npm run test:scripts`, `npm run build`,
`npm run check:build`, `npm run check:styles`, `npm run api:check` e o e2e com a trava (`flock … npm run e2e`).
