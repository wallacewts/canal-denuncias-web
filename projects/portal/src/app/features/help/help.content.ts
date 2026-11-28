/**
 * Perguntas frequentes da ajuda (PINF-03, feature 009). Transcrição de
 * `specs/009-portal-institutional-pages/contracts/help-faq-text.md`: mudou um, mude o outro. Nenhuma resposta cita como
 * fixo um prazo que a empresa configura.
 */

export const HELP_LINK_TARGETS = ['/', '/nova-denuncia', '/consultar', '/privacidade'] as const;
export type HelpLinkTarget = (typeof HELP_LINK_TARGETS)[number];

export type AnswerPart = string | { readonly link: HelpLinkTarget; readonly text: string };
export type AnswerParagraph = readonly AnswerPart[];

export interface FaqItem {
  readonly id: string;
  readonly question: string;
  readonly answer: readonly AnswerParagraph[];
}

/** As cinco perguntas que a PINF-03 exige. */
export const REQUIRED_FAQ_IDS = [
  'depois-do-envio',
  'quanto-tempo',
  'perdi-a-chave',
  'equipe-sabe-quem-sou',
  'responder-a-equipe',
] as const;

const CONSULT = { link: '/consultar', text: 'Consultar uma denúncia' } as const;
const PRIVACY = { link: '/privacidade', text: 'Aviso de privacidade' } as const;

export const HELP_FAQ: readonly FaqItem[] = [
  {
    id: 'depois-do-envio',
    question: 'O que acontece depois que eu envio?',
    answer: [
      [
        'A denúncia chega à equipe de apuração com o status "Recebida". A equipe faz a triagem, designa quem vai ' +
          'apurar e muda o status conforme o andamento: "Em análise", "Aguardando sua resposta" e, no fim, ' +
          '"Concluída" (com o desfecho: procedente, parcialmente procedente ou improcedente) ou "Encerrada".',
      ],
      ['Você acompanha tudo com o protocolo e a chave em ', CONSULT, '.'],
    ],
  },
  {
    id: 'quanto-tempo',
    question: 'Quanto tempo leva?',
    answer: [
      [
        'Depende do caso. A equipe tem prazos internos definidos pela empresa para cada etapa. Consulte a denúncia ' +
          'de vez em quando para ver o status.',
      ],
      [
        'Se a equipe precisar de algo de você, o status muda para "Aguardando sua resposta" e a tela mostra até ' +
          'quando responder.',
      ],
    ],
  },
  {
    id: 'perdi-a-chave',
    question: 'E se eu perder a chave?',
    answer: [
      [
        'Não há como recuperar a chave: o canal não guarda a chave nem sabe quem você é, então ninguém consegue ' +
          'reenviá-la. Sem a chave, você não consegue mais acompanhar aquela denúncia, mas a equipe continua a ' +
          'apuração.',
      ],
      [
        'Se quiser acrescentar algo, ',
        { link: '/nova-denuncia', text: 'faça uma nova denúncia' },
        ' e conte que ela complementa um relato anterior, sem precisar informar o protocolo antigo.',
      ],
    ],
  },
  {
    id: 'equipe-sabe-quem-sou',
    question: 'A equipe sabe quem eu sou?',
    answer: [
      [
        'Não, a não ser que você decida se identificar. O canal não pede cadastro, não registra o seu IP e não usa ' +
          'cookies. Mesmo assim, detalhes do relato podem indicar quem você é: escreva só o necessário para entender ' +
          'o caso.',
      ],
      [
        'Para mais anonimato, use um dispositivo e uma rede pessoais, e não os da empresa. Saiba mais no ',
        PRIVACY,
        '.',
      ],
    ],
  },
  {
    id: 'responder-a-equipe',
    question: 'Como respondo a uma pergunta da equipe?',
    answer: [
      [
        'Quando a equipe faz uma pergunta, o status da denúncia muda para "Aguardando sua resposta". Entre em ',
        CONSULT,
        ' com o protocolo e a chave, leia a mensagem e escreva a resposta no campo de mensagens.',
      ],
      ['O acesso dura 15 minutos; depois disso, consulte de novo.'],
    ],
  },
  {
    id: 'o-que-fica-guardado',
    question: 'O que fica guardado sobre mim?',
    answer: [
      [
        'Só o que você escreve no formulário e nas mensagens, cifrado. A sua chave não fica guardada, só um resumo ' +
          'que não pode ser revertido. Depois do prazo definido para o desfecho, o conteúdo é apagado.',
      ],
      ['Os detalhes estão no ', PRIVACY, '.'],
    ],
  },
  {
    id: 'canal-fora-do-ar',
    question: 'E se o canal estiver fora do ar?',
    answer: [
      [
        'Se aparecer a mensagem de que o canal está indisponível, aguarde e tente de novo mais tarde. Durante o ' +
          'envio, o que você já preencheu continua na tela enquanto ela estiver aberta: não feche nem recarregue a ' +
          'página.',
      ],
      ['O rascunho é apagado depois de 30 minutos sem uso, por segurança.'],
    ],
  },
];
