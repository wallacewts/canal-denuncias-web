import { formatAppDate } from '@canal/shared';

/** Uma chave da `metadata`: folha com `text` ou objeto aninhado com `children`. */
export interface MetadataEntry {
  readonly key: string;
  readonly label: string;
  readonly text: string | null;
  readonly children: readonly MetadataEntry[];
}

/**
 * Rótulos das chaves que os formatos de metadata da API usam (`audit-metadata.schemas.ts`). Mapa parcial: chave nova
 * aparece como veio. Os valores não são traduzidos (a mesma chave significa coisas diferentes por ação).
 */
export const METADATA_KEY_LABELS: Readonly<Partial<Record<string, string>>> = {
  action: 'Ação',
  active: 'Ativa',
  actorUserId: 'Pessoa da equipe',
  after: 'Depois',
  anchorAuditId: 'Registro-âncora',
  anchored: 'Com âncora',
  assignedToId: 'Responsável',
  assignedToMe: 'Atribuídas a mim',
  attempt: 'Tentativa',
  batch: 'Lote',
  batches: 'Lotes',
  before: 'Antes',
  categoryId: 'Categoria',
  checked: 'Registros verificados',
  code: 'Permissão',
  codes: 'Permissões que bastariam',
  count: 'Quantidade',
  failed: 'Falhas',
  fields: 'Campos alterados',
  filters: 'Filtros',
  firstBrokenId: 'Primeiro registro divergente',
  forced: 'Forçado',
  from: 'De',
  key: 'Parâmetro',
  latestVersion: 'Versão mais recente',
  locked: 'Bloqueou',
  marked: 'Marcadas como lidas',
  messageId: 'Mensagem',
  method: 'Método',
  mimeType: 'Tipo do arquivo',
  ok: 'Íntegra',
  outcome: 'Resultado da apuração',
  overdue: 'Vencidas',
  partition: 'Partição',
  policy: 'Política',
  ability: 'Habilidade',
  priority: 'Prioridade',
  purgedThrough: 'Expurgado até',
  reason: 'Motivo',
  replaced: 'Substituiu o anterior',
  reportId: 'Denúncia',
  required: 'Perfil exigido',
  resourceId: 'Identificador do recurso',
  resourceType: 'Tipo de recurso',
  rewrapped: 'Recifradas',
  roles: 'Perfis',
  rowsRemoved: 'Registros removidos',
  scope: 'Abrangência',
  self: 'Autodeclarado',
  sizeBytes: 'Tamanho (bytes)',
  skipped: 'Ignoradas',
  status: 'Status',
  to: 'Para',
  userId: 'Pessoa',
};

const ISO_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;
const EMPTY = 'Vazio';

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function textOf(value: unknown): string {
  if (value === null || value === undefined) return EMPTY;
  if (typeof value === 'boolean') return value ? 'Sim' : 'Não';
  if (typeof value === 'string' && ISO_DATE_TIME.test(value)) {
    return formatAppDate(value, 'dd/MM/yyyy HH:mm:ss') || value;
  }
  if (Array.isArray(value)) return value.length === 0 ? EMPTY : value.map(textOf).join(', ');
  if (isPlainObject(value)) return JSON.stringify(value);
  return String(value);
}

function entry(key: string, value: unknown): MetadataEntry {
  const label = METADATA_KEY_LABELS[key] ?? key;
  return isPlainObject(value)
    ? { key, label, text: null, children: Object.entries(value).map(([k, v]) => entry(k, v)) }
    : { key, label, text: textOf(value), children: [] };
}

/** Lista de chave e valor da `metadata` (FR-005). Só texto, para interpolação; nunca HTML. */
export function metadataEntries(metadata: unknown): MetadataEntry[] {
  if (!isPlainObject(metadata)) return [];
  return Object.entries(metadata).map(([key, value]) => entry(key, value));
}
