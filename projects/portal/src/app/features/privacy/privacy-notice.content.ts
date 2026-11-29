/**
 * Conteúdo do aviso de privacidade (PINF-02, feature 009). Transcrição de
 * `specs/009-portal-institutional-pages/contracts/privacy-notice-text.md`: mudou um, mude o outro na mesma mudança.
 *
 * O texto foi considerado validado pelo DPO (informado pelo usuário em 28/11/2026; registro em
 * `docs/validacoes/aviso-de-privacidade.md`). Dados da empresa e prazos de retenção não são texto do DPO: um campo
 * `null` aparece na tela como "[a preencher: …]" e fica listado por `pendingFields()`. Como preencher: quickstart da
 * feature 009. Nunca invente um valor como se fosse real.
 *
 * Feature 013 (decisão do usuário): os dados da empresa são de DEMONSTRAÇÃO, claramente fictícios, e precisam ser
 * trocados pelos reais antes de produção. Os prazos copiam os valores atuais de `retention.*` na API (180, 365 e 1.825
 * dias); mudou no backoffice, mude aqui.
 */

export type NoticeStatus = 'for-dpo-review' | 'validated';

export interface NoticeOrganization {
  readonly controllerName: string | null;
  readonly controllerDocument: string | null;
  readonly controllerAddress: string | null;
  readonly dpoName: string | null;
  readonly dpoContact: string | null;
}

export interface NoticeRetentionDays {
  readonly invalid: number | null;
  readonly unsubstantiated: number | null;
  readonly substantiated: number | null;
}

export type OrganizationField = keyof NoticeOrganization;
export type RetentionField = keyof NoticeRetentionDays;

export type FieldRef =
  { readonly organization: OrganizationField } | { readonly retention: RetentionField };
export type TextPart = string | FieldRef;

export type NoticeBlock =
  | { readonly kind: 'paragraph'; readonly parts: readonly TextPart[] }
  | { readonly kind: 'list'; readonly items: readonly (readonly TextPart[])[] };

export interface NoticeSection {
  readonly id: string;
  readonly title: string;
  readonly blocks: readonly NoticeBlock[];
}

export interface PrivacyNoticeData {
  readonly version: string;
  /** ISO `yyyy-MM-dd`; exibida com `portalDate`. */
  readonly date: string;
  readonly status: NoticeStatus;
  readonly organization: NoticeOrganization;
  readonly retentionDays: NoticeRetentionDays;
  readonly intro: readonly TextPart[];
  readonly sections: readonly NoticeSection[];
}

export const ORGANIZATION_LABELS: Record<OrganizationField, string> = {
  controllerName: 'nome do controlador',
  controllerDocument: 'CNPJ do controlador',
  controllerAddress: 'endereço do controlador',
  dpoName: 'nome do encarregado',
  dpoContact: 'contato do encarregado',
};

export const RETENTION_LABELS: Record<RetentionField, string> = {
  invalid: 'prazo para denúncia inválida',
  unsubstantiated: 'prazo para denúncia improcedente',
  substantiated: 'prazo para denúncia procedente',
};

/** Seções obrigatórias, na ordem de FR-001 da spec da feature 009. */
export const REQUIRED_SECTION_IDS = [
  'para-que-usamos',
  'base-legal',
  'o-que-coletamos',
  'como-protegemos',
  'quem-pode-ler',
  'por-quanto-tempo',
  'copias-de-seguranca',
  'trilha-de-auditoria',
  'identificacao',
  'pessoas-citadas',
  'seus-direitos',
  'controlador-e-encarregado',
  'mudancas',
] as const;

export const RETENTION_MIN_DAYS = 30;
export const RETENTION_MAX_DAYS = 3650;

export interface ResolvedPart {
  readonly text: string;
  readonly placeholder: boolean;
}

const daysText = (days: number): string => `${days.toLocaleString('pt-BR')} dias`;

/** Texto de um trecho: o próprio texto, o valor do campo ou o espaço reservado visível. */
export function resolvePart(part: TextPart, data: PrivacyNoticeData): ResolvedPart {
  if (typeof part === 'string') return { text: part, placeholder: false };
  if ('organization' in part) {
    const value = data.organization[part.organization];
    return value === null
      ? { text: `[a preencher: ${ORGANIZATION_LABELS[part.organization]}]`, placeholder: true }
      : { text: value, placeholder: false };
  }
  const days = data.retentionDays[part.retention];
  return days === null
    ? { text: `[a preencher: ${RETENTION_LABELS[part.retention]}]`, placeholder: true }
    : { text: daysText(days), placeholder: false };
}

/** Rótulos dos dados que a empresa ainda precisa informar (pendência, não erro). */
export function pendingFields(data: PrivacyNoticeData): string[] {
  const organization = (Object.keys(ORGANIZATION_LABELS) as OrganizationField[])
    .filter((field) => data.organization[field] === null)
    .map((field) => ORGANIZATION_LABELS[field]);
  const retention = (Object.keys(RETENTION_LABELS) as RetentionField[])
    .filter((field) => data.retentionDays[field] === null)
    .map((field) => RETENTION_LABELS[field]);
  return [...organization, ...retention];
}

/**
 * Problemas que impedem publicar o aviso: versão ou data vazias, data inválida, prazo fora de 30 a 3.650 dias ou seção
 * obrigatória faltando ou fora de ordem. Campos ainda `null` não são problema (ver `pendingFields`).
 */
export function validatePrivacyNotice(data: PrivacyNoticeData): string[] {
  const problems: string[] = [];
  if (data.version.trim() === '') problems.push('versão vazia');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data.date) || Number.isNaN(Date.parse(data.date))) {
    problems.push('data inválida');
  }
  for (const field of Object.keys(RETENTION_LABELS) as RetentionField[]) {
    const days = data.retentionDays[field];
    if (
      days !== null &&
      (!Number.isInteger(days) || days < RETENTION_MIN_DAYS || days > RETENTION_MAX_DAYS)
    ) {
      problems.push(
        `${RETENTION_LABELS[field]} fora de ${RETENTION_MIN_DAYS} a ${RETENTION_MAX_DAYS} dias`,
      );
    }
  }
  const ids = data.sections.map((section) => section.id);
  if (ids.join() !== REQUIRED_SECTION_IDS.join())
    problems.push('seções obrigatórias faltando ou fora de ordem');
  return problems;
}

const p = (...parts: TextPart[]): NoticeBlock => ({ kind: 'paragraph', parts });
const list = (...items: (string | TextPart[])[]): NoticeBlock => ({
  kind: 'list',
  items: items.map((item) => (typeof item === 'string' ? [item] : item)),
});

export const PRIVACY_NOTICE: PrivacyNoticeData = {
  version: '1.0',
  date: '2026-11-28',
  status: 'validated',
  // Dados de demonstração (feature 013): fictícios, trocar pelos reais antes de produção.
  organization: {
    controllerName: 'Empresa Exemplo Ltda.',
    controllerDocument: '00.000.000/0001-00',
    controllerAddress: 'Rua Exemplo, 100, Centro, São Paulo/SP, CEP 00000-000',
    dpoName: 'Encarregado Exemplo',
    dpoContact: 'dpo@exemplo.com.br',
  },
  // Valores atuais da API: retention.invalidDays, retention.unsubstantiatedDays e retention.substantiatedDays.
  retentionDays: {
    invalid: 180,
    unsubstantiated: 365,
    substantiated: 1825,
  },
  intro: [
    'Este aviso explica o que acontece com as informações que você envia pelo Canal de Denúncias. O canal foi feito ' +
      'para que você possa relatar sem se identificar.',
  ],
  sections: [
    {
      id: 'para-que-usamos',
      title: 'Para que usamos os dados',
      blocks: [
        p(
          'Usamos as informações do relato só para receber, apurar e responder ao incidente relatado: vazamento de ' +
            'dados, prática inadequada de segurança ou atividade suspeita. Elas não são usadas para nenhuma outra ' +
            'finalidade, como avaliação de desempenho, marketing ou identificação de quem denunciou.',
        ),
      ],
    },
    {
      id: 'base-legal',
      title: 'Base legal',
      blocks: [
        p(
          'Tratamos esses dados para cumprir obrigações da Lei Geral de Proteção de Dados: manter a segurança dos ' +
            'dados pessoais e tratar incidentes (LGPD, art. 7º, II, com os arts. 46 a 49) e pelo legítimo interesse ' +
            'da empresa e das pessoas afetadas em apurar incidentes de segurança (art. 7º, IX). Se o relato tiver ' +
            'dados pessoais sensíveis, o tratamento se apoia no cumprimento de obrigação legal (art. 11, II, "a").',
        ),
      ],
    },
    {
      id: 'o-que-coletamos',
      title: 'O que coletamos e o que não coletamos',
      blocks: [
        p(
          'Coletamos só o que você escreve ou escolhe no formulário: o tipo de denunciante (colaborador, parceiro ou ' +
            'terceiro), a categoria, o relato, quando aconteceu, os tipos de dado envolvidos e, se você quiser, onde ' +
            'aconteceu, os sistemas afetados, como você soube, as evidências e o nome e a função das pessoas ' +
            'envolvidas. Depois do envio, também guardamos as mensagens trocadas no acompanhamento.',
        ),
        p('Não coletamos:'),
        list(
          'nenhum cadastro, nome, e-mail ou telefone, a não ser que você decida se identificar;',
          'o seu endereço IP: o canal remove essa informação antes de ela chegar ao sistema;',
          'cookies: o portal não usa cookies, nem os nossos nem os de terceiros;',
          'dados de navegação: não há analytics, ferramentas de terceiros, fontes ou scripts externos.',
        ),
        p(
          'Para acompanhar a denúncia, você recebe um protocolo e uma chave. Guardamos só uma forma embaralhada da ' +
            'chave (um resumo que não pode ser revertido), então ninguém da empresa consegue ver ou recuperar a sua ' +
            'chave.',
        ),
      ],
    },
    {
      id: 'como-protegemos',
      title: 'Como protegemos',
      blocks: [
        p(
          'O relato, as mensagens e os anexos (quando disponíveis) são cifrados antes de serem guardados, cada ' +
            'denúncia com uma chave própria. As chaves ficam num cofre separado do banco de dados. Quem tem acesso ao ' +
            'banco sem passar pelo sistema vê só dados ilegíveis.',
        ),
      ],
    },
    {
      id: 'quem-pode-ler',
      title: 'Quem pode ler',
      blocks: [
        p('Só pessoas da equipe de apuração, com acesso pessoal e segundo fator de autenticação:'),
        list(
          'quem foi designado para tratar a denúncia;',
          'a gestão de compliance, que distribui e acompanha as denúncias;',
          'o encarregado pelo tratamento de dados (DPO), só para leitura.',
        ),
        p(
          'Quem tem conflito de interesse com uma denúncia fica impedido de acessá-la. Cada leitura fica registrada. ' +
            'Para você, a equipe aparece só como "Equipe de apuração".',
        ),
        p(
          'Podemos compartilhar informações da denúncia com autoridades públicas apenas quando a lei exigir ou por ' +
            'ordem judicial.',
        ),
      ],
    },
    {
      id: 'por-quanto-tempo',
      title: 'Por quanto tempo guardamos',
      blocks: [
        p(
          'A denúncia fica guardada enquanto está em apuração. Depois de encerrada, o prazo depende do desfecho, ' +
            'contado a partir do encerramento:',
        ),
        list(
          ['denúncia considerada inválida: ', { retention: 'invalid' }, ';'],
          ['denúncia improcedente: ', { retention: 'unsubstantiated' }, ';'],
          ['denúncia procedente ou parcialmente procedente: ', { retention: 'substantiated' }, '.'],
        ),
        p(
          'Esses prazos são definidos pelo encarregado e podem mudar. Uma mudança vale só para as denúncias ' +
            'encerradas depois dela.',
        ),
        p(
          'Ao fim do prazo, a denúncia é apagada de forma definitiva: as chaves que permitem ler o relato, as ' +
            'mensagens, os anexos e a identidade são destruídas, e o conteúdo fica ilegível para sempre. Guardamos só ' +
            'dados estatísticos, sem conteúdo: categoria, tipo de denunciante, datas, status e desfecho.',
        ),
        p(
          'Quando houver obrigação legal ou processo em andamento, o apagamento pode ser suspenso enquanto durar a ' +
            'obrigação (LGPD, art. 16).',
        ),
      ],
    },
    {
      id: 'copias-de-seguranca',
      title: 'Cópias de segurança',
      blocks: [
        p(
          'O sistema mantém cópias de segurança cifradas por tempo indeterminado, para recuperação em caso de ' +
            'desastre. O apagamento descrito acima não alcança essas cópias. Elas não são usadas no dia a dia e só são ' +
            'restauradas para recuperar o sistema.',
        ),
      ],
    },
    {
      id: 'trilha-de-auditoria',
      title: 'Registro das ações (trilha de auditoria)',
      blocks: [
        p(
          'Registramos as ações feitas no canal, como o envio, as consultas, as mensagens e cada leitura pela equipe, ' +
            'com a data e a hora exatas. O registro das suas ações não guarda o seu IP nem o conteúdo do que você ' +
            'escreveu. Esse registro não pode ser alterado, só pode ser lido por quem audita o sistema e é apagado 5 ' +
            'anos depois de cada ação.',
        ),
        p(
          'A equipe vê a data e a hora exatas das mensagens. No acompanhamento, você vê só as datas.',
        ),
      ],
    },
    {
      id: 'identificacao',
      title: 'Se você quiser se identificar',
      blocks: [
        p(
          'Identificar-se é opcional e, quando disponível no formulário, funciona assim: se você decidir se ' +
            'identificar, a sua identidade é guardada separada do relato, com uma chave própria, num serviço à parte. ' +
            'A equipe trabalha na denúncia sem ver quem você é. A identidade só é revelada quando uma pessoa justifica ' +
            'a necessidade e outra pessoa aprova, e isso fica registrado.',
        ),
      ],
    },
    {
      id: 'pessoas-citadas',
      title: 'Pessoas citadas no relato',
      blocks: [
        p(
          'O relato pode citar outras pessoas. Os dados delas recebem as mesmas proteções e são usados só na ' +
            'apuração. Os direitos dessas pessoas podem ser limitados enquanto isso for necessário para proteger a ' +
            'apuração e quem denunciou.',
        ),
      ],
    },
    {
      id: 'seus-direitos',
      title: 'Seus direitos',
      blocks: [
        p(
          'A LGPD garante a você, entre outros, os direitos de confirmar se tratamos dados seus, acessar, corrigir, ' +
            'pedir a eliminação de dados desnecessários e saber com quem eles são compartilhados (art. 18).',
        ),
        p(
          'Como o canal não sabe quem você é, não conseguimos localizar uma denúncia a partir de um nome ou de um ' +
            'e-mail. O caminho para pedir algo sobre a sua denúncia, sem se identificar, é o acompanhamento: consulte ' +
            'com o protocolo e a chave e envie uma mensagem à equipe. Se você perder a chave, não há como recuperá-la.',
        ),
        p(
          'Você também pode falar com o encarregado pelo contato abaixo. Lembre que, ao escrever de um e-mail ou ' +
            'telefone pessoal, você pode se identificar.',
        ),
      ],
    },
    {
      id: 'controlador-e-encarregado',
      title: 'Controlador e encarregado',
      blocks: [
        list(
          [
            'Controlador: ',
            { organization: 'controllerName' },
            ', CNPJ ',
            { organization: 'controllerDocument' },
            ', ',
            { organization: 'controllerAddress' },
            '.',
          ],
          ['Encarregado pelo tratamento de dados (DPO): ', { organization: 'dpoName' }, '.'],
          ['Contato do encarregado: ', { organization: 'dpoContact' }, '.'],
        ),
        p('Você também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD).'),
      ],
    },
    {
      id: 'mudancas',
      title: 'Mudanças neste aviso',
      blocks: [p('Quando este aviso mudar, a versão e a data no topo da página mudam junto.')],
    },
  ],
};
