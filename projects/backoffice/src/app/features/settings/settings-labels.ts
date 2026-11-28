import type { Setting } from './settings.types';

/**
 * Nomes e ajudas dos parâmetros em português (a API devolve só a chave). Parcial de propósito: uma chave nova da API
 * aparece pela própria chave, sem ajuda, até ganhar texto aqui. Não guarda unidade, limite nem quem edita.
 */
const SETTING_LABELS: Readonly<Record<string, { readonly name: string; readonly help: string }>> = {
  'sla.triageHours': {
    name: 'Prazo de triagem',
    help: 'Tempo para uma denúncia recebida entrar em triagem.',
  },
  'sla.investigationDays': {
    name: 'Prazo de apuração',
    help: 'Tempo para concluir a apuração depois da triagem.',
  },
  'reporter.replyDeadlineDays': {
    name: 'Prazo de resposta do denunciante',
    help: 'Tempo que o denunciante tem para responder quando a equipe pede.',
  },
  'identityReveal.windowMinutes': {
    name: 'Janela de revelação de identidade',
    help: 'Por quanto tempo uma revelação de identidade aprovada fica disponível.',
  },
  'retention.invalidDays': {
    name: 'Retenção de denúncias inválidas',
    help: 'Tempo, depois do encerramento, até o expurgo de denúncias marcadas como inválidas.',
  },
  'retention.unsubstantiatedDays': {
    name: 'Retenção de denúncias improcedentes',
    help: 'Tempo, depois do encerramento, até o expurgo de denúncias concluídas como improcedentes.',
  },
  'attachments.reporterMaxFiles': {
    name: 'Anexos por denúncia',
    help: 'Quantos arquivos o denunciante pode anexar a uma denúncia.',
  },
  'retention.substantiatedDays': {
    name: 'Retenção de denúncias procedentes',
    help: 'Tempo, depois do encerramento, até o expurgo de denúncias procedentes ou parcialmente procedentes.',
  },
};

const UNITS: Readonly<Record<string, readonly [string, string]>> = {
  HOURS: ['hora', 'horas'],
  DAYS: ['dia', 'dias'],
  MINUTES: ['minuto', 'minutos'],
  COUNT: ['arquivo', 'arquivos'],
};

const NUMBER = new Intl.NumberFormat('pt-BR');

export const settingName = (key: string): string => SETTING_LABELS[key]?.name ?? key;
export const settingHelp = (key: string): string | null => SETTING_LABELS[key]?.help ?? null;

/** Unidade por extenso; unidade desconhecida aparece como veio. */
export function unitLabel(unit: string, value: number): string {
  const forms = UNITS[unit];
  if (!forms) return unit;
  return value === 1 ? forms[0] : forms[1];
}

export const formatNumber = (value: number): string => NUMBER.format(value);

/** "de 1 a 720 horas", com os limites devolvidos pela API. */
export const rangeLabel = (s: Pick<Setting, 'min' | 'max' | 'unit'>): string =>
  `de ${formatNumber(s.min)} a ${formatNumber(s.max)} ${unitLabel(s.unit, s.max)}`;

/**
 * Grupo da tela (só visual): `retention.*` na seção Retenção, `attachments.*` em Anexos do denunciante (feature 013 da
 * API) e o resto em Prazos de atendimento. Quem edita continua vindo do `editable`.
 */
export function settingGroup(key: string): 'retention' | 'attachments' | 'service' {
  if (key.startsWith('retention.')) return 'retention';
  if (key.startsWith('attachments.')) return 'attachments';
  return 'service';
}

/** Contador de caracteres do design system ("120 de 200 caracteres"). */
export const counterText = (length: number, max: number): string =>
  `${formatNumber(length)} de ${formatNumber(max)} caracteres`;

export const tooLongMessage = (max: number): string =>
  `Use no máximo ${formatNumber(max)} caracteres.`;
