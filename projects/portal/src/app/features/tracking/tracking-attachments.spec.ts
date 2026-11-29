import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ReporterSession } from '@canal/shared';
import { type Observable, Subject, of, throwError } from 'rxjs';
import type { PublicAttachment } from '../attachments/attachment.model';
import { AttachmentsApi } from '../attachments/attachments.api';
import { ReporterAccess } from './reporter-access';
import type { TrackingReport } from './tracking.model';
import { TrackingAttachments } from './tracking-attachments';
import { TrackingViewState } from './tracking-view.state';

const REPORT: TrackingReport = {
  status: 'IN_REVIEW',
  outcome: null,
  replyDeadline: null,
  category: { code: 'C', name: 'N' },
  receivedOn: '2026-11-18',
  timeline: [],
  canReply: true,
};
const MINE: PublicAttachment = {
  id: 'SIMULADAANX00000000001',
  name: 'anexo-1.pdf',
  mimeType: 'application/pdf',
  sizeBytes: 2048,
  author: 'REPORTER',
  messageId: null,
  sentOn: '2026-11-20',
};
const TEAM: PublicAttachment = {
  ...MINE,
  id: 'SIMULADAANXTEAM0000001',
  name: 'orientacoes <b>equipe</b>.png',
  mimeType: 'image/png',
  author: 'TEAM',
};

type Save = (a: PublicAttachment, isCurrent: () => boolean) => Observable<void>;

function render(attachments: PublicAttachment[] | null, save = vi.fn<Save>(() => of(undefined))) {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      TrackingViewState,
      { provide: AttachmentsApi, useValue: { save } },
    ],
  });
  TestBed.inject(ReporterAccess).open('t', new Date(Date.now() + 900_000));
  TestBed.inject(TrackingViewState).set({ report: REPORT, messages: [], attachments });
  const fixture = TestBed.createComponent(TrackingAttachments);
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement, save };
}

describe('TrackingAttachments (PTRK-03)', () => {
  afterEach(() => TestBed.inject(ReporterAccess).ngOnDestroy());

  it('lista em ordem com autor, data sem hora, tipo e tamanho; nome como texto', () => {
    const { el } = render([TEAM, MINE]);
    const items = el.querySelectorAll('[data-testid=attachments] li');
    expect(items).toHaveLength(2);
    expect(items[0].textContent).toContain('orientacoes <b>equipe</b>.png');
    expect(items[0].querySelector('b')).toBeNull();
    expect(items[0].textContent).toContain('Equipe de apuração · 20/11/2026 · Imagem PNG · 2 KB');
    expect(items[1].textContent).toContain('Você · 20/11/2026 · PDF · 2 KB');
  });

  it('vazia e indisponível', () => {
    expect(render([]).el.textContent).toContain('Ainda não há anexos.');
    TestBed.resetTestingModule();
    expect(render(null).el.querySelector('[data-testid=attachments-unavailable]')).not.toBeNull();
  });

  it('baixar chama a API com o anexo; falha mostra a mensagem na seção', () => {
    const save = vi.fn<Save>(() => throwError(() => new Error('404')));
    const { fixture, el } = render([MINE], save);
    el.querySelector<HTMLButtonElement>('button')!.click();
    fixture.detectChanges();
    expect(save).toHaveBeenCalledWith(MINE, expect.any(Function));
    expect(el.querySelector('[role=alert]')?.textContent).toContain(
      'Não foi possível baixar o arquivo agora.',
    );
  });

  it('conteúdo que chega depois do encerramento do acesso é descartado', () => {
    const pending = new Subject<void>();
    let isCurrent: (() => boolean) | null = null;
    const save = vi.fn<Save>((_a, current) => {
      isCurrent = current;
      return pending;
    });
    const { el } = render([MINE], save);
    el.querySelector<HTMLButtonElement>('button')!.click();
    expect(isCurrent!()).toBe(true);
    TestBed.inject(ReporterSession).clear();
    expect(isCurrent!()).toBe(false);
  });
});
