import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ReporterSession } from '@canal/shared';
import { NEVER, Subject, of, throwError } from 'rxjs';
import type { PublicAttachment } from '../attachments/attachment.model';
import { AttachmentsApi } from '../attachments/attachments.api';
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
  const upload = vi.fn();
  const listOrNull = vi.fn();
  const save = vi.fn(() => of(undefined));

  type Messages = { id: string; author: 'TEAM' | 'REPORTER'; body: string; sentOn: string }[];
  function render(
    messages: Messages | null = [
      { id: '1', author: 'TEAM' as const, body: '<b>negrito</b>', sentOn: '2026-11-20' },
    ],
    fresh: Messages = messages ?? [],
    reloaded: TrackingReport = REPORT,
    attachments: PublicAttachment[] = [],
    current: TrackingReport = REPORT,
  ) {
    listOrNull.mockReturnValue(of(attachments));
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
        { provide: AttachmentsApi, useValue: { upload, listOrNull, save } },
      ],
    });
    TestBed.inject(ReporterSession).start('t', new Date(Date.now() + 900_000));
    TestBed.inject(TrackingViewState).set({ report: current, messages, attachments });
    const fixture = TestBed.createComponent(TrackingMessages);
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  beforeEach(() => {
    send.mockReset();
    report.mockReset();
    upload.mockReset();
    listOrNull.mockReset();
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

  it('contador mostra quantos caracteres foram usados do limite (D6, feature 018)', async () => {
    const { el, fixture } = render();
    const field = el.querySelector('textarea') as HTMLTextAreaElement;
    field.value = 'abc';
    field.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(el.textContent).toContain('3 de 5.000 caracteres');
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

  describe('anexos (PTRK-03)', () => {
    const MESSAGE_ID = 'Zz9_Zz9_Zz9_Zz9_Zz9_Zz';
    const created = (n: number, messageId: string | null = null): PublicAttachment => ({
      id: `SIMULADAANX0000000000${n}`,
      name: `anexo-${n}.pdf`,
      mimeType: 'application/pdf',
      sizeBytes: 4,
      author: 'REPORTER',
      messageId,
      sentOn: '2026-11-28',
    });
    const pdf = (name: string) => new File(['%PDF'], name, { type: 'application/pdf' });
    function choose(fixture: ReturnType<typeof render>['fixture'], files: File[]) {
      const el = fixture.nativeElement as HTMLElement;
      const input = el.querySelector<HTMLInputElement>('input[type=file]')!;
      Object.defineProperty(input, 'files', { value: files, configurable: true });
      input.dispatchEvent(new Event('change'));
      fixture.detectChanges();
    }
    const button = (el: HTMLElement, text: string) =>
      [...el.querySelectorAll('button')].find((b) => b.textContent?.includes(text));

    it('mostra o aviso de metadados e, junto de cada mensagem, os anexos ligados a ela', () => {
      const team = { ...created(9, '1'), author: 'TEAM' as const, name: 'orientacoes.pdf' };
      const { el } = render(undefined, undefined, undefined, [team]);
      expect(el.textContent).toContain('metadados dos arquivos');
      const item = el.querySelector('[data-testid="messages"] li') as HTMLElement;
      expect(item.textContent).toContain('orientacoes.pdf');
      button(item, 'Baixar orientacoes.pdf')!.click();
      expect(save).toHaveBeenCalledWith(team, expect.any(Function));
    });

    it('só anexos: envia sozinhos, sem mensagem, e recarrega andamento, mensagens e anexos', async () => {
      upload.mockReturnValueOnce(of(created(1))).mockReturnValueOnce(of(created(2)));
      const { el, fixture } = render();
      choose(fixture, [pdf('a.pdf'), pdf('b.pdf')]);
      expect(button(el, 'Enviar anexos')).toBeDefined();
      await submit(fixture);
      expect(send).not.toHaveBeenCalled();
      expect(upload).toHaveBeenCalledTimes(2);
      expect(upload).toHaveBeenNthCalledWith(1, expect.any(File), {});
      expect(report).toHaveBeenCalledTimes(1);
      expect(listOrNull).toHaveBeenCalledTimes(1);
      expect(el.querySelector('[aria-label="Arquivos escolhidos"]')).toBeNull();
    });

    it('mensagem e anexos: a mensagem vai primeiro e cada anexo depois, ligado a ela', async () => {
      send.mockReturnValue(
        of({ id: MESSAGE_ID, author: 'REPORTER', body: 'oi', sentOn: '2026-11-28' }),
      );
      upload.mockReturnValue(of(created(1, MESSAGE_ID)));
      const { fixture } = render();
      type(fixture, 'oi');
      choose(fixture, [pdf('a.pdf')]);
      await submit(fixture);
      expect(send).toHaveBeenCalledWith('oi');
      expect(upload).toHaveBeenCalledWith(expect.any(File), { messageId: MESSAGE_ID });
      expect(send.mock.invocationCallOrder[0]).toBeLessThan(upload.mock.invocationCallOrder[0]);
    });

    it('recusa: o anexo fica com o motivo; a nova tentativa reusa a mensagem já enviada', async () => {
      send.mockReturnValue(
        of({ id: MESSAGE_ID, author: 'REPORTER', body: 'oi', sentOn: '2026-11-28' }),
      );
      upload
        .mockReturnValueOnce(
          throwError(
            () =>
              new HttpErrorResponse({
                status: 409,
                error: { code: 'ATTACHMENT_LIMIT_REACHED', details: { max: 5 } },
              }),
          ),
        )
        .mockReturnValueOnce(of(created(1, MESSAGE_ID)));
      const { el, fixture } = render();
      type(fixture, 'oi');
      choose(fixture, [pdf('a.pdf')]);
      await submit(fixture);
      expect(el.textContent).toContain('Não enviado: A denúncia já tem o máximo de 5 anexos.');
      expect(field(el).value).toBe('');
      await submit(fixture);
      expect(send).toHaveBeenCalledTimes(1);
      expect(upload).toHaveBeenLastCalledWith(expect.any(File), { messageId: MESSAGE_ID });
      expect(el.textContent).not.toContain('Não enviado');
    });

    it('409 REPORT_CLOSED num anexo: recarrega e esconde o envio', async () => {
      upload.mockReturnValue(
        throwError(() => new HttpErrorResponse({ status: 409, error: { code: 'REPORT_CLOSED' } })),
      );
      const { el, fixture } = render(undefined, undefined, {
        ...REPORT,
        status: 'CLOSED',
        canReply: false,
      });
      choose(fixture, [pdf('a.pdf')]);
      await submit(fixture);
      expect(report).toHaveBeenCalledTimes(1);
      expect(el.querySelector('input[type=file]')).toBeNull();
      expect(el.querySelector('[data-testid="closed-note"]')).not.toBeNull();
    });

    it('aguardando resposta, com anexos e sem texto: avisa que o anexo sozinho não é resposta', () => {
      const { el, fixture } = render(undefined, undefined, undefined, [], {
        ...REPORT,
        status: 'AWAITING_REPORTER',
      });
      expect(el.querySelector('[data-testid="attachment-only-note"]')).toBeNull();
      choose(fixture, [pdf('a.pdf')]);
      expect(el.querySelector('[data-testid="attachment-only-note"]')?.textContent).toContain(
        'O anexo sozinho não conta como resposta.',
      );
      type(fixture, 'resposta');
      expect(el.querySelector('[data-testid="attachment-only-note"]')).toBeNull();
    });

    it('denúncia encerrada não oferece escolha de arquivo', () => {
      const closed = { ...REPORT, status: 'CLOSED' as const, canReply: false };
      const { el } = render(undefined, undefined, undefined, [], closed);
      expect(el.querySelector('input[type=file]')).toBeNull();
    });

    it('durante o envio dos anexos, o botão fica desabilitado e o andamento é anunciado', () => {
      const pending = new Subject<PublicAttachment>();
      upload.mockReturnValue(pending);
      const { el, fixture } = render();
      choose(fixture, [pdf('a.pdf'), pdf('b.pdf')]);
      (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
      fixture.detectChanges();
      expect(button(el, 'Enviar anexos')?.disabled).toBe(true);
      expect(el.textContent).toContain('Enviando os anexos: 1 de 2.');
    });
  });
});
