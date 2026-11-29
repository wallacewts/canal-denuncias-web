import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { UPLOAD_TEXTS } from '../attachment-messages';
import { AttachmentsApi } from '../attachments.api';
import { attachment } from '../attachments.testing';
import type { StaffAttachment } from '../attachments.types';
import { AttachmentsPanel } from './attachments-panel';
import type { CaseResult } from './case-result';

const ID = '0193a7b0-0000-7000-8000-000000000001';
const STAFF = { type: 'STAFF' as const, user: { id: 'u1', name: 'Gina Gestora' } };

async function setup({ canWrite = true, closed = false } = {}) {
  TestBed.resetTestingModule();
  const lists: Subject<readonly StaffAttachment[]>[] = [];
  const downloads: Subject<Blob>[] = [];
  const uploads: { file: File; s: Subject<StaffAttachment> }[] = [];
  const api = {
    list: vi.fn(() => {
      const s = new Subject<readonly StaffAttachment[]>();
      lists.push(s);
      return s;
    }),
    download: vi.fn(() => {
      const s = new Subject<Blob>();
      downloads.push(s);
      return s;
    }),
    upload: vi.fn((_: string, file: File) => {
      const s = new Subject<StaffAttachment>();
      uploads.push({ file, s });
      return s;
    }),
  };
  TestBed.configureTestingModule({ providers: [{ provide: AttachmentsApi, useValue: api }] });
  const fixture = TestBed.createComponent(AttachmentsPanel);
  fixture.componentRef.setInput('reportId', ID);
  fixture.componentRef.setInput('canWrite', canWrite);
  fixture.componentRef.setInput('closed', closed);
  fixture.componentRef.setInput('active', false);
  const results: CaseResult[] = [];
  fixture.componentInstance.result.subscribe((r) => results.push(r));
  document.body.appendChild(fixture.nativeElement);
  fixture.detectChanges();
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  const render = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const activate = async () => {
    fixture.componentRef.setInput('active', true);
    await render();
  };
  const answer = async (items: readonly StaffAttachment[]) => {
    lists.at(-1)!.next(items);
    lists.at(-1)!.complete();
    await render();
  };
  const fail = async (s: { error: (e: unknown) => void }, status: number, body: unknown = null) => {
    s.error(new HttpErrorResponse({ status, error: body }));
    await render();
  };
  const items = () =>
    [...el.querySelectorAll('[data-testid="attachment-item"]')].map((i) =>
      i.textContent?.replace(/\s+/g, ' ').trim(),
    );
  const button = (label: string) =>
    [...el.querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === label || b.getAttribute('aria-label') === label,
    );
  const choose = async (file: File) => {
    const input = el.querySelector<HTMLInputElement>('input[type="file"]')!;
    Object.defineProperty(input, 'files', { value: [file], configurable: true });
    input.dispatchEvent(new Event('change'));
    await render();
  };
  const announced = () =>
    el.querySelector('[data-testid="attachments-announcer"]')?.textContent?.trim();
  const refusal = () => el.querySelector('[data-testid="attachment-refusal"]')?.textContent?.trim();
  return {
    el,
    fixture,
    api,
    lists,
    downloads,
    uploads,
    results,
    render,
    activate,
    answer,
    fail,
    items,
    button,
    choose,
    announced,
    refusal,
  };
}

const pdf = (name = 'relatorio.pdf', size = 10) =>
  new File([new Uint8Array(size)], name, { type: 'application/pdf' });

describe('AttachmentsPanel (feature 015, US1)', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('só busca ao abrir a aba; nome, tipo, tamanho, quem enviou, mensagem e o aviso do antivírus', async () => {
    const p = await setup();
    expect(p.api.list).not.toHaveBeenCalled();
    await p.activate();
    expect(p.api.list).toHaveBeenCalledWith(ID);
    await p.answer([
      attachment({ messageId: '0193a7b0-0000-7000-8002-000002000001' }),
      attachment({
        id: 'a2',
        name: '<b>foto</b>.png',
        mimeType: 'image/png',
        sizeBytes: 12_800,
        uploadedBy: STAFF,
      }),
    ]);
    const [first, second] = p.items();
    expect(first).toContain('anexo-1.pdf');
    expect(first).toContain('PDF · 2,4 MB');
    expect(first).toContain('Enviado por Denunciante em');
    expect(first).toContain('Veio com uma mensagem');
    expect(second).toContain('Imagem PNG · 12,5 KB');
    expect(second).toContain('Enviado por Gina Gestora em');
    expect(second).not.toContain('Veio com uma mensagem');
    expect(p.el.querySelector('b')).toBeNull();
    expect(p.el.querySelector('[data-testid="scan-notice"]')?.textContent).toContain(
      'Só ficam guardados os arquivos aprovados pelo antivírus.',
    );
    expect(p.button('Baixar anexo-1.pdf')).toBeTruthy();
    // Voltar à aba não busca de novo.
    p.fixture.componentRef.setInput('active', false);
    await p.activate();
    expect(p.api.list).toHaveBeenCalledTimes(1);
  });

  it('vazia, erro com "Tentar de novo", 404 e 410 encerram a tela', async () => {
    const p = await setup();
    await p.activate();
    await p.answer([]);
    expect(p.el.textContent).toContain('Nenhum anexo ainda.');
    const q = await setup();
    await q.activate();
    await q.fail(q.lists[0], 500);
    expect(q.el.querySelector('[role="alert"]')?.textContent).toContain(
      'Não foi possível carregar os anexos.',
    );
    q.button('Tentar de novo')!.click();
    expect(q.api.list).toHaveBeenCalledTimes(2);
    const r = await setup();
    await r.activate();
    await r.fail(r.lists[0], 404);
    expect(r.results).toEqual([{ kind: 'gone', view: 'not-found' }]);
    const s = await setup();
    await s.activate();
    await s.fail(s.lists[0], 410, { code: 'REPORT_SHREDDED' });
    expect(s.results).toEqual([{ kind: 'gone', view: 'shredded' }]);
  });

  it('baixa pelo Blob com o nome da lista, uma vez por clique, e anuncia', async () => {
    vi.useFakeTimers();
    const createObjectURL = vi.fn(() => 'blob:local/9');
    vi.stubGlobal('URL', { ...URL, createObjectURL, revokeObjectURL: vi.fn() });
    const names: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      names.push(this.download);
    });
    const p = await setup();
    await p.activate();
    await p.answer([attachment()]);
    p.button('Baixar anexo-1.pdf')!.click();
    p.button('Baixar anexo-1.pdf')!.click();
    await p.render();
    expect(p.api.download).toHaveBeenCalledTimes(1);
    expect(p.api.download).toHaveBeenCalledWith(ID, attachment().id);
    const blob = new Blob(['%PDF']);
    p.downloads[0].next(blob);
    p.downloads[0].complete();
    await p.render();
    expect(createObjectURL).toHaveBeenCalledWith(blob);
    expect(names).toEqual(['anexo-1.pdf']);
    expect(p.announced()).toBe('Download de anexo-1.pdf iniciado.');
  });

  it('download: 404 avisa e relê a lista; 410 encerra a tela', async () => {
    const p = await setup();
    await p.activate();
    await p.answer([attachment()]);
    p.button('Baixar anexo-1.pdf')!.click();
    await p.fail(p.downloads[0], 404);
    expect(p.refusal()).toBe('Não foi possível baixar este anexo. A lista foi atualizada.');
    expect(p.api.list).toHaveBeenCalledTimes(2);
    await p.answer([]);
    expect(p.refusal()).toBe('Não foi possível baixar este anexo. A lista foi atualizada.');
    const q = await setup();
    await q.activate();
    await q.answer([attachment()]);
    q.button('Baixar anexo-1.pdf')!.click();
    await q.fail(q.downloads[0], 410);
    expect(q.results).toEqual([{ kind: 'gone', view: 'shredded' }]);
  });

  it('envio só para quem trata a denúncia aberta, com o aviso; DPO e encerrada sem envio', async () => {
    const p = await setup();
    await p.activate();
    await p.answer([]);
    expect(p.button('Enviar arquivo')).toBeTruthy();
    expect(p.el.textContent).toContain('O arquivo fica só para a equipe; o denunciante não o vê.');
    expect(p.el.querySelector('input[type="file"]')?.getAttribute('accept')).toContain('.pdf');
    const dpo = await setup({ canWrite: false });
    await dpo.activate();
    await dpo.answer([]);
    expect(dpo.button('Enviar arquivo')).toBeUndefined();
    expect(dpo.el.querySelector('input[type="file"]')).toBeNull();
    const closed = await setup({ closed: true });
    await closed.activate();
    await closed.answer([]);
    expect(closed.button('Enviar arquivo')).toBeUndefined();
    expect(closed.el.textContent).toContain(
      'Esta denúncia foi encerrada e não aceita novos arquivos.',
    );
  });

  it('validação antes do envio: tipo, vazio e tamanho, sem chamar a API', async () => {
    const p = await setup();
    await p.activate();
    await p.answer([]);
    await p.choose(new File(['x'], 'planilha.xlsx'));
    expect(p.refusal()).toBe(UPLOAD_TEXTS.localType);
    await p.choose(pdf('vazio.pdf', 0));
    expect(p.refusal()).toBe(UPLOAD_TEXTS.empty);
    expect(p.api.upload).not.toHaveBeenCalled();
  });

  it('envio aceito: status de envio, item no fim, anúncio; o botão fica ocupado durante o envio', async () => {
    const p = await setup();
    await p.activate();
    await p.answer([attachment()]);
    await p.choose(pdf());
    expect(p.api.upload).toHaveBeenCalledWith(ID, p.uploads[0].file);
    expect(p.el.textContent).toContain('Enviando e verificando relatorio.pdf…');
    expect(p.button('Enviar arquivo')!.disabled).toBe(true);
    await p.choose(pdf('outro.pdf'));
    expect(p.api.upload).toHaveBeenCalledTimes(1);
    p.uploads[0].s.next(attachment({ id: 'n1', name: 'relatorio.pdf', uploadedBy: STAFF }));
    p.uploads[0].s.complete();
    await p.render();
    expect(p.items().at(-1)).toContain('relatorio.pdf');
    expect(p.announced()).toBe('Arquivo relatorio.pdf enviado.');
    expect(p.el.textContent).not.toContain('Enviando e verificando');
  });

  it('recusas do envio com mensagem própria; a lista continua', async () => {
    const cases: [number, unknown, string][] = [
      [415, { code: 'ATTACHMENT_TYPE_NOT_ALLOWED' }, UPLOAD_TEXTS.type],
      [422, { code: 'ATTACHMENT_INFECTED' }, UPLOAD_TEXTS.infected],
      [503, { code: 'ANTIVIRUS_UNAVAILABLE' }, UPLOAD_TEXTS.antivirus],
      [503, null, UPLOAD_TEXTS.unavailable],
    ];
    for (const [status, body, text] of cases) {
      const p = await setup();
      await p.activate();
      await p.answer([attachment()]);
      await p.choose(pdf());
      await p.fail(p.uploads[0].s, status, body);
      expect(p.refusal()).toBe(text);
      expect(p.items()).toHaveLength(1);
      expect(p.button('Enviar arquivo')!.disabled).toBe(false);
    }
  });

  it('denúncia encerrada no envio: mensagem, sem novo envio, estado do caso relido; 404 encerra a tela', async () => {
    const p = await setup();
    await p.activate();
    await p.answer([]);
    await p.choose(pdf());
    await p.fail(p.uploads[0].s, 409, { code: 'REPORT_CLOSED' });
    expect(p.refusal()).toBe(UPLOAD_TEXTS.closed);
    expect(p.results).toEqual([{ kind: 'refresh', message: '' }]);
    expect(p.button('Enviar arquivo')!.disabled).toBe(true);
    const q = await setup();
    await q.activate();
    await q.answer([]);
    await q.choose(pdf());
    await q.fail(q.uploads[0].s, 404);
    expect(q.results).toEqual([{ kind: 'gone', view: 'not-found' }]);
  });
});
