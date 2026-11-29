import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { PageHeader } from '@canal/shared';
// Entrada secundária: o barril levaria a lib inteira para o bundle inicial (ver src/http.ts).
import { errorCodes } from '@canal/shared/http';
import { formatBytes } from '../attachments/attachment-rules';
import { PrivacyNoticeDialog } from '../privacy/privacy-notice-dialog';
import { AttachmentUploads } from './attachment-uploads';
import { ReceiptState } from './receipt.state';
import { ReportDraftState } from './report-draft.state';
import { ReportSubmissionApi } from './report-submission.api';
import { isServiceUnavailable } from './service-unavailable';
import type { DataType, ReporterType } from './report-submission.model';
import { toSubmission } from './to-submission';
import { DataList, FormActions, PageSection } from '@canal/shared/layout';

const REPORTER_LABELS: Record<ReporterType, string> = {
  EMPLOYEE: 'Colaborador',
  PARTNER: 'Parceiro',
  THIRD_PARTY: 'Terceiro',
};
const DATA_TYPE_LABELS: Record<DataType, string> = {
  PERSONAL: 'Dados pessoais',
  FINANCIAL: 'Dados financeiros',
  CREDENTIALS: 'Credenciais',
  OTHER: 'Outros',
};
type SubmitFailure = 'generic' | 'conflict' | 'too-large' | 'unavailable' | 'identity-unavailable';

/**
 * Mensagens do erro de envio, todas genéricas: nenhuma repete dado do relato nem o `message` da API. O 409
 * (`PROTOCOL_UNAVAILABLE`), o 413 e o canal indisponível (502, 503 e 504) são tratados só aqui; os demais também ganham a
 * mensagem padrão do errorInterceptor.
 */
const FAILURE_MESSAGES: Record<SubmitFailure, string> = {
  generic: 'Não foi possível enviar. O seu rascunho continua aqui: tente de novo.',
  conflict:
    'Não foi possível registrar a denúncia agora. O seu rascunho continua aqui: tente de novo em alguns instantes.',
  'too-large':
    'A denúncia ficou maior do que o canal aceita. O seu rascunho continua aqui: encurte os textos mais longos e tente de novo.',
  unavailable:
    'O canal está indisponível no momento. O seu rascunho continua aqui: tente enviar de novo mais tarde.',
  'identity-unavailable':
    'Não foi possível guardar a sua identificação agora, e nada foi enviado. O seu rascunho continua aqui: tente de novo mais tarde ou edite a identificação para enviar sem se identificar.',
};

function failureOf(error: unknown): SubmitFailure {
  if (error instanceof HttpErrorResponse && error.status === 409) return 'conflict';
  if (error instanceof HttpErrorResponse && error.status === 413) return 'too-large';
  // Serviço de identidade indisponível (feature 014 da API): nada foi gravado; a pessoa decide editar a identificação.
  if (
    error instanceof HttpErrorResponse &&
    error.status === 503 &&
    errorCodes(error.error).includes('IDENTITY_SERVICE_UNAVAILABLE')
  )
    return 'identity-unavailable';
  if (isServiceUnavailable(error)) return 'unavailable';
  return 'generic';
}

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

/** Etapa 5 (PNEW-06): revisão e envio. Todo texto é exibido como texto, nunca como HTML. */
@Component({
  selector: 'app-review-page',
  imports: [MatButtonModule, RouterLink, PageHeader, FormActions, DataList, PageSection],
  template: `
    <lib-page-header
      title="Revisão"
      subtitle="Confira o que será enviado. Você pode editar qualquer etapa."
    />
    @let d = draft.value();
    <lib-section heading="Tipo de denunciante">
      <a sectionActions routerLink="../tipo">Editar tipo de denunciante</a>
      <p>{{ reporterLabel() }}</p>
    </lib-section>
    <lib-section heading="Categoria">
      <a sectionActions routerLink="../categoria">Editar categoria</a>
      <p>{{ draft.categoryName() ?? d.category.code }}</p>
    </lib-section>
    <lib-section heading="Relato">
      <a sectionActions routerLink="../relato">Editar relato</a>
      <lib-data-list>
        <dt>Descrição</dt>
        <dd class="pre">{{ d.content.description }}</dd>
        <dt>Quando aconteceu</dt>
        <dd>{{ occurred() }}</dd>
        @for (item of optionalTexts(); track item.label) {
          <dt>{{ item.label }}</dt>
          <dd class="pre">{{ item.value }}</dd>
        }
        @if (dataTypes()) {
          <dt>Tipos de dados</dt>
          <dd>{{ dataTypes() }}</dd>
        }
      </lib-data-list>
    </lib-section>
    <lib-section heading="Envolvidos">
      <a sectionActions routerLink="../envolvidos">Editar envolvidos</a>
      @if (involved().length) {
        <ul>
          @for (person of involved(); track $index) {
            <li>{{ person }}</li>
          }
        </ul>
      } @else {
        <p>Nenhum envolvido informado.</p>
      }
    </lib-section>
    <lib-section heading="Anexos">
      <a sectionActions routerLink="../anexos">Editar anexos</a>
      @if (attachments().length) {
        <p>
          {{ attachments().length }} {{ attachments().length === 1 ? 'arquivo' : 'arquivos' }}. Os
          arquivos são enviados logo depois da denúncia.
        </p>
        <ul class="files">
          @for (file of attachments(); track file) {
            <li>{{ file.name }} ({{ size(file.size) }})</li>
          }
        </ul>
      } @else {
        <p>Nenhum arquivo.</p>
      }
    </lib-section>
    <lib-section heading="Identificação">
      <a sectionActions routerLink="../identificacao">Editar identificação</a>
      @if (d.identity.choice === 'identified') {
        <p>Você se identificou.</p>
        <lib-data-list>
          <dt>Nome</dt>
          <dd class="pre">{{ d.identity.name }}</dd>
          @if (d.identity.jobTitle.trim()) {
            <dt>Cargo</dt>
            <dd class="pre">{{ d.identity.jobTitle }}</dd>
          }
          @if (d.identity.contact.trim()) {
            <dt>Contato</dt>
            <dd class="pre">{{ d.identity.contact }}</dd>
          }
        </lib-data-list>
      } @else {
        <p>Você não quer se identificar.</p>
      }
    </lib-section>

    <p class="privacy">
      Antes de enviar, leia como os seus dados são tratados.
      <button mat-button type="button" (click)="openPrivacy()">Ler o aviso de privacidade</button>
    </p>
    @if (failure(); as reason) {
      <p class="error" role="alert">{{ failureMessages[reason] }}</p>
    }
    <lib-form-actions>
      <a mat-button routerLink="../identificacao">Voltar</a>
      <button mat-flat-button type="button" [disabled]="submitting()" (click)="submit()">
        {{ failure() ? 'Tentar de novo' : 'Enviar denúncia' }}
      </button>
    </lib-form-actions>
    <p role="status" class="status">{{ submitting() ? 'Enviando a denúncia…' : '' }}</p>
  `,
  styles: `
    .pre {
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }
    .error {
      color: var(--mat-sys-error);
    }
    .files li {
      overflow-wrap: anywhere;
    }
  `,
})
export class ReviewPage {
  private readonly api = inject(ReportSubmissionApi);
  private readonly receipt = inject(ReceiptState);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly dialog = inject(MatDialog);
  private readonly uploads = inject(AttachmentUploads);
  protected readonly draft = inject(ReportDraftState);
  protected readonly submitting = signal(false);
  protected readonly failure = signal<SubmitFailure | null>(null);
  protected readonly failureMessages = FAILURE_MESSAGES;
  protected readonly attachments = this.draft.attachments;
  protected readonly size = formatBytes;

  private readonly snapshot = signal(this.draft.value());
  protected readonly reporterLabel = computed(() => {
    const type = this.snapshot().reporterType.type;
    return type ? REPORTER_LABELS[type] : '';
  });
  protected readonly occurred = computed(() => {
    const c = this.snapshot().content;
    if (c.occurredKind === 'date') return c.occurredDate.split('-').reverse().join('/');
    if (c.occurredKind === 'month')
      return `${MONTHS[Number(c.occurredMonth) - 1]} de ${c.occurredYear}`;
    return 'Não informado';
  });
  protected readonly optionalTexts = computed(() => {
    const c = this.snapshot().content;
    return [
      { label: 'Onde aconteceu', value: c.location },
      { label: 'Sistemas afetados', value: c.affectedSystems },
      { label: 'Como você soube', value: c.howKnown },
      { label: 'Evidências', value: c.evidenceNotes },
    ].filter((item) => item.value.trim() !== '');
  });
  protected readonly dataTypes = computed(() =>
    this.snapshot()
      .content.dataTypes.map((t) => DATA_TYPE_LABELS[t])
      .join(', '),
  );
  protected readonly involved = computed(() =>
    this.snapshot()
      .involved.filter((p) => p.name.trim() || p.role.trim())
      .map((p) => [p.name.trim(), p.role.trim()].filter(Boolean).join(' · ')),
  );

  protected openPrivacy(): void {
    this.dialog.open(PrivacyNoticeDialog, { autoFocus: 'dialog', restoreFocus: true });
  }

  /** Envia uma vez só: um segundo clique durante o envio é ignorado (FR-025). */
  protected submit(): void {
    if (this.submitting()) return;
    this.submitting.set(true);
    this.failure.set(null);
    this.api.submit(toSubmission(this.draft.value())).subscribe({
      next: (receipt) => {
        this.receipt.set(receipt);
        // Os anexos vão depois do 201, com a credencial aberta pelo próprio portal, e o andamento aparece na tela do
        // protocolo (PNEW-07, R1); o rascunho, com os arquivos, sai da memória.
        this.uploads.start(receipt, this.draft.attachments());
        this.draft.clear();
        void this.router.navigate(['../protocolo'], { relativeTo: this.route });
      },
      error: (error: unknown) => {
        // O rascunho fica intacto. Fora o 409, o 413 e a indisponibilidade, a mensagem do status vem também do
        // errorInterceptor (FTRV-02).
        this.submitting.set(false);
        this.failure.set(failureOf(error));
      },
    });
  }
}
