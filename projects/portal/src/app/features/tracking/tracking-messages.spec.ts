import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ReporterSession } from '@canal/shared';
import { NEVER, of, throwError } from 'rxjs';
import { TrackingApi } from './tracking.api';
import type { TrackingReport } from './tracking.model';
import { TrackingMessages } from './tracking-messages';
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

describe('TrackingMessages (PTRK-02)', () => {
  const send = vi.fn();
  const report = vi.fn();

  type Messages = { id: string; author: 'TEAM' | 'REPORTER'; body: string; sentOn: string }[];
  function render(
    messages: Messages | null = [
      { id: '1', author: 'TEAM' as const, body: '<b>negrito</b>', sentOn: '2026-11-20' },
    ],
    fresh: Messages = messages ?? [],
    reloaded: TrackingReport = REPORT,
  ) {
    report.mockReturnValue(of(reloaded));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        TrackingViewState,
        {
          provide: TrackingApi,
          useValue: {
            send,
            report,
            messages: () => of(fresh),
            messagesOrNull: () => of(fresh),
          },
        },
      ],
    });
    TestBed.inject(ReporterSession).start('t', new Date(Date.now() + 900_000));
    TestBed.inject(TrackingViewState).set({ report: REPORT, messages });
    const fixture = TestBed.createComponent(TrackingMessages);
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  beforeEach(() => {
    send.mockReset();
    report.mockReset();
  });

  function type(fixture: ReturnType<typeof render>['fixture'], text: string) {
    const el = fixture.nativeElement as HTMLElement;
    const field = el.querySelector('textarea') as HTMLTextAreaElement;
    field.value = text;
    field.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  async function submit(fixture: ReturnType<typeof render>['fixture']) {
    const el = fixture.nativeElement as HTMLElement;
    (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  const httpError = (status: number, body: unknown = null, headers?: Record<string, string>) =>
    throwError(
      () =>
        new HttpErrorResponse({
          status,
          error: body,
          headers: new HttpHeaders(headers ?? {}),
        }),
    );
  const failure = (el: HTMLElement) =>
    el.querySelector('[data-testid="send-failure"]')?.textContent?.trim();
  const field = (el: HTMLElement) => el.querySelector('textarea') as HTMLTextAreaElement;

  it('envio aceito: apaga o rascunho e recarrega andamento e mensagens', async () => {
    send.mockReturnValue(
      of({ id: 'Zz9_Zz9_Zz9_Zz9_Zz9_Zz', author: 'REPORTER', body: 'oi', sentOn: '2026-11-28' }),
    );
    const mine = {
      id: 'Zz9_Zz9_Zz9_Zz9_Zz9_Zz',
      author: 'REPORTER' as const,
      body: 'oi',
      sentOn: '2026-11-28',
    };
    const { el, fixture } = render(undefined, [mine], { ...REPORT, status: 'IN_REVIEW' });
    type(fixture, 'oi');
    await submit(fixture);
    expect(send).toHaveBeenCalledWith('oi');
    expect(report).toHaveBeenCalledTimes(1);
    expect(field(el).value).toBe('');
    expect(el.querySelector('[data-testid="messages"]')?.textContent).toContain('Você');
  });

  it('400: avisa no formulário e mantém o rascunho', async () => {
    send.mockReturnValue(httpError(400));
    const { el, fixture } = render();
    type(fixture, 'meu rascunho');
    await submit(fixture);
    expect(failure(el)).toBe('A mensagem não foi aceita. Revise o texto e tente de novo.');
    expect(field(el).value).toBe('meu rascunho');
    expect(report).not.toHaveBeenCalled();
  });

  it('429 TOO_MANY_MESSAGES: espera do Retry-After em minutos, com o rascunho mantido', async () => {
    send.mockReturnValue(httpError(429, { code: 'TOO_MANY_MESSAGES' }, { 'Retry-After': '90' }));
    const { el, fixture } = render();
    type(fixture, 'meu rascunho');
    await submit(fixture);
    expect(failure(el)).toBe('Muitas mensagens em pouco tempo. Aguarde 2 minutos e tente de novo.');
    expect(field(el).value).toBe('meu rascunho');
  });

  it('409 MESSAGE_LIMIT_REACHED: mensagem própria (não a de encerrada), campo e rascunho mantidos', async () => {
    send.mockReturnValue(httpError(409, { statusCode: 409, code: 'MESSAGE_LIMIT_REACHED' }));
    const { el, fixture } = render();
    type(fixture, 'meu rascunho');
    await submit(fixture);
    expect(failure(el)).toContain('Você chegou ao limite de mensagens desta denúncia');
    expect(el.querySelector('[data-testid="closed-note"]')).toBeNull();
    expect(field(el).value).toBe('meu rascunho');
    expect(report).not.toHaveBeenCalled();
  });

  it('409 REPORT_CLOSED: recarrega, mostra a denúncia encerrada e o rascunho só para leitura', async () => {
    send.mockReturnValue(httpError(409, { statusCode: 409, code: 'REPORT_CLOSED' }));
    const { el, fixture } = render(undefined, undefined, {
      ...REPORT,
      status: 'CLOSED',
      canReply: false,
    });
    type(fixture, 'meu rascunho');
    await submit(fixture);
    expect(report).toHaveBeenCalledTimes(1);
    expect(el.querySelector('[data-testid="closed-note"]')).not.toBeNull();
    expect(failure(el)).toContain('Sua mensagem não foi enviada porque a denúncia foi encerrada');
    expect(el.querySelector('form')).toBeNull();
    expect(field(el).readOnly).toBe(true);
    expect(field(el).value).toBe('meu rascunho');
  });

  it('mostra o texto da mensagem literal, sem interpretar HTML, e o autor sem nome', () => {
    const { el } = render();
    const item = el.querySelector('[data-testid="messages"] li') as HTMLElement;
    expect(item.textContent).toContain('<b>negrito</b>');
    expect(item.querySelector('b')).toBeNull();
    expect(item.textContent).toContain('Equipe de apuração');
  });

  it('contador mostra quantos caracteres restam', async () => {
    const { el, fixture } = render();
    const field = el.querySelector('textarea') as HTMLTextAreaElement;
    field.value = 'abc';
    field.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(el.textContent).toContain('Restam 4997 caracteres');
  });

  it('desabilita o envio durante a requisição', async () => {
    send.mockReturnValue(NEVER);
    const { el, fixture } = render();
    const field = el.querySelector('textarea') as HTMLTextAreaElement;
    field.value = 'oi';
    field.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    const button = [...el.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Enviar'),
    );
    expect(button?.disabled).toBe(true);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('mensagens indisponíveis (falha da leitura): aviso, sem campo de resposta; Atualizar carrega', async () => {
    const { el, fixture } = render(null, [
      { id: '9', author: 'TEAM', body: 'oi', sentOn: '2026-11-20' },
    ]);
    expect(el.querySelector('[data-testid="messages-unavailable"]')?.textContent?.trim()).toBe(
      'Não foi possível carregar as mensagens agora. Tente de novo em alguns minutos.',
    );
    expect(el.querySelector('textarea')).toBeNull();
    expect(el.textContent).not.toContain('Ainda não há mensagens.');
    const refresh = [...el.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Atualizar'),
    ) as HTMLButtonElement;
    refresh.click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(el.querySelector('[data-testid="messages-unavailable"]')).toBeNull();
    expect(el.querySelector('textarea')).not.toBeNull();
    expect(el.querySelectorAll('[data-testid="messages"] li')).toHaveLength(1);
  });

  it('lista vazia mostra a orientação para a primeira mensagem', () => {
    const { el } = render([]);
    expect(el.textContent).toContain('Ainda não há mensagens.');
    expect(el.textContent).toContain('Use o campo abaixo para escrever à equipe de apuração.');
  });
});
