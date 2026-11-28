import type { StatusTone } from '@canal/shared';
import type { DataType, Outcome, Priority, ReporterType, ReportStatus } from './reports.types';

/**
 * Rótulos das denúncias para a equipe (research R7). `Record` por enum: o compilador reprova um valor novo do contrato
 * sem rótulo. Só traduzem o que a API envia; nenhuma regra de transição ou prazo.
 */
export const STATUS_LABELS: Record<ReportStatus, string> = {
  RECEIVED: 'Recebida',
  IN_TRIAGE: 'Em triagem',
  UNDER_INVESTIGATION: 'Em apuração',
  AWAITING_REPORTER: 'Aguardando o denunciante',
  CONCLUDED: 'Concluída',
  INVALID: 'Inválida',
  ARCHIVED: 'Arquivada',
};

export const PRIORITY_LABELS: Record<Priority, string> = {
  LOW: 'Baixa',
  MEDIUM: 'Média',
  HIGH: 'Alta',
  CRITICAL: 'Crítica',
};

export const REPORTER_TYPE_LABELS: Record<ReporterType, string> = {
  EMPLOYEE: 'Colaborador',
  PARTNER: 'Parceiro',
  THIRD_PARTY: 'Terceiro',
};

export const OUTCOME_LABELS: Record<Outcome, string> = {
  SUBSTANTIATED: 'Procedente',
  PARTIALLY_SUBSTANTIATED: 'Parcialmente procedente',
  UNSUBSTANTIATED: 'Improcedente',
};

export const DATA_TYPE_LABELS: Record<DataType, string> = {
  PERSONAL: 'Dados pessoais',
  FINANCIAL: 'Dados financeiros',
  CREDENTIALS: 'Credenciais',
  OTHER: 'Outros',
};

/** Valores na ordem de exibição, das mesmas chaves dos rótulos. */
export const REPORT_STATUSES = Object.keys(STATUS_LABELS) as ReportStatus[];
export const PRIORITIES = Object.keys(PRIORITY_LABELS) as Priority[];

const STATUS_TONES: Record<ReportStatus, StatusTone> = {
  RECEIVED: 'info',
  IN_TRIAGE: 'info',
  UNDER_INVESTIGATION: 'info',
  AWAITING_REPORTER: 'warning',
  CONCLUDED: 'success',
  INVALID: 'neutral',
  ARCHIVED: 'neutral',
};

export const statusTone = (status: ReportStatus): StatusTone => STATUS_TONES[status];

export const NOT_INFORMED = 'Não informado';

const MONTHS = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

/** "Quando aconteceu" do relato (`AAAA-MM-DD` ou `AAAA-MM`), como no portal. */
export function occurredLabel(value: string | undefined): string {
  if (!value) return NOT_INFORMED;
  const [year, month, day] = value.split('-');
  if (day) return `${day}/${month}/${year}`;
  return `${MONTHS[Number(month) - 1]} de ${year}`;
}
