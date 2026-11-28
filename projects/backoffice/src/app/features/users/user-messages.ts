/** Textos das recusas e dos sucessos da tela da equipe (contracts/users-screens.md). */

const reports = (n: number) => (n === 1 ? '1 denúncia atribuída' : `${n} denúncias atribuídas`);

export const USER_MESSAGES = {
  lastActiveAdmin:
    'O sistema precisa ter ao menos um administrador ativo. Cadastre ou reative outro administrador antes.',
  assignedOnDisable: (n: number) =>
    `Essa pessoa tem ${reports(n)}. Peça ao gestor de compliance para reatribuí-las antes de desativar.`,
  assignedOnRemoveAnalyst: (n: number) =>
    `Essa pessoa tem ${reports(n)}. Peça ao gestor de compliance para reatribuí-las antes de tirar o perfil de Analista.`,
  emailTaken: 'Já existe uma pessoa da equipe com este e-mail.',
  notFound: 'Essa pessoa não foi encontrada. A lista foi atualizada.',
  ownRoles: 'Seus perfis só podem ser alterados por outro administrador.',
  created: 'Pessoa cadastrada.',
  renamed: 'Nome atualizado.',
  rolesChanged: 'Perfis atualizados.',
  blocked: (name: string) => `${name} foi bloqueada.`,
  disabled: (name: string) => `${name} foi desativada.`,
  reactivated: (name: string) => `${name} foi reativada.`,
  mfaReset: (name: string) => `Segundo fator de ${name} redefinido.`,
  loaded: (n: number) => (n === 1 ? 'Mais 1 pessoa carregada.' : `Mais ${n} pessoas carregadas.`),
} as const;
