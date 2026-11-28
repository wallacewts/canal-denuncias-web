import type {
  authControllerConfirmEnrollment,
  authControllerEnroll,
  authControllerSignIn,
  meControllerMe,
} from '@canal/shared/api/admin/auth';
import type { ApiBody } from '@canal/shared/api/admin';

/**
 * Modelo das respostas de autenticação, derivado do cliente gerado de `openapi/admin.json` (AUTH-01 a AUTH-05,
 * USERS-07): nenhum formato de resposta é escrito à mão. A tela usa horários como `Date`, por isso cada resposta passa
 * pela validação em tempo de execução abaixo (R10), com as chaves exatas do contrato: uma resposta inesperada vira
 * erro, nunca dado na tela. Nenhum token aparece aqui: a sessão é só o cookie HttpOnly da API (D53).
 */
type StepBody = ApiBody<typeof authControllerSignIn>;
type MeBody = ApiBody<typeof meControllerMe>;
type EnrollBody = ApiBody<typeof authControllerEnroll>;
type ConfirmationBody = ApiBody<typeof authControllerConfirmEnrollment>;
type ExpiryKeys = 'idleExpiresAt' | 'absoluteExpiresAt';

export type NextStep = StepBody['nextStep'];
export type PendingStep = Exclude<NextStep, 'DONE'>;
export type Role = MeBody['roles'][number];

const NEXT_STEPS = [
  'MFA_REQUIRED',
  'MFA_ENROLLMENT_REQUIRED',
  'PASSWORD_CHANGE_REQUIRED',
  'DONE',
] as const satisfies readonly NextStep[];
const ROLES = [
  'ADMIN',
  'COMPLIANCE_MANAGER',
  'ANALYST',
  'DPO',
  'AUDITOR',
] as const satisfies readonly Role[];

/** Código de permissão `recurso.ação` (USERS-07). Lido como texto: uma permissão nova da API não quebra a tela. */
const ABILITY = /^[a-z][a-z-]*\.[a-z][a-z-]*$/;
const PNG_DATA_URI = /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/;

export interface SessionExpiry {
  readonly idleExpiresAt: Date;
  readonly absoluteExpiresAt: Date;
}

/** Resposta do login, do desafio e da troca de senha: próxima etapa e horários de expiração. */
export type StepResponse = Readonly<Omit<StepBody, ExpiryKeys>> & SessionExpiry;

/** Resposta de `GET /api/admin/v1/me`. `roles` só para exibição; menu e rotas usam `abilities`. */
export type CurrentUser = Readonly<
  Omit<MeBody, ExpiryKeys | 'mfaEnabledAt' | 'roles' | 'abilities'>
> &
  SessionExpiry & {
    readonly mfaEnabledAt: Date | null;
    readonly roles: readonly Role[];
    readonly abilities: readonly string[];
  };

/** Resposta de `POST /auth/mfa/enrollment`. Existe só enquanto a tela de cadastro está aberta. */
export type Enrollment = Readonly<EnrollBody>;

/** Resposta da confirmação do cadastro: os 10 códigos de recuperação, exibidos uma única vez. */
export type EnrollmentConfirmation = Readonly<
  Omit<ConfirmationBody, ExpiryKeys | 'recoveryCodes'>
> &
  SessionExpiry & { readonly recoveryCodes: readonly string[] };

export class InvalidAuthResponseError extends Error {
  constructor() {
    super('Resposta da API fora do formato esperado.');
    this.name = 'InvalidAuthResponseError';
  }
}

type Json = Record<string, unknown>;

function exact(body: unknown, keys: readonly string[]): Json {
  if (typeof body !== 'object' || body === null || Array.isArray(body))
    throw new InvalidAuthResponseError();
  const record = body as Json;
  const actual = Object.keys(record);
  if (actual.length !== keys.length || !keys.every((k) => k in record))
    throw new InvalidAuthResponseError();
  return record;
}

function text(value: unknown): string {
  if (typeof value !== 'string' || value.length === 0) throw new InvalidAuthResponseError();
  return value;
}

function date(value: unknown): Date {
  const parsed = typeof value === 'string' ? new Date(value) : new Date(Number.NaN);
  if (Number.isNaN(parsed.getTime())) throw new InvalidAuthResponseError();
  return parsed;
}

function expiry(record: Json): SessionExpiry {
  return {
    idleExpiresAt: date(record['idleExpiresAt']),
    absoluteExpiresAt: date(record['absoluteExpiresAt']),
  };
}

function step(value: unknown): NextStep {
  if (!(NEXT_STEPS as readonly unknown[]).includes(value)) throw new InvalidAuthResponseError();
  return value as NextStep;
}

const EXPIRY_KEYS = ['idleExpiresAt', 'absoluteExpiresAt'] as const;

export function toStepResponse(body: unknown): StepResponse {
  const r = exact(body, ['nextStep', ...EXPIRY_KEYS]);
  return { nextStep: step(r['nextStep']), ...expiry(r) };
}

export function toCurrentUser(body: unknown): CurrentUser {
  const r = exact(body, [
    'id',
    'name',
    'email',
    'roles',
    'mfaEnabledAt',
    'passwordChangeRequired',
    'abilities',
    ...EXPIRY_KEYS,
  ]);
  const roles = r['roles'];
  const abilities = r['abilities'];
  if (
    !Array.isArray(roles) ||
    !roles.every((role) => (ROLES as readonly unknown[]).includes(role))
  ) {
    throw new InvalidAuthResponseError();
  }
  if (
    !Array.isArray(abilities) ||
    !abilities.every((a) => typeof a === 'string' && ABILITY.test(a))
  ) {
    throw new InvalidAuthResponseError();
  }
  if (typeof r['passwordChangeRequired'] !== 'boolean') throw new InvalidAuthResponseError();
  return {
    id: text(r['id']),
    name: text(r['name']),
    email: text(r['email']),
    roles: roles as Role[],
    mfaEnabledAt: r['mfaEnabledAt'] === null ? null : date(r['mfaEnabledAt']),
    passwordChangeRequired: r['passwordChangeRequired'],
    abilities: abilities as string[],
    ...expiry(r),
  };
}

export function toEnrollment(body: unknown): Enrollment {
  const r = exact(body, ['otpauthUri', 'qrCodeDataUri', 'secret']);
  const qr = text(r['qrCodeDataUri']);
  // Só PNG embutido: o sanitizador do Angular recusa SVG embutido, e contorná-lo exigiria bypassSecurityTrust* (R6).
  if (!PNG_DATA_URI.test(qr)) throw new InvalidAuthResponseError();
  return { otpauthUri: text(r['otpauthUri']), qrCodeDataUri: qr, secret: text(r['secret']) };
}

export function toEnrollmentConfirmation(body: unknown): EnrollmentConfirmation {
  const r = exact(body, ['recoveryCodes', 'nextStep', ...EXPIRY_KEYS]);
  const codes = r['recoveryCodes'];
  if (
    !Array.isArray(codes) ||
    codes.length !== 10 ||
    !codes.every((c) => typeof c === 'string' && c)
  ) {
    throw new InvalidAuthResponseError();
  }
  return { recoveryCodes: codes as string[], nextStep: step(r['nextStep']), ...expiry(r) };
}
