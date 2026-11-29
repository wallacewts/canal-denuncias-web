import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Subject } from 'rxjs';
import { AttachmentUploads } from './attachment-uploads';
import { ReceiptState } from './receipt.state';
import { ReportDraftState } from './report-draft.state';
import { ReportSubmissionApi } from './report-submission.api';
import type { ReportReceipt } from './report-submission.model';
import { ReviewPage } from './review-page';

const RECEIPT: ReportReceipt = {
  protocol: 'DV-AB12C-3DE45',
  accessKey: 'K',
  receivedOn: '2026-11-28',
};

function setup() {
  return setupWith(() => undefined);
}

function setupWith(patch: (draft: ReportDraftState) => void) {
  const response = new Subject<ReportReceipt>();
  const api = { submit: vi.fn(() => response) };
  const uploads = { start: vi.fn() };
  TestBed.configureTestingModule({
    imports: [ReviewPage],
    providers: [
      ReportDraftState,
      ReceiptState,
      provideRouter([]),
      { provide: ReportSubmissionApi, useValue: api },
      { provide: AttachmentUploads, useValue: uploads },
    ],
  });
  const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  const draft = TestBed.inject(ReportDraftState);
  draft.form.patchValue({
    reporterType: { type: 'EMPLOYEE' },
    category: { code: 'A' },
    content: { description: 'Relato <b>curto</b> '.padEnd(100, 'x'), location: 'Sala 3' },
  });
  draft.categoryName.set('Vazamento de dados');
  patch(draft);
  const fixture = TestBed.createComponent(ReviewPage);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const send = () =>
    [...el.querySelectorAll('button')].find((b) =>
      /Enviar denúncia|Tentar de novo/.test(b.textContent ?? ''),
    )!;
  return {
    fixture,
    el,
    api,
    uploads,
    response,
    navigate,
    draft,
    send,
    receipt: TestBed.inject(ReceiptState),
  };
}

describe('ReviewPage', () => {
  it('mostra tudo o que será enviado, como texto (sem interpretar HTML)', () => {
    const { el } = setup();
    expect(el.textContent).toContain('Colaborador');
    expect(el.textContent).toContain('Vazamento de dados');
    expect(el.textContent).toContain('Relato <b>curto</b>');
    expect(el.querySelector('b')).toBeNull();
    expect(el.textContent).toContain('Sala 3');
  });

  it('tem um link de edição para cada etapa', () => {
    const { el } = setup();
    const links = [...el.querySelectorAll('a')].map((a) => a.textContent?.trim());
    for (const label of [
      'Editar tipo de denunciante',
      'Editar categoria',
      'Editar relato',
      'Editar envolvidos',
      'Editar anexos',
      'Editar identificação',
    ]) {
      expect(links).toContain(label);
    }
  });

  it('o aviso de privacidade vem antes do botão de enviar', () => {
    const { el, send } = setup();
    const privacy = [...el.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('aviso de privacidade'),
    )!;
    expect(privacy.compareDocumentPosition(send()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('envia uma vez só e desabilita o botão durante o envio', () => {
    const { fixture, api, send } = setup();
    send().click();
    send().click();
    fixture.detectChanges();
    expect(api.submit).toHaveBeenCalledTimes(1);
    expect(send().disabled).toBe(true);
  });

  it('com sucesso, guarda o comprovante, apaga o rascunho e vai para o protocolo', () => {
    const { fixture, response, navigate, draft, send, receipt } = setup();
    send().click();
    response.next(RECEIPT);
    response.complete();
    fixture.detectChanges();
    expect(receipt.receipt()).toEqual(RECEIPT);
    expect(draft.hasData()).toBe(false);
    expect(navigate).toHaveBeenCalledWith(['../protocolo'], expect.anything());
  });

  it.each([502, 503, 504])(
    'indisponível (%i): mensagem de indisponibilidade, rascunho intacto e reenvio do mesmo rascunho',
    (status) => {
      const { fixture, el, api, response, navigate, draft, send } = setup();
      send().click();
      response.error(new HttpErrorResponse({ status, error: { statusCode: status } }));
      fixture.detectChanges();
      const alerts = el.querySelectorAll('[role="alert"]');
      expect(alerts).toHaveLength(1);
      expect(alerts[0].textContent).toContain(
        'O canal está indisponível no momento. O seu rascunho continua aqui: tente enviar de novo mais tarde.',
      );
      expect(draft.hasData()).toBe(true);
      expect(navigate).not.toHaveBeenCalled();
      const first = (api.submit.mock.calls as unknown[][])[0][0];
      send().click();
      expect(api.submit).toHaveBeenCalledTimes(2);
      expect((api.submit.mock.calls as unknown[][])[1][0]).toEqual(first);
    },
  );

  it.each([
    [500, 'Não foi possível enviar. O seu rascunho continua aqui'],
    [409, 'Não foi possível registrar a denúncia agora'],
    [413, 'A denúncia ficou maior do que o canal aceita'],
  ])('erro %i: mensagem genérica, rascunho intacto e "Tentar de novo"', (status, message) => {
    const { fixture, el, response, navigate, draft, send } = setup();
    send().click();
    response.error(
      new HttpErrorResponse({
        status,
        error: { statusCode: status, code: 'PROTOCOL_UNAVAILABLE', message: 'Relato <b>curto</b>' },
      }),
    );
    fixture.detectChanges();
    const alert = el.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain(message);
    expect(alert?.textContent).not.toContain('Relato');
    expect(alert?.textContent).not.toContain('PROTOCOL_UNAVAILABLE');
    expect(draft.hasData()).toBe(true);
    expect(navigate).not.toHaveBeenCalled();
    expect(send().textContent).toContain('Tentar de novo');
    expect(send().disabled).toBe(false);
  });

  it('anexos: "Nenhum arquivo." ou a quantidade e os nomes; no 201, entrega os arquivos ao envio', () => {
    TestBed.resetTestingModule();
    const first = setup();
    expect(first.el.textContent).toContain('Nenhum arquivo.');
    TestBed.resetTestingModule();
    const { fixture, el, draft, send, response, uploads } = setupWith((d) =>
      d.setAttachments([new File(['%PDF'], 'prova <b>1</b>.pdf'), new File(['x'], 'b.txt')]),
    );
    expect(el.textContent).toContain('2 arquivos');
    expect(el.textContent).toContain('prova <b>1</b>.pdf (4 bytes)');
    const files = draft.attachments();
    send().click();
    response.next(RECEIPT);
    fixture.detectChanges();
    expect(uploads.start).toHaveBeenCalledWith(RECEIPT, files);
    expect(draft.attachments()).toEqual([]);
  });

  it('identificação: anônima por padrão; identificada mostra os dados informados', () => {
    const anonymous = setup();
    expect(anonymous.el.textContent).toContain('Você não quer se identificar.');
    TestBed.resetTestingModule();
    const { el } = setupWith((d) => {
      d.form.controls.identity.controls.choice.setValue('identified');
      d.form.controls.identity.patchValue({ name: 'Fulana', contact: 'f@x.test' });
    });
    expect(el.textContent).toContain('Você se identificou.');
    expect(el.textContent).toContain('Fulana');
    expect(el.textContent).toContain('f@x.test');
    expect(el.textContent).not.toContain('Cargo');
  });

  it('503 IDENTITY_SERVICE_UNAVAILABLE: mensagem própria, rascunho intacto; 503 sem código continua com a de indisponível', () => {
    const { fixture, el, response, draft, send } = setup();
    send().click();
    response.error(
      new HttpErrorResponse({
        status: 503,
        error: { statusCode: 503, code: 'IDENTITY_SERVICE_UNAVAILABLE' },
      }),
    );
    fixture.detectChanges();
    expect(el.querySelector('[role="alert"]')?.textContent).toContain(
      'Não foi possível guardar a sua identificação agora, e nada foi enviado.',
    );
    expect(el.querySelector('[role="alert"]')?.textContent).toContain(
      'edite a identificação para enviar sem se identificar',
    );
    expect(draft.hasData()).toBe(true);
  });
});
