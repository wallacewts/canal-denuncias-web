import type { Role } from './users.types';

export interface RoleInfo {
  readonly role: Role;
  readonly label: string;
  readonly description: string;
}

/**
 * Nomes e descrições dos perfis, a partir da matriz do ACL-01 da API (research R6). Só explicam: o que cada perfil pode
 * fazer continua decidido pela API (princípio III). A ordem é a de exibição.
 */
export const ROLES: readonly RoleInfo[] = [
  {
    role: 'ADMIN',
    label: 'Administrador',
    description:
      'Gerencia a equipe, os perfis e as categorias e ajusta os prazos. Sozinho, não lê denúncias.',
  },
  {
    role: 'COMPLIANCE_MANAGER',
    label: 'Gestor de compliance',
    description:
      'Vê todas as denúncias, faz a triagem, atribui e acompanha o tratamento e os indicadores.',
  },
  {
    role: 'ANALYST',
    label: 'Analista',
    description: 'Trata as denúncias atribuídas a ele.',
  },
  {
    role: 'DPO',
    label: 'Encarregado de dados (DPO)',
    description:
      'Lê todas as denúncias, cuida da retenção e da revelação de identidade e vê os indicadores.',
  },
  {
    role: 'AUDITOR',
    label: 'Auditor',
    description: 'Vê a trilha de auditoria e os indicadores.',
  },
];

const LABELS = new Map(ROLES.map((r) => [r.role, r.label]));

/** Nome do perfil em português; um código desconhecido aparece como veio. */
export const roleLabel = (role: string): string => LABELS.get(role as Role) ?? role;

/** Perfis em português, na ordem de exibição. */
export const roleLabels = (roles: readonly string[]): string =>
  ROLES.filter((r) => roles.includes(r.role))
    .map((r) => r.label)
    .concat(roles.filter((r) => !LABELS.has(r as Role)))
    .join(', ');
