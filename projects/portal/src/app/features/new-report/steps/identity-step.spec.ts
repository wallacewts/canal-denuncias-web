import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { IDENTITY_TEXT_MAX, ReportDraftState } from '../report-draft.state';
import { IdentityStep } from './identity-step';

async function setup() {
  TestBed.configureTestingModule({
    imports: [IdentityStep],
    providers: [ReportDraftState, provideRouter([])],
  });
  const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  const fixture = TestBed.createComponent(IdentityStep);
  document.body.appendChild(fixture.nativeElement);
  fixture.detectChanges();
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  const draft = TestBed.inject(ReportDraftState);
  const submit = async () => {
    [...el.querySelectorAll('button')].find((b) => b.textContent?.includes('Continuar'))!.click();
    fixture.detectChanges();
    await fixture.whenStable();
  };
  const choose = async (choice: 'anonymous' | 'identified') => {
    draft.form.controls.identity.controls.choice.setValue(choice);
    fixture.detectChanges();
    await fixture.whenStable();
  };
  return { fixture, el, navigate, draft, submit, choose };
}

describe('IdentityStep', () => {
  it('começa em "Não quero me identificar", explica o lacre e segue sem campos', async () => {
    const { el, navigate, submit } = await setup();
    expect(el.textContent).toContain('lacrados');
    expect(el.textContent).toContain('outra pessoa aprova');
    expect(el.textContent).toContain('trilha de auditoria');
    expect(el.querySelector('input[type=text]')).toBeNull();
    await submit();
    expect(navigate).toHaveBeenCalledWith(['../revisao'], expect.anything());
  });

  it('identificada: sem nome não avança, mostra o erro e leva o foco ao campo', async () => {
    const { el, navigate, submit, choose } = await setup();
    await choose('identified');
    expect(el.querySelectorAll('input[type=text]')).toHaveLength(3);
    await submit();
    expect(navigate).not.toHaveBeenCalled();
    expect(el.textContent).toContain('Informe o seu nome.');
    expect(document.activeElement?.id).toBe('identity-name');
  });

  it('limite de 200 com contador e erro', async () => {
    const { fixture, el, draft, submit, choose, navigate } = await setup();
    await choose('identified');
    draft.form.controls.identity.controls.name.setValue('n'.repeat(IDENTITY_TEXT_MAX + 1));
    fixture.detectChanges();
    expect(el.textContent).toContain('201 de 200 caracteres');
    await submit();
    expect(el.textContent).toContain('Use no máximo 200 caracteres.');
    expect(navigate).not.toHaveBeenCalled();
    draft.form.controls.identity.controls.name.setValue('Fulana');
    await submit();
    expect(navigate).toHaveBeenCalledWith(['../revisao'], expect.anything());
  });

  it('campos sem atributo maxlength (o texto colado não é cortado em silêncio)', async () => {
    const { el, choose } = await setup();
    await choose('identified');
    for (const input of el.querySelectorAll('input[type=text]'))
      expect(input.hasAttribute('maxlength')).toBe(false);
  });

  it('escolheu se identificar, viu o erro e voltou para anônima: segue para a revisão', async () => {
    const { navigate, submit, choose } = await setup();
    await choose('identified');
    await submit();
    expect(navigate).not.toHaveBeenCalled();
    await choose('anonymous');
    await submit();
    expect(navigate).toHaveBeenCalledWith(['../revisao'], expect.anything());
  });
});
