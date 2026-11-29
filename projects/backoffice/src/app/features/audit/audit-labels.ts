import type { StatusTone } from '@canal/shared';
import type { ActorType, AuditAction, AuditResourceType, AuditResult } from './audit.types';

/**
 * Rótulos da trilha de auditoria (research R6). `Record` sobre os tipos gerados: o compilador reprova um código novo
 * do catálogo sem texto. A leitura de ação e recurso é por `string`, porque a API pode mandar um código novo antes de
 * o cliente ser regerado; ele cai no texto genérico com o código.
 *
 * As ações ficam num objeto à parte, atribuído ao `Record` (sem a checagem de propriedade a mais dos literais): assim
 * o texto de uma ação nova da API pode entrar antes de o cliente ser regerado, e a falta de texto continua reprovada.
 */
const ACTION_TEXTS = {
  AUTH_SIGNED_IN: 'Entrada no backoffice',
  AUTH_LOGIN_FAILED: 'Entrada recusada',
  AUTH_SIGNED_OUT: 'Saída do backoffice',
  AUTH_MFA_ENROLLED: 'Autenticador cadastrado',
  AUTH_MFA_FAILED: 'Código do autenticador recusado',
  AUTH_RECOVERY_CODE_USED: 'Código de recuperação usado',
  AUTH_PASSWORD_CHANGED: 'Senha trocada',
  AUTH_PASSWORD_CHANGE_FAILED: 'Troca de senha recusada',
  AUTH_SESSION_REVOKED: 'Sessões encerradas',
  USER_CREATED: 'Pessoa cadastrada',
  USER_UPDATED: 'Dados da pessoa alterados',
  USER_STATUS_CHANGED: 'Situação da pessoa alterada',
  USER_ROLES_CHANGED: 'Perfis da pessoa alterados',
  USER_MFA_RESET: 'Segundo fator redefinido',
  ACCESS_DENIED: 'Acesso negado',
  CATEGORY_CREATED: 'Categoria criada',
  CATEGORY_UPDATED: 'Categoria alterada',
  SETTING_UPDATED: 'Parâmetro alterado',
  REPORT_CREATED: 'Denúncia enviada',
  REPORT_LIST_VIEWED: 'Caixa de denúncias consultada',
  REPORT_VIEWED: 'Denúncia visualizada',
  REPORT_STATUS_CHANGED: 'Status da denúncia alterado',
  REPORT_PRIORITY_CHANGED: 'Prioridade da denúncia alterada',
  REPORT_ASSIGNED: 'Responsável definido',
  REPORT_UNASSIGNED: 'Responsável retirado',
  REPORT_ACCESS_BLOCKED: 'Acesso à denúncia bloqueado',
  REPORT_ACCESS_UNBLOCKED: 'Acesso à denúncia desbloqueado',
  REPORT_ACCESS_BLOCKS_VIEWED: 'Bloqueios de acesso consultados',
  INTERNAL_NOTE_CREATED: 'Nota interna criada',
  INTERNAL_NOTES_VIEWED: 'Notas internas consultadas',
  REPORTER_ACCESS_GRANTED: 'Acesso do denunciante aberto',
  REPORTER_ACCESS_DENIED: 'Acesso do denunciante recusado',
  REPORTER_REPORT_VIEWED: 'Andamento consultado pelo denunciante',
  MESSAGE_SENT: 'Mensagem enviada',
  MESSAGES_VIEWED: 'Mensagens consultadas',
  ATTACHMENT_UPLOADED: 'Anexo enviado',
  ATTACHMENT_REJECTED: 'Anexo recusado',
  ATTACHMENT_DOWNLOADED: 'Anexo baixado',
  ATTACHMENT_INTEGRITY_FAILED: 'Falha de integridade do anexo',
  ATTACHMENTS_VIEWED: 'Anexos consultados',
  IDENTITY_REVEAL_REQUESTED: 'Revelação de identidade pedida',
  IDENTITY_REVEAL_APPROVED: 'Revelação de identidade aprovada',
  IDENTITY_REVEAL_REJECTED: 'Revelação de identidade recusada',
  IDENTITY_REVEALED: 'Identidade revelada',
  IDENTITY_SEALED: 'Identidade guardada no cofre',
  IDENTITY_DECRYPTED: 'Identidade decifrada',
  IDENTITY_REVEAL_REQUESTS_VIEWED: 'Pedidos de revelação consultados',
  LEGAL_HOLD_CHANGED: 'Retenção legal alterada',
  LEGAL_HOLD_VIEWED: 'Retenção legal consultada',
  REPORT_SHREDDED: 'Denúncia expurgada',
  RETENTION_RUN: 'Rotina de retenção executada',
  RETENTION_CLEANUP_RUN: 'Limpeza auxiliar da retenção executada',
  KEYS_REWRAPPED: 'Lote de chaves recifrado',
  KEYS_REWRAP_RUN: 'Rotina de recifragem de chaves executada',
  AUDIT_LOG_VIEWED: 'Trilha de auditoria consultada',
  AUDIT_CHAIN_VERIFIED: 'Integridade da trilha verificada',
  AUDIT_LOG_PURGED: 'Registros antigos da trilha expurgados',
  REPORTING_VIEWED: 'Relatórios consultados',
  REPORTING_EXPORTED: 'Relatório exportado',
};

export const ACTION_LABELS: Record<AuditAction, string> = ACTION_TEXTS;

export const RESOURCE_TYPE_LABELS: Record<AuditResourceType, string> = {
  user: 'Pessoa da equipe',
  session: 'Sessão',
  category: 'Categoria',
  setting: 'Parâmetro',
  report: 'Denúncia',
  message: 'Mensagem',
  attachment: 'Anexo',
  identity: 'Identidade do denunciante',
  internal_note: 'Nota interna',
  kek: 'Chave de cifragem',
  audit_log: 'Trilha de auditoria',
  reporting: 'Relatórios',
  system: 'Sistema',
};

export const ACTOR_TYPE_LABELS: Record<ActorType, string> = {
  STAFF: 'Equipe',
  REPORTER: 'Denunciante',
  SYSTEM: 'Sistema',
};

export const RESULT_LABELS: Record<AuditResult, string> = {
  SUCCESS: 'Sucesso',
  DENIED: 'Negado',
  FAILURE: 'Falha',
};

export const RESULT_TONES: Record<AuditResult, StatusTone> = {
  SUCCESS: 'success',
  DENIED: 'warning',
  FAILURE: 'danger',
};

const ACTION_BY_CODE: Partial<Record<string, string>> = ACTION_LABELS;
const RESOURCE_BY_CODE: Partial<Record<string, string>> = RESOURCE_TYPE_LABELS;

export const actionLabel = (code: string): string =>
  ACTION_BY_CODE[code] ?? `Ação não reconhecida (${code})`;

export const resourceTypeLabel = (code: string): string =>
  RESOURCE_BY_CODE[code] ?? `Recurso não reconhecido (${code})`;

const byLabel = <T extends string>(labels: Record<T, string>): T[] =>
  (Object.keys(labels) as T[]).sort((a, b) => labels[a].localeCompare(labels[b], 'pt-BR'));

/** Opções dos filtros, das chaves dos rótulos, em ordem alfabética do texto. */
export const ACTION_OPTIONS: readonly AuditAction[] = byLabel(ACTION_LABELS);
export const RESOURCE_TYPE_OPTIONS: readonly AuditResourceType[] = byLabel(RESOURCE_TYPE_LABELS);
