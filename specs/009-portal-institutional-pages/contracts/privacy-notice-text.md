# Aviso de privacidade: texto validado

> **Validação:** texto escrito a partir da LGPD e das decisões do projeto (`research.md`, R10). O usuário informou em
> 28/11/2026 que ele pode ser considerado validado pelo DPO, inclusive os trechos que antes pediam conferência (base legal,
> compartilhamento, suspensão do apagamento, backups, trilha de 5 anos, identificação e anexos com "quando disponível" e
> direitos das pessoas citadas). Registro em `docs/validacoes/aviso-de-privacidade.md`. Versão 1.1 (29/11/2026, feature 014
> do front): a ressalva "quando disponível" saiu, porque identificação e anexos entraram no formulário (confirmado pelo
> usuário).
>
> Os campos entre `{chaves}` vêm do arquivo de conteúdo (`data-model.md`). Dados da empresa e prazos de retenção não são
> texto do DPO: enquanto vazios, aparecem na tela como `[a preencher: …]` e ficam como pendência.
>
> O arquivo `projects/portal/src/app/features/privacy/privacy-notice.content.ts` é a transcrição deste texto. Mudou um,
> mude o outro na mesma mudança.

**Versão** {version} · **atualizada em** {date}

Faixa, só se um texto novo voltar a aguardar validação (estado `for-dpo-review`): **Versão para validação do DPO.** Este
texto ainda pode mudar.

Introdução: Este aviso explica o que acontece com as informações que você envia pelo Canal de Denúncias. O canal foi
feito para que você possa relatar sem se identificar.

## 1. Para que usamos os dados

Usamos as informações do relato só para receber, apurar e responder ao incidente relatado: vazamento de dados, prática
inadequada de segurança ou atividade suspeita. Elas não são usadas para nenhuma outra finalidade, como avaliação de
desempenho, marketing ou identificação de quem denunciou.

## 2. Base legal

Tratamos esses dados para cumprir obrigações da Lei Geral de Proteção de Dados: manter a segurança dos dados pessoais e
tratar incidentes (LGPD, art. 7º, II, com os arts. 46 a 49) e pelo legítimo interesse da empresa e das pessoas afetadas
em apurar incidentes de segurança (art. 7º, IX). Se o relato tiver dados pessoais sensíveis, o tratamento se apoia no
cumprimento de obrigação legal (art. 11, II, "a").

## 3. O que coletamos e o que não coletamos

Coletamos só o que você escreve ou escolhe no formulário: o tipo de denunciante (colaborador, parceiro ou terceiro), a
categoria, o relato, quando aconteceu, os tipos de dado envolvidos e, se você quiser, onde aconteceu, os sistemas
afetados, como você soube, as evidências e o nome e a função das pessoas envolvidas.
Depois do envio, também guardamos as mensagens trocadas no acompanhamento.

Não coletamos:

- nenhum cadastro, nome, e-mail ou telefone, a não ser que você decida se identificar;
- o seu endereço IP: o canal remove essa informação antes de ela chegar ao sistema;
- cookies: o portal não usa cookies, nem os nossos nem os de terceiros;
- dados de navegação: não há analytics, ferramentas de terceiros, fontes ou scripts externos.

Para acompanhar a denúncia, você recebe um protocolo e uma chave. Guardamos só uma forma embaralhada da chave (um resumo
que não pode ser revertido), então ninguém da empresa consegue ver ou recuperar a sua chave.

## 4. Como protegemos

O relato, as mensagens e os anexos são cifrados antes de serem guardados, cada denúncia com uma
chave própria. As chaves ficam num cofre separado do banco de dados. Quem tem acesso ao banco sem passar pelo sistema vê
só dados ilegíveis.

## 5. Quem pode ler

Só pessoas da equipe de apuração, com acesso pessoal e segundo fator de autenticação:

- quem foi designado para tratar a denúncia;
- a gestão de compliance, que distribui e acompanha as denúncias;
- o encarregado pelo tratamento de dados (DPO), só para leitura.

Quem tem conflito de interesse com uma denúncia fica impedido de acessá-la. Cada leitura fica registrada. Para você, a
equipe aparece só como "Equipe de apuração".

Podemos compartilhar informações da denúncia com autoridades públicas apenas quando a lei exigir ou por ordem judicial.

## 6. Por quanto tempo guardamos

A denúncia fica guardada enquanto está em apuração. Depois de encerrada, o prazo depende do desfecho, contado a partir do
encerramento:

- denúncia considerada inválida: {retentionDays.invalid} dias;
- denúncia improcedente: {retentionDays.unsubstantiated} dias;
- denúncia procedente ou parcialmente procedente: {retentionDays.substantiated} dias.

Esses prazos são definidos pelo encarregado e podem mudar. Uma mudança vale só para as denúncias encerradas depois dela.

Ao fim do prazo, a denúncia é apagada de forma definitiva: as chaves que permitem ler o relato, as mensagens, os anexos e
a identidade são destruídas, e o conteúdo fica ilegível para sempre. Guardamos só dados estatísticos, sem conteúdo:
categoria, tipo de denunciante, datas, status e desfecho.

Quando houver obrigação legal ou processo em andamento, o apagamento pode ser suspenso enquanto durar a obrigação (LGPD,
art. 16).

## 7. Cópias de segurança

O sistema mantém cópias de segurança cifradas por tempo indeterminado, para recuperação em caso de desastre. O apagamento
descrito acima não alcança essas cópias. Elas não são usadas no dia a dia e só são restauradas para recuperar o sistema.

## 8. Registro das ações (trilha de auditoria)

Registramos as ações feitas no canal, como o envio, as consultas, as mensagens e cada leitura pela equipe, com a data e a
hora exatas. O registro das suas ações não guarda o seu IP nem o conteúdo do que você escreveu. Esse registro não pode ser
alterado, só pode ser lido por quem audita o sistema e é apagado 5 anos depois de cada ação.

A equipe vê a data e a hora exatas das mensagens. No acompanhamento, você vê só as datas.

## 9. Se você quiser se identificar

Identificar-se é opcional e funciona assim: se você decidir se identificar, a sua
identidade é guardada separada do relato, com uma
chave própria, num serviço à parte. A equipe trabalha na denúncia sem ver quem você é. A identidade só é revelada quando
uma pessoa justifica a necessidade e outra pessoa aprova, e isso fica registrado.

## 10. Pessoas citadas no relato

O relato pode citar outras pessoas. Os dados delas recebem as mesmas proteções e são usados só na apuração. Os direitos
dessas pessoas podem ser limitados enquanto isso for necessário para proteger a apuração e quem denunciou.

## 11. Seus direitos

A LGPD garante a você, entre outros, os direitos de confirmar se tratamos dados seus, acessar, corrigir, pedir a
eliminação de dados desnecessários e saber com quem eles são compartilhados (art. 18).

Como o canal não sabe quem você é, não conseguimos localizar uma denúncia a partir de um nome ou de um e-mail. O caminho
para pedir algo sobre a sua denúncia, sem se identificar, é o acompanhamento: consulte com o protocolo e a chave e envie
uma mensagem à equipe. Se você perder a chave, não há como recuperá-la.

Você também pode falar com o encarregado pelo contato abaixo. Lembre que, ao escrever de um e-mail ou telefone pessoal,
você pode se identificar.

## 12. Controlador e encarregado

- Controlador: {organization.controllerName}, CNPJ {organization.controllerDocument}, {organization.controllerAddress}.
- Encarregado pelo tratamento de dados (DPO): {organization.dpoName}.
- Contato do encarregado: {organization.dpoContact}.

Você também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD).

## 13. Mudanças neste aviso

Quando este aviso mudar, a versão e a data no topo da página mudam junto.
