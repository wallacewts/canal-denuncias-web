import { type AbstractControl, type ValidationErrors, Validators } from '@angular/forms';

/** Limites de texto livre do contrato (justificativa e motivo; nota). */
export const REASON_MAX = 2_000;
export const NOTE_MAX = 5_000;

const pt = (n: number) => n.toLocaleString('pt-BR');

/** Contador visível do design system: "120 de 2.000 caracteres" (nunca `maxlength`, que corta em silêncio). */
export const counterText = (length: number, max: number): string =>
  `${pt(length)} de ${pt(max)} caracteres`;

export const tooLongMessage = (max: number): string => `Use no máximo ${pt(max)} caracteres.`;

/** Só espaços conta como vazio (a API recusa). */
export const notBlank = (control: AbstractControl): ValidationErrors | null =>
  typeof control.value === 'string' && control.value !== '' && control.value.trim() === ''
    ? { required: true }
    : null;

/** Texto obrigatório com o limite do contrato. */
export const requiredText = (max: number) => [
  Validators.required,
  notBlank,
  Validators.maxLength(max),
];

/** Texto opcional com o limite do contrato (vazio vale; só espaços, não). */
export const optionalText = (max: number) => [notBlank, Validators.maxLength(max)];
