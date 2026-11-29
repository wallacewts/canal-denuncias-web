import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { ReportDraftState } from '../report-draft.state';
import { AttachmentsStep } from './attachments-step';

function setup() {
  TestBed.configureTestingModule({
    imports: [AttachmentsStep],
    providers: [ReportDraftState, provideRouter([])],
  });
  const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  const fixture = TestBed.createComponent(AttachmentsStep);
  fixture.detectChanges();
  return {
    fixture,
    el: fixture.nativeElement as HTMLElement,
    navigate,
    draft: TestBed.inject(ReportDraftState),
  };
}

describe('AttachmentsStep', () => {
  it('é opcional: segue para a identificação sem arquivos', () => {
    const { el, navigate } = setup();
    expect(el.querySelector('h1')?.textContent).toContain('Anexos');
    expect(el.textContent).toContain('metadados');
    [...el.querySelectorAll('button')].find((b) => b.textContent?.includes('Continuar'))!.click();
    expect(navigate).toHaveBeenCalledWith(['../identificacao'], expect.anything());
  });

  it('guarda os arquivos escolhidos no rascunho e mostra os já escolhidos ao voltar', () => {
    const { fixture, el, draft } = setup();
    const input = el.querySelector<HTMLInputElement>('input[type=file]')!;
    Object.defineProperty(input, 'files', { value: [new File(['%PDF'], 'prova.pdf')] });
    input.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(draft.attachments().map((f) => f.name)).toEqual(['prova.pdf']);
    expect(el.textContent).toContain('prova.pdf');
  });
});
