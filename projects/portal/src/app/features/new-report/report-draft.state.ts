import { Injectable, type OnDestroy, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  type AbstractControl,
  type FormArray,
  type FormControl,
  type FormGroup,
  NonNullableFormBuilder,
  type ValidationErrors,
  type ValidatorFn,
  Validators,
} from '@angular/forms';
import { MAX_FILES_PER_SEND } from '../attachments/attachment-rules';
import type { DataType, ReporterType } from './report-submission.model';

/** Limites iguais aos da API (REP-02): o navegador valida por conveniência, a API valida de novo. */
export const DESCRIPTION_MIN = 100;
export const DESCRIPTION_MAX = 10_000;
export const TEXT_MAX = 2_000;
export const MAX_INVOLVED = 20;
/** Nome e função de cada envolvido: 200, não 2.000 (minimização, decisão da API na feature 009; PNEW-09). */
export const INVOLVED_TEXT_MAX = 200;
/** Nome, cargo e contato da identificação: de 1 a 200 caracteres, não só espaços (IDV-01, feature 014 da API). */
export const IDENTITY_TEXT_MAX = 200;

export type OccurredKind = 'none' | 'date' | 'month';
export type IdentityChoice = 'anonymous' | 'identified';

export interface InvolvedValue {
  name: string;
  role: string;
}

export interface ReportDraftValue {
  reporterType: { type: ReporterType | null };
  category: { code: string | null };
  content: {
    description: string;
    occurredKind: OccurredKind;
    occurredDate: string;
    occurredMonth: string;
    occurredYear: string;
    location: string;
    affectedSystems: string;
    dataTypes: DataType[];
    howKnown: string;
    evidenceNotes: string;
  };
  involved: InvolvedValue[];
  identity: { choice: IdentityChoice; name: string; jobTitle: string; contact: string };
}

/** Etapas do rascunho: os grupos do formulário e os anexos (sinal à parte, porque `File` não é valor de formulário). */
export type DraftStepKey = keyof ReportDraftValue | 'attachments';

export function emptyDraftValue(): ReportDraftValue {
  return {
    reporterType: { type: null },
    category: { code: null },
    content: {
      description: '',
      occurredKind: 'none',
      occurredDate: '',
      occurredMonth: '',
      occurredYear: '',
      location: '',
      affectedSystems: '',
      dataTypes: [],
      howKnown: '',
      evidenceNotes: '',
    },
    involved: [],
    identity: { choice: 'anonymous', name: '', jobTitle: '', contact: '' },
  };
}

const notBlank: ValidatorFn = (control) =>
  typeof control.value === 'string' && control.value.length > 0 && control.value.trim() === ''
    ? { blank: true }
    : null;

const pad = (n: number) => String(n).padStart(2, '0');

/** Data de hoje no fuso do navegador, como `AAAA-MM-DD` (o mesmo formato do `<input type="date">`). */
export function localToday(now = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** "Quando aconteceu": completo quando escolhido e nunca no futuro (PNEW-04). */
const occurredValidator: ValidatorFn = (group: AbstractControl): ValidationErrors | null => {
  const v = group.value as ReportDraftValue['content'];
  const today = localToday();
  if (v.occurredKind === 'date') {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v.occurredDate)) return { occurredIncomplete: true };
    return v.occurredDate > today ? { futureDate: true } : null;
  }
  if (v.occurredKind === 'month') {
    if (!/^\d{2}$/.test(v.occurredMonth) || !/^\d{4}$/.test(v.occurredYear))
      return { occurredIncomplete: true };
    return `${v.occurredYear}-${v.occurredMonth}` > today.slice(0, 7) ? { futureDate: true } : null;
  }
  return null;
};

type InvolvedGroup = FormGroup<{ name: FormControl<string>; role: FormControl<string> }>;

/**
 * Rascunho da denúncia (PNEW-01), SÓ em memória e com escopo de tela: fornecido pelo `NewReportFlow`
 * (`providers: [ReportDraftState]`) e descartado quando o fluxo é destruído (research.md R3, D35).
 * Um formulário tipado com um subgrupo por etapa (research.md R4).
 */
@Injectable()
export class ReportDraftState implements OnDestroy {
  private readonly fb = inject(NonNullableFormBuilder);

  readonly form = this.fb.group({
    reporterType: this.fb.group({
      type: this.fb.control<ReporterType | null>(null, Validators.required),
    }),
    category: this.fb.group({
      code: this.fb.control<string | null>(null, Validators.required),
    }),
    content: this.fb.group(
      {
        description: this.fb.control('', [
          Validators.required,
          Validators.minLength(DESCRIPTION_MIN),
          Validators.maxLength(DESCRIPTION_MAX),
          notBlank,
        ]),
        occurredKind: this.fb.control<OccurredKind>('none'),
        occurredDate: this.fb.control(''),
        occurredMonth: this.fb.control(''),
        occurredYear: this.fb.control(''),
        location: this.fb.control('', Validators.maxLength(TEXT_MAX)),
        affectedSystems: this.fb.control('', Validators.maxLength(TEXT_MAX)),
        dataTypes: this.fb.control<DataType[]>([]),
        howKnown: this.fb.control('', Validators.maxLength(TEXT_MAX)),
        evidenceNotes: this.fb.control('', Validators.maxLength(TEXT_MAX)),
      },
      { validators: occurredValidator },
    ),
    involved: this.fb.array<InvolvedGroup>([], Validators.maxLength(MAX_INVOLVED)),
    // Identificação opcional (PNEW-08): anônima por padrão; o nome passa a ser obrigatório só quando a pessoa escolhe
    // se identificar (o validador entra e sai com a escolha, no construtor).
    identity: this.fb.group({
      choice: this.fb.control<IdentityChoice>('anonymous'),
      name: this.fb.control('', [Validators.maxLength(IDENTITY_TEXT_MAX), notBlank]),
      jobTitle: this.fb.control('', [Validators.maxLength(IDENTITY_TEXT_MAX), notBlank]),
      contact: this.fb.control('', [Validators.maxLength(IDENTITY_TEXT_MAX), notBlank]),
    }),
  });

  private readonly attachmentsState = signal<readonly File[]>([]);
  /** Arquivos escolhidos na etapa de anexos (PNEW-07), só em memória, na ordem da escolha. */
  readonly attachments = this.attachmentsState.asReadonly();
  readonly hasAttachments = computed(() => this.attachmentsState().length > 0);

  constructor() {
    const identity = this.form.controls.identity.controls;
    identity.choice.valueChanges.pipe(takeUntilDestroyed()).subscribe((choice) => {
      if (choice === 'identified') {
        identity.name.addValidators(Validators.required);
      } else {
        identity.name.removeValidators(Validators.required);
        // Voltar para "Não quero me identificar" apaga o que foi digitado (FR-011).
        for (const control of [identity.name, identity.jobTitle, identity.contact])
          control.setValue('', { emitEvent: false });
      }
      for (const control of [identity.name, identity.jobTitle, identity.contact])
        control.updateValueAndValidity();
    });
  }

  /** Nome da categoria escolhida, para a revisão (o rascunho guarda só o código, que é o que vai para a API). */
  readonly categoryName = signal<string | null>(null);

  private readonly initial = JSON.stringify(emptyDraftValue());

  /** A etapa está completa quando o seu subgrupo é válido. */
  isComplete(step: DraftStepKey): boolean {
    return step === 'attachments' ? true : this.form.controls[step].valid;
  }

  /** Algum campo foi preenchido: liga o aviso de saída (research.md R6). */
  hasData(): boolean {
    return this.hasAttachments() || JSON.stringify(this.form.getRawValue()) !== this.initial;
  }

  /** Troca os arquivos escolhidos; nunca guarda mais que o limite. */
  setAttachments(files: readonly File[]): void {
    this.attachmentsState.set(files.slice(0, MAX_FILES_PER_SEND));
  }

  value(): ReportDraftValue {
    return this.form.getRawValue() as ReportDraftValue;
  }

  get involved(): FormArray<InvolvedGroup> {
    return this.form.controls.involved;
  }

  /** Adiciona uma linha de envolvido. Devolve false no limite de 20. */
  addInvolved(): boolean {
    if (this.involved.length >= MAX_INVOLVED) return false;
    this.involved.push(
      this.fb.group({
        name: this.fb.control('', Validators.maxLength(INVOLVED_TEXT_MAX)),
        role: this.fb.control('', Validators.maxLength(INVOLVED_TEXT_MAX)),
      }),
    );
    return true;
  }

  removeInvolved(index: number): void {
    this.involved.removeAt(index);
  }

  /** Apaga o rascunho inteiro. */
  clear(): void {
    this.involved.clear();
    this.form.reset();
    this.attachmentsState.set([]);
    this.categoryName.set(null);
  }

  ngOnDestroy(): void {
    this.clear();
  }
}
