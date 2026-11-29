import { Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';

/** Falha de leitura com "Tentar de novo" (feature 018): o mesmo bloco em todas as telas, anunciado como alerta. */
@Component({
  selector: 'lib-load-error',
  imports: [MatButtonModule],
  template: `
    <div class="problem" role="alert">
      <p>{{ message() }}</p>
      <button mat-stroked-button type="button" (click)="retry.emit()">{{ retryLabel() }}</button>
    </div>
  `,
  styles: `
    :host {
      display: block;
      margin-block: var(--canal-space-100);
    }
    .problem {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--canal-space-075) var(--canal-space-100);
    }
    p {
      margin: 0;
    }
  `,
})
export class LoadError {
  readonly message = input.required<string>();
  readonly retryLabel = input('Tentar de novo');
  readonly retry = output<void>();
}
