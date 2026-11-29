import { signal } from '@angular/core';
import { ConfirmDialog } from '@canal/shared';
import { type Observable, firstValueFrom, of } from 'rxjs';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AttachmentUploads, type UploadItem } from './attachment-uploads';
import { ProtocolIssuedPage } from './protocol-issued-page';
import { ReceiptState } from './receipt.state';

const RECEIPT = { protocol: 'DV-AB12C-3DE45', accessKey: 'AB12-CD34', receivedOn: '2026-11-28' };

function fakeUploads() {
  const items = signal<UploadItem[]>([]);
  const running = signal(false);
  return {
    items,
    running,
    sentCount: () => items().filter((i) => i.status === 'sent').length,
    failedCount: () => items().filter((i) => i.status === 'failed').length,
    cancel: vi.fn(),
  };
}

function setup(withReceipt = true, uploads = fakeUploads()) {
  TestBed.configureTestingModule({
    imports: [ProtocolIssuedPage],
    providers: [ReceiptState, provideRouter([]), { provide: AttachmentUploads, useValue: uploads }],
  });
  const navigateByUrl = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  const receipt = TestBed.inject(ReceiptState);
  if (withReceipt) receipt.set(RECEIPT);
  const fixture = TestBed.createComponent(ProtocolIssuedPage);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const button = (text: string) =>
    [...el.querySelectorAll('button')].find((b) => b.textContent?.includes(text))!;
  return { fixture, el, button, navigateByUrl, receipt, uploads };
}

describe('ProtocolIssuedPage', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('mostra protocolo, chave e data só com o dia, a partir da memória', () => {
    const { el } = setup();
    expect(el.querySelector('[data-testid=protocol]')?.textContent).toBe('DV-AB12C-3DE45');
    expect(el.querySelector('[data-testid=access-key]')?.textContent).toBe('AB12-CD34');
    expect(el.querySelector('[data-testid=received-on]')?.textContent).toBe('28/11/2026');
    expect(el.textContent).toContain('Não é possível recuperá-la');
  });

  it('sem comprovante, mostra só o aviso de que não pode mais ser exibido', () => {
    const { el } = setup(false);
    expect(el.textContent).toContain('O protocolo e a chave não podem mais ser exibidos');
    expect(el.querySelector('[data-testid=access-key]')).toBeNull();
  });

  it('"Concluir" exige a marcação; ao concluir, apaga o comprovante e volta ao início', () => {
    const { fixture, el, button, navigateByUrl, receipt } = setup();
    expect(button('Concluir').disabled).toBe(true);
    el.querySelector<HTMLInputElement>('input[type=checkbox]')!.click();
    fixture.detectChanges();
    expect(button('Concluir').disabled).toBe(false);
    button('Concluir').click();
    expect(receipt.receipt()).toBeNull();
    expect(navigateByUrl).toHaveBeenCalledWith('/');
  });

  it('copiar: sucesso anunciado', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });
    const { fixture, el, button } = setup();
    button('Copiar protocolo').click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(writeText).toHaveBeenCalledWith('DV-AB12C-3DE45');
    expect(el.querySelector('[role=status]')?.textContent).toContain('Protocolo copiado');
  });

  it('copiar sem área de transferência: orienta a copiar manualmente e o valor fica selecionável', async () => {
    vi.stubGlobal('navigator', { ...navigator, clipboard: undefined });
    const { fixture, el, button } = setup();
    button('Copiar chave').click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.querySelector('[role=status]')?.textContent).toContain('selecione o texto e copie');
  });

  it('copiar negado pelo navegador: mesma orientação', async () => {
    vi.stubGlobal('navigator', {
      ...navigator,
      clipboard: { writeText: vi.fn().mockRejectedValue(new Error('negado')) },
    });
    const { fixture, el, button } = setup();
    button('Copiar chave').click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(el.querySelector('[role=status]')?.textContent).toContain('selecione o texto e copie');
  });
});

describe('ProtocolIssuedPage.canLeave', () => {
  it('sem comprovante, sai sem perguntar', async () => {
    const { fixture } = setup(false);
    const result = fixture.componentInstance.canLeave();
    expect(result).toBe(true);
  });

  it('com comprovante, pergunta; confirmar apaga o comprovante', async () => {
    const { fixture, receipt } = setup();
    const confirm = TestBed.inject(ConfirmDialog);
    vi.spyOn(confirm, 'open').mockReturnValue(of(true));
    const result = fixture.componentInstance.canLeave();
    expect(await firstValueFrom(result as Observable<boolean>)).toBe(true);
    expect(receipt.receipt()).toBeNull();
  });

  it('com comprovante, cancelar mantém', async () => {
    const { fixture, receipt } = setup();
    vi.spyOn(TestBed.inject(ConfirmDialog), 'open').mockReturnValue(of(false));
    expect(await firstValueFrom(fixture.componentInstance.canLeave() as Observable<boolean>)).toBe(
      false,
    );
    expect(receipt.receipt()).not.toBeNull();
  });

  describe('anexos (PNEW-07)', () => {
    const item = (
      id: number,
      status: UploadItem['status'],
      failure: UploadItem['failure'] = null,
    ) => ({ id, name: `arquivo-${id}.pdf`, sizeBytes: 2048, status, failure }) satisfies UploadItem;

    it('sem anexos, não mostra a seção', () => {
      const { el } = setup();
      expect(el.querySelector('[aria-label="Envio dos anexos"]')).toBeNull();
    });

    it('mostra o andamento de cada anexo e anuncia o progresso', () => {
      const uploads = fakeUploads();
      uploads.items.set([item(0, 'sent'), item(1, 'sending'), item(2, 'pending')]);
      uploads.running.set(true);
      const { el } = setup(true, uploads);
      const list = el.querySelector('[aria-label="Envio dos anexos"]')!;
      expect(list.textContent).toContain('arquivo-0.pdf');
      expect(list.textContent).toContain('Enviado');
      expect(list.textContent).toContain('Enviando…');
      expect(list.textContent).toContain('Aguardando');
      expect(el.querySelector('mat-progress-bar')).not.toBeNull();
      expect(el.querySelector('[data-testid=uploads-status]')?.textContent).toContain(
        'Enviando os anexos: 2 de 3.',
      );
      // O protocolo e a chave aparecem durante o envio.
      expect(el.querySelector('[data-testid=access-key]')).not.toBeNull();
    });

    it('com falha, mostra o motivo e orienta a usar o acompanhamento', () => {
      const uploads = fakeUploads();
      uploads.items.set([item(0, 'sent'), item(1, 'failed', { reason: 'infected' })]);
      const { el } = setup(true, uploads);
      expect(el.textContent).toContain(
        'Não enviado: O antivírus encontrou uma ameaça neste arquivo, e ele não foi guardado.',
      );
      expect(el.querySelector('[data-testid=uploads-status]')?.textContent).toContain(
        '1 anexo não foi enviado.',
      );
      expect(el.querySelector('[data-testid=uploads-failed]')?.textContent).toContain(
        'podem ser enviados pelo acompanhamento',
      );
    });

    it('todos enviados: anuncia', () => {
      const uploads = fakeUploads();
      uploads.items.set([item(0, 'sent')]);
      const { el } = setup(true, uploads);
      expect(el.querySelector('[data-testid=uploads-status]')?.textContent).toContain(
        'Todos os anexos foram enviados.',
      );
      expect(el.querySelector('[data-testid=uploads-failed]')).toBeNull();
    });

    it('concluir durante o envio pede confirmação; ficar mantém tudo', () => {
      const uploads = fakeUploads();
      uploads.items.set([item(0, 'sending')]);
      uploads.running.set(true);
      const { fixture, el, button, navigateByUrl, receipt } = setup(true, uploads);
      const open = vi.spyOn(TestBed.inject(ConfirmDialog), 'open').mockReturnValue(of(false));
      el.querySelector<HTMLInputElement>('input[type=checkbox]')!.click();
      fixture.detectChanges();
      button('Concluir').click();
      expect(open).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Sair antes de terminar o envio dos anexos?' }),
      );
      expect(receipt.receipt()).not.toBeNull();
      expect(navigateByUrl).not.toHaveBeenCalled();
      open.mockReturnValue(of(true));
      button('Concluir').click();
      expect(uploads.cancel).toHaveBeenCalled();
      expect(receipt.receipt()).toBeNull();
      expect(navigateByUrl).toHaveBeenCalledWith('/');
    });

    it('sair durante o envio: a pergunta fala dos anexos; confirmar cancela o envio', async () => {
      const uploads = fakeUploads();
      uploads.items.set([item(0, 'sending')]);
      uploads.running.set(true);
      const { fixture } = setup(true, uploads);
      const open = vi.spyOn(TestBed.inject(ConfirmDialog), 'open').mockReturnValue(of(true));
      const result = fixture.componentInstance.canLeave() as Observable<boolean>;
      expect(await firstValueFrom(result)).toBe(true);
      expect(open).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Sair antes de terminar o envio dos anexos?' }),
      );
      expect(uploads.cancel).toHaveBeenCalled();
    });
  });
});
