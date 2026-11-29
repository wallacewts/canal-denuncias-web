# Quickstart: anexos e identificação no portal

1. `npm run dev:mock-api` (ou `npm run dev:up:mock`) e `npm run start:portal`.
2. Nova denúncia: preencha até "Envolvidos"; em "Anexos", escolha um PDF e um `.exe` (recusado na hora); em
   "Identificação", escolha "Quero me identificar" e informe o nome; confira a revisão e envie.
3. Na tela do protocolo, o protocolo e a chave aparecem logo; o anexo passa de "Enviando…" a "Enviado".
4. Consulte a denúncia (protocolo `DV-SIMUL-ADO00`, chave do simulador): a seção "Anexos" mostra `anexo-1.pdf` e o
   anexo da equipe ligado à última mensagem; "Baixar" salva o arquivo.
5. Escreva uma mensagem, anexe um PNG e envie: a mensagem aparece com o anexo ligado.
6. Recusas: `curl -X POST localhost:3000/__mock/scenario -d '{"attachments":"antivirus-down"}'` e envie de novo.
7. Proxy: `npm run e2e -- e2e/portal/proxy.spec.ts` (10 MB pelo nginx de produção).
