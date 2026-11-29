import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AttachmentPicker } from './attachment-picker';
import { MAX_ATTACHMENT_BYTES } from './attachment-rules';

@Component({
  imports: [AttachmentPicker],
  template: `<app-attachment-picker [(files)]="files" [notes]="notes()" [locked]="locked()" />`,
})
class Host {
  readonly files = signal<readonly File[]>([]);
  readonly notes = signal<ReadonlyMap<File, string>>(new Map());
  readonly locked = signal(false);
}

const file = (name: string, size = 4, type = '') =>
  new File([new Uint8Array(size)], name, { type });

function setup() {
  const fixture = TestBed.createComponent(Host);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const choose = (files: File[]) => {
    const input = el.querySelector<HTMLInputElement>('input[type=file]')!;
    // jsdom não tem DataTransfer: a lista escolhida entra como a propriedade `files` do input.
    Object.defineProperty(input, 'files', { value: files, configurable: true });
    input.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  };
  return { fixture, el, host: fixture.componentInstance, choose };
}

describe('AttachmentPicker', () => {
  it('mostra o aviso de metadados, as regras e o botão com rótulo; o input aceita só os tipos', () => {
    const { el } = setup();
    expect(el.textContent).toContain('metadados dos arquivos');
    expect(el.textContent).toContain('Até 5 arquivos, de até 10 MB cada');
    expect(el.querySelector('button')?.textContent).toContain('Escolher arquivos');
    const input = el.querySelector<HTMLInputElement>('input[type=file]')!;
    expect(input.multiple).toBe(true);
    expect(input.accept).toContain('.pdf');
    expect(input.accept).toContain('image/jpeg');
  });

  it('adiciona válidos, anuncia e recusa os demais com o motivo, sem perder os já escolhidos', () => {
    const { el, host, choose } = setup();
    choose([file('relato.pdf')]);
    choose([
      file('foto.png'),
      file('programa.exe'),
      file('vazio.txt', 0),
      file('grande.pdf', MAX_ATTACHMENT_BYTES + 1),
    ]);
    expect(host.files().map((f) => f.name)).toEqual(['relato.pdf', 'foto.png']);
    expect(el.querySelector('[role=status]')?.textContent).toBe('1 arquivo adicionado.');
    const rejected = el.querySelector('[role=alert]')?.textContent ?? '';
    expect(rejected).toContain('programa.exe: tipo não aceito');
    expect(rejected).toContain('vazio.txt: o arquivo está vazio.');
    expect(rejected).toContain('grande.pdf: passa de 10 MB.');
    expect(el.querySelectorAll('li').length).toBeGreaterThanOrEqual(2);
  });

  it('no limite de 5, desabilita a escolha e recusa os excedentes', () => {
    const { el, host, choose } = setup();
    choose(['1', '2', '3', '4', '5', '6'].map((n) => file(`${n}.pdf`)));
    expect(host.files().length).toBe(5);
    expect(el.querySelector('[role=alert]')?.textContent).toContain('6.pdf: não cabe');
    const button = [...el.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Escolher'),
    );
    expect(button?.disabled).toBe(true);
    expect(el.textContent).toContain('Você chegou ao limite de 5 arquivos.');
  });

  it('remove pelo botão com o nome e leva o foco ao próximo; vazio, ao botão de escolha', async () => {
    const { fixture, el, host, choose } = setup();
    choose([file('a.pdf'), file('b.pdf')]);
    const removeA = [...el.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Remover a.pdf'),
    )!;
    removeA.click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(host.files().map((f) => f.name)).toEqual(['b.pdf']);
    expect(document.activeElement?.textContent).toContain('Remover b.pdf');
  });

  it('mostra o motivo de cada arquivo recusado pela API e trava durante o envio', () => {
    const { fixture, el, host } = setup();
    const f = file('a.pdf');
    host.files.set([f]);
    host.notes.set(new Map([[f, 'O arquivo passa de 10 MB.']]));
    host.locked.set(true);
    fixture.detectChanges();
    expect(el.textContent).toContain('Não enviado: O arquivo passa de 10 MB.');
    expect([...el.querySelectorAll('button')].every((b) => b.disabled)).toBe(true);
  });
});
