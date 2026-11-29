import {
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  model,
  signal,
  viewChild,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import {
  ACCEPT_ATTRIBUTE,
  type FileRejection,
  MAX_FILES_PER_SEND,
  REJECTION_TEXTS,
  formatBytes,
  selectFiles,
} from './attachment-rules';

/**
 * Escolha de anexos (PNEW-07, PTRK-03; padrão `AttachmentPicker` do design system): aviso de metadados, regras, botão
 * "Escolher arquivos" (o `<input type="file">` fica escondido e é acionado pelo botão, que tem rótulo e funciona por
 * teclado), lista com "Remover" e as recusas anunciadas. Os arquivos ficam só com quem usa o componente (memória da
 * rota); nomes aparecem só como texto, nunca em URL, título ou console.
 */
@Component({
  selector: 'app-attachment-picker',
  imports: [MatButtonModule],
  template: `
    <p class="notice" data-testid="metadata-notice">
      Os metadados dos arquivos (autor, localização, aparelho) são removidos no servidor antes de
      guardar. Mesmo assim, confira o conteúdo antes de enviar: o arquivo em si pode identificar
      você.
    </p>
    <p class="hint">
      Até {{ max }} arquivos, de até 10 MB cada, em PDF, PNG, JPEG ou texto (.txt).
    </p>
    <input
      #fileInput
      type="file"
      multiple
      hidden
      tabindex="-1"
      aria-hidden="true"
      data-testid="file-input"
      [accept]="accept"
      (change)="onChosen(fileInput)"
    />
    <button
      #chooseButton
      mat-stroked-button
      type="button"
      [disabled]="atLimit() || locked()"
      (click)="fileInput.click()"
    >
      Escolher arquivos
    </button>
    @if (atLimit()) {
      <p class="hint">Você chegou ao limite de {{ max }} arquivos.</p>
    }
    @if (files().length) {
      <ul class="files" aria-label="Arquivos escolhidos">
        @for (file of files(); track file; let i = $index) {
          <li>
            <span class="name">{{ file.name }}</span>
            <span class="size">{{ size(file.size) }}</span>
            @if (notes().get(file); as note) {
              <span class="error">Não enviado: {{ note }}</span>
            }
            <button mat-button type="button" [disabled]="locked()" (click)="remove(i)">
              Remover {{ file.name }}
            </button>
          </li>
        }
      </ul>
    }
    <p role="status" class="status">{{ status() }}</p>
    @if (rejected().length) {
      <!-- O role="alert" fica no contêiner: na própria lista, ele apagaria a semântica de lista dos itens. -->
      <div role="alert" data-testid="rejected-files">
        <ul class="rejected">
          @for (item of rejected(); track $index) {
            <li>{{ item.name }}: {{ rejectionText(item.reason) }}</li>
          }
        </ul>
      </div>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: var(--canal-space-050);
      justify-items: start;
    }
    .notice {
      margin: 0;
      max-width: var(--canal-width-reading);
      padding: var(--canal-space-075) var(--canal-space-100);
      border: 1px solid var(--canal-border);
      border-radius: var(--mat-sys-corner-small);
      background: var(--canal-warning-container);
      color: var(--canal-on-warning-container);
    }
    .hint {
      margin: 0;
      color: var(--mat-sys-on-surface-variant);
      font: var(--mat-sys-body-small);
    }
    .files,
    .rejected {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: var(--canal-space-050);
      justify-self: stretch;
    }
    .files li {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--canal-space-025) var(--canal-space-075);
      padding: var(--canal-space-050) var(--canal-space-075);
      border: 1px solid var(--canal-border);
      border-radius: var(--mat-sys-corner-small);
    }
    .name {
      overflow-wrap: anywhere;
      font-weight: 500;
    }
    .size {
      color: var(--mat-sys-on-surface-variant);
      font: var(--mat-sys-body-small);
    }
    .error,
    .rejected {
      color: var(--mat-sys-error);
      font-weight: 700;
    }
    .rejected li {
      overflow-wrap: anywhere;
    }
    .status:empty {
      margin: 0;
    }
  `,
})
export class AttachmentPicker {
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  /** Arquivos escolhidos (memória de quem usa o componente). */
  readonly files = model<readonly File[]>([]);
  /** Motivo de recusa de cada arquivo já tentado (acompanhamento: "Não enviado: …"). */
  readonly notes = input<ReadonlyMap<File, string>>(new Map());
  /** Durante o envio: nada muda na lista. */
  readonly locked = input(false);

  private readonly chooseButton = viewChild.required<ElementRef<HTMLButtonElement>>('chooseButton');

  protected readonly max = MAX_FILES_PER_SEND;
  protected readonly accept = ACCEPT_ATTRIBUTE;
  protected readonly atLimit = computed(() => this.files().length >= MAX_FILES_PER_SEND);
  protected readonly status = signal('');
  protected readonly rejected = signal<{ name: string; reason: FileRejection }[]>([]);
  protected readonly size = formatBytes;

  protected rejectionText(reason: FileRejection): string {
    return REJECTION_TEXTS[reason];
  }

  protected onChosen(input: HTMLInputElement): void {
    const chosen = Array.from(input.files ?? []);
    input.value = ''; // permite escolher o mesmo arquivo de novo depois de removê-lo
    if (!chosen.length) return;
    this.add(chosen);
  }

  /** Junta os arquivos escolhidos (público para os testes e para soltar arquivos no futuro). */
  add(chosen: readonly File[]): void {
    const result = selectFiles(this.files(), chosen);
    this.files.set(result.files);
    this.rejected.set(result.rejected);
    this.status.set(
      result.added === 1
        ? '1 arquivo adicionado.'
        : result.added > 1
          ? `${result.added} arquivos adicionados.`
          : 'Nenhum arquivo adicionado.',
    );
  }

  protected remove(index: number): void {
    const next = this.files().filter((_, i) => i !== index);
    this.files.set(next);
    this.rejected.set([]);
    this.status.set('Arquivo removido.');
    // Foco previsível: o próximo "Remover" (ou o anterior, se era o último), ou "Escolher arquivos" com a lista vazia.
    afterNextRender(
      () => {
        const buttons =
          this.host.nativeElement.querySelectorAll<HTMLButtonElement>('.files button');
        const target =
          buttons[Math.min(index, buttons.length - 1)] ?? this.chooseButton().nativeElement;
        target.focus();
      },
      { injector: this.injector },
    );
  }
}
