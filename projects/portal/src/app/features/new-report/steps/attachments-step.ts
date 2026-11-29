import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { PageHeader } from '@canal/shared';
import { AttachmentPicker } from '../../attachments/attachment-picker';
import { ReportDraftState } from '../report-draft.state';
import { STEP_STYLES } from './step-styles';
import { FormActions } from '@canal/shared/layout';

/**
 * Etapa 5 (PNEW-07): anexos, opcional. Os arquivos ficam só no rascunho em memória e são enviados logo depois da
 * denúncia, na tela do protocolo (feature 014 R1).
 */
@Component({
  selector: 'app-attachments-step',
  imports: [MatButtonModule, RouterLink, PageHeader, AttachmentPicker, FormActions],
  template: `
    <lib-page-header
      title="Anexos"
      subtitle="Opcional. Envie documentos ou imagens que ajudem a apurar o caso."
    />
    <app-attachment-picker
      [files]="draft.attachments()"
      (filesChange)="draft.setAttachments($event)"
    />
    <lib-form-actions>
      <a mat-button routerLink="../envolvidos">Voltar</a>
      <button mat-flat-button type="button" (click)="next()">Continuar</button>
    </lib-form-actions>
  `,
  styles: [STEP_STYLES],
})
export class AttachmentsStep {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly draft = inject(ReportDraftState);

  protected next(): void {
    void this.router.navigate(['../identificacao'], { relativeTo: this.route });
  }
}
