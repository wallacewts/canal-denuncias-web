import { Component, input } from '@angular/core';
import { PortalDatePipe } from '@canal/shared';
import { statusLabel } from './tracking-labels';
import type { TimelineEntry } from './tracking.model';
import { PageSection } from '@canal/shared/layout';

/** Linha do tempo (PTRK-01): só datas e status públicos, sem hora, sem justificativas e sem nome de quem tratou. */
@Component({
  selector: 'app-tracking-timeline',
  imports: [PortalDatePipe, PageSection],
  template: `
    <lib-section heading="Linha do tempo" headingId="tracking-timeline-title">
      <ol data-testid="timeline">
        @for (entry of entries(); track $index) {
          <li>
            <span class="date">{{ entry.on | portalDate }}</span> — {{ label(entry.status) }}
          </li>
        }
      </ol>
    </lib-section>
  `,
  styles: `
    ol {
      margin: 0;
      padding-inline-start: var(--canal-space-125);
    }
    .date {
      font-variant-numeric: tabular-nums;
    }
  `,
})
export class TrackingTimeline {
  readonly entries = input.required<readonly TimelineEntry[]>();
  protected readonly label = statusLabel;
}
