import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { metadataEntries } from './audit-metadata';
import type { AuditRecord } from './audit.types';

const NOT_RECORDED = 'Não registrado';

/**
 * Detalhes de um registro da trilha (FR-004 a FR-006). Pessoa, IP e navegador só para ações da equipe: de denunciante
 * e sistema esses campos nunca são lidos (D25), mesmo que a API os mande. A `metadata` só é interpolada (research R5).
 */
@Component({
  selector: 'app-audit-record-details',
  imports: [NgTemplateOutlet],
  template: `
    <dl class="details">
      @if (trace(); as staff) {
        <div>
          <dt>Pessoa da equipe</dt>
          <dd class="code">{{ staff.person }}</dd>
        </div>
        <div>
          <dt>IP</dt>
          <dd class="code">{{ staff.ip }}</dd>
        </div>
        <div>
          <dt>Navegador</dt>
          <dd>{{ staff.userAgent }}</dd>
        </div>
      }
      <div>
        <dt>Detalhes do registro</dt>
        <dd>
          @if (entries().length) {
            <ng-container *ngTemplateOutlet="list; context: { $implicit: entries() }" />
          } @else {
            Sem detalhes adicionais
          }
        </dd>
      </div>
    </dl>
    <ng-template #list let-items>
      <dl class="metadata">
        @for (item of items; track item.key) {
          <div>
            <dt>{{ item.label }}</dt>
            <dd>
              @if (item.text !== null) {
                {{ item.text }}
              } @else {
                <ng-container *ngTemplateOutlet="list; context: { $implicit: item.children }" />
              }
            </dd>
          </div>
        }
      </dl>
    </ng-template>
  `,
  styles: `
    dl {
      margin: 0;
      display: grid;
      gap: var(--canal-space-050);
    }
    dl > div {
      display: grid;
      grid-template-columns: minmax(8rem, 14rem) 1fr;
      gap: var(--canal-space-075);
    }
    dt {
      font: var(--mat-sys-title-small);
    }
    dd {
      margin: 0;
      overflow-wrap: anywhere;
    }
    .metadata {
      padding-inline-start: var(--canal-space-075);
      border-inline-start: 1px solid var(--canal-border);
    }
    @media (max-width: 40rem) {
      dl > div {
        grid-template-columns: 1fr;
        gap: 0;
      }
    }
  `,
})
export class AuditRecordDetails {
  readonly record = input.required<AuditRecord>();

  protected readonly entries = computed(() => metadataEntries(this.record().metadata));

  /** Rastro da pessoa da equipe; `null` para denunciante e sistema (FR-004). */
  protected readonly trace = computed(() => {
    const r = this.record();
    if (r.actorType !== 'STAFF') return null;
    return {
      person: r.actorUserId ?? NOT_RECORDED,
      ip: r.ip ?? NOT_RECORDED,
      userAgent: r.userAgent ?? NOT_RECORDED,
    };
  });
}
