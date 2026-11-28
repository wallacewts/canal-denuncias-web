import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { Subject } from 'rxjs';
import { AuditApi } from './audit.api';
import { AuditVerificationPanel } from './audit-verification-panel';
import type { VerificationResult } from './audit.types';

/** Verificação de integridade (BAUD-02; research R7; contracts/audit-screens.md). */
describe('AuditVerificationPanel', () => {
  async function setup() {
    const responses: Subject<VerificationResult>[] = [];
    const api = {
      verify: vi.fn(() => {
        const r = new Subject<VerificationResult>();
        responses.push(r);
        return r;
      }),
    };
    TestBed.configureTestingModule({ providers: [{ provide: AuditApi, useValue: api }] });
    const fixture = TestBed.createComponent(AuditVerificationPanel);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const render = async () => {
      fixture.detectChanges();
      await fixture.whenStable();
    };
    const button = () =>
      [...el.querySelectorAll('button')].find(
        (b) => b.textContent?.trim() === 'Verificar integridade',
      )!;
    const finish = async (result: VerificationResult) => {
      responses.at(-1)!.next(result);
      responses.at(-1)!.complete();
      await render();
    };
    return { fixture, el, api, responses, render, button, finish };
  }
  const text = (el: Element | null | undefined) => el?.textContent?.replace(/\s+/g, ' ').trim();

  it('parado: explicação e botão; verificando: botão indisponível, progresso e um único pedido', async () => {
    const { el, api, button, render } = await setup();
    expect(el.querySelector('h2')?.textContent?.trim()).toBe('Integridade da cadeia');
    expect(el.textContent).toContain(
      'Confere se algum registro da trilha foi alterado ou removido.',
    );
    button().click();
    await render();
    expect(button().disabled).toBe(true);
    expect(el.querySelector('lib-loading-state')?.textContent).toContain(
      'Verificando a integridade da cadeia…',
    );
    button().click();
    expect(api.verify).toHaveBeenCalledTimes(1);
  });

  it('íntegra: quantidade com separador de milhar e horário, em status', async () => {
    const { el, button, render, finish } = await setup();
    button().click();
    await render();
    await finish({ ok: true, checked: 1234, firstBrokenId: null, anchoredAt: null });
    const result = el.querySelector('[data-testid="verification-result"]');
    expect(result?.getAttribute('role')).toBe('status');
    expect(text(result?.querySelector('lib-status-chip'))).toBe('Cadeia íntegra');
    expect(text(result)).toMatch(
      /1\.234 registros verificados em \d{2}\/\d{2}\/\d{4} \d{2}:\d{2}:\d{2}\./,
    );
    expect(button().disabled).toBe(false);
  });

  it('singular, divergência em alerta e âncora', async () => {
    const { el, button, render, finish } = await setup();
    button().click();
    await render();
    await finish({ ok: true, checked: 1, firstBrokenId: null, anchoredAt: '41' });
    let result = el.querySelector('[data-testid="verification-result"]');
    expect(text(result)).toContain('1 registro verificado em');
    expect(text(result)).toContain(
      'A verificação partiu do registro nº 41, o primeiro depois do último expurgo.',
    );
    button().click();
    await render();
    await finish({ ok: false, checked: 41, firstBrokenId: '42', anchoredAt: null });
    result = el.querySelector('[data-testid="verification-result"]');
    expect(result?.getAttribute('role')).toBe('alert');
    expect(text(result?.querySelector('lib-status-chip'))).toBe('Cadeia com divergência');
    expect(text(result?.querySelector('.broken'))).toBe('Primeiro registro divergente: nº 42');
    expect(text(result)).toContain('41 registros verificados antes dele.');
    expect(text(result)).not.toContain('expurgo');
  });

  it('erro: volta ao estado parado, sem resultado', async () => {
    const { el, responses, button, render } = await setup();
    button().click();
    await render();
    responses[0].error(new HttpErrorResponse({ status: 500 }));
    await render();
    expect(button().disabled).toBe(false);
    expect(el.querySelector('lib-loading-state')).toBeNull();
    expect(el.querySelector('[data-testid="verification-result"]')).toBeNull();
  });

  it('sair durante a verificação descarta a resposta', async () => {
    const { fixture, responses, button, render } = await setup();
    button().click();
    await render();
    fixture.destroy();
    expect(responses[0].observed).toBe(false);
  });
});
