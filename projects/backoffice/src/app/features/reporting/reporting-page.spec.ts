import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Subject } from 'rxjs';
import { ReportingApi } from './reporting.api';
import { ReportingPage } from './reporting-page';
import { defaultPeriod, todayInSaoPaulo, type Period } from './reporting-period';
import { monthlyOf, summaryOf } from './reporting.testing';
import type { MonthlySeries, ReportingSummary } from './reporting.types';

interface Pending<T> {
  period?: Period;
  response: Subject<T>;
}

async function setup(url = '/relatorios') {
  const summaries: Pending<ReportingSummary>[] = [];
  const monthlies: Pending<MonthlySeries>[] = [];
  const exports: Pending<Blob>[] = [];
  const api = {
    summary: vi.fn((period: Period) => {
      const response = new Subject<ReportingSummary>();
      summaries.push({ period, response });
      return response;
    }),
    monthly: vi.fn(() => {
      const response = new Subject<MonthlySeries>();
      monthlies.push({ response });
      return response;
    }),
    exportCsv: vi.fn((period: Period) => {
      const response = new Subject<Blob>();
      exports.push({ period, response });
      return response;
    }),
  };
  TestBed.configureTestingModule({
    providers: [
      provideRouter([{ path: 'relatorios', component: ReportingPage }]),
      { provide: ReportingApi, useValue: api },
    ],
  });
  const harness = await RouterTestingHarness.create(url);
  const el = harness.routeNativeElement as HTMLElement;
  const render = async () => {
    harness.detectChanges();
    await harness.fixture.whenStable();
    harness.detectChanges();
  };
  await render();
  const done = async <T>(p: Pending<T>, value: T) => {
    p.response.next(value);
    p.response.complete();
    await render();
  };
  const fail = async <T>(p: Pending<T>, status: number) => {
    p.response.error(new HttpErrorResponse({ status }));
    await render();
  };
  const button = (name: string) =>
    [...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === name)!;
  return { el, api, harness, summaries, monthlies, exports, render, done, fail, button };
}

let restoreUrl = () => undefined as void;

/** Downloads pelo `downloadFile` da lib: âncora com `download` e URL do Blob (como no teste dos anexos). */
function spyDownloads() {
  const blobs: Blob[] = [];
  const names: string[] = [];
  // Só as duas funções do Blob: o Router precisa do construtor `URL` de verdade.
  const original = { create: URL.createObjectURL, revoke: URL.revokeObjectURL };
  URL.createObjectURL = vi.fn((blob: Blob) => (blobs.push(blob), 'blob:local/1'));
  URL.revokeObjectURL = vi.fn();
  restoreUrl = () => {
    URL.createObjectURL = original.create;
    URL.revokeObjectURL = original.revoke;
  };
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    names.push(this.download);
  });
  return { blobs, names };
}

describe('ReportingPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    restoreUrl();
  });

  describe('indicadores (US2)', () => {
    it('sem período na URL: os últimos 30 dias; mostra os indicadores', async () => {
      const { el, summaries, done } = await setup();
      expect(summaries).toHaveLength(1);
      expect(summaries[0].period).toEqual(defaultPeriod(todayInSaoPaulo()));
      expect(el.querySelector('[data-testid="summary"] [role="status"]')).not.toBeNull();
      await done(summaries[0], summaryOf());
      expect(el.querySelector('[data-testid="total"]')?.textContent?.trim()).toBe('42');
    });

    it('período da URL vai para a API; aplicar outro navega e descarta a resposta antiga', async () => {
      const { el, summaries, done, harness, render } = await setup(
        '/relatorios?from=2026-01-01&to=2026-01-31',
      );
      expect(summaries[0].period).toEqual({ from: '2026-01-01', to: '2026-01-31' });
      await TestBed.inject(Router).navigateByUrl('/relatorios?from=2026-02-01&to=2026-02-28');
      await render();
      expect(summaries).toHaveLength(2);
      expect(summaries[1].period).toEqual({ from: '2026-02-01', to: '2026-02-28' });
      await done(summaries[0], summaryOf({ total: 999 }));
      expect(el.textContent).not.toContain('999');
      await done(summaries[1], summaryOf());
      expect(el.querySelector('[data-testid="total"]')?.textContent?.trim()).toBe('42');
      expect(harness.routeNativeElement).toBeTruthy();
    });

    it('o formulário aplica o período pela query string', async () => {
      const { el, render } = await setup();
      const router = TestBed.inject(Router);
      const from = el.querySelector<HTMLInputElement>('#reporting-from')!;
      const to = el.querySelector<HTMLInputElement>('#reporting-to')!;
      from.value = '2026-03-01';
      from.dispatchEvent(new Event('input'));
      to.value = '2026-03-31';
      to.dispatchEvent(new Event('input'));
      el.querySelector<HTMLButtonElement>('app-reporting-period-form button')!.click();
      await render();
      expect(router.url).toBe('/relatorios?from=2026-03-01&to=2026-03-31');
    });

    it('período vazio: estado vazio; 400: mensagem do período; falha: "Tentar de novo"', async () => {
      const { el, summaries, done, fail, button, api } = await setup();
      await done(summaries[0], summaryOf({ total: 0 }));
      expect(el.textContent).toContain('Nenhuma denúncia recebida neste período');
      await TestBed.inject(Router).navigateByUrl('/relatorios?from=2026-01-01&to=2026-01-31');
      await fail(summaries.at(-1)!, 400);
      expect(el.textContent).toContain('O período não foi aceito.');
      await TestBed.inject(Router).navigateByUrl('/relatorios?from=2026-01-02&to=2026-01-31');
      await fail(summaries.at(-1)!, 503);
      expect(el.textContent).toContain('Não foi possível carregar os indicadores.');
      button('Tentar de novo').click();
      expect(api.summary).toHaveBeenCalledTimes(4);
      await done(summaries.at(-1)!, summaryOf());
      expect(el.querySelector('[data-testid="total"]')).not.toBeNull();
    });
  });

  describe('série mensal (US3)', () => {
    it('uma consulta ao abrir, independente do período, com gráfico e tabela', async () => {
      const { el, monthlies, done, render } = await setup();
      expect(monthlies).toHaveLength(1);
      await done(monthlies[0], monthlyOf());
      expect(el.querySelector('[data-testid="monthly-chart"]')).not.toBeNull();
      expect(el.querySelector('[data-testid="monthly-table"]')).not.toBeNull();
      await TestBed.inject(Router).navigateByUrl('/relatorios?from=2026-01-01&to=2026-01-31');
      await render();
      expect(monthlies).toHaveLength(1);
    });

    it('falha da série não derruba os indicadores; "Tentar de novo" refaz só a série', async () => {
      const { el, monthlies, summaries, done, fail, api } = await setup();
      await fail(monthlies[0], 500);
      await done(summaries[0], summaryOf());
      expect(el.textContent).toContain('Não foi possível carregar a série mensal.');
      expect(el.querySelector('[data-testid="total"]')).not.toBeNull();
      const retry = el.querySelector<HTMLButtonElement>('[data-testid="monthly"] button')!;
      retry.click();
      expect(api.monthly).toHaveBeenCalledTimes(2);
      expect(api.summary).toHaveBeenCalledTimes(1);
    });
  });

  describe('exportação (US4)', () => {
    it('exporta o período aplicado, não o rascunho; nome do arquivo; botão indisponível; anúncio', async () => {
      const download = spyDownloads();
      const { el, exports, done, render, button } = await setup(
        '/relatorios?from=2026-01-01&to=2026-01-31',
      );
      const from = el.querySelector<HTMLInputElement>('#reporting-from')!;
      from.value = '2025-06-01';
      from.dispatchEvent(new Event('input'));
      button('Exportar CSV').click();
      await render();
      expect(exports).toHaveLength(1);
      expect(exports[0].period).toEqual({ from: '2026-01-01', to: '2026-01-31' });
      const busy = el.querySelector<HTMLButtonElement>('[data-testid="export"]')!;
      expect(busy.disabled).toBe(true);
      expect(busy.textContent?.trim()).toBe('Exportando…');
      busy.click();
      expect(exports).toHaveLength(1);
      const blob = new Blob(['date,metric,group,count'], { type: 'text/csv' });
      await done(exports[0], blob);
      expect(download.names).toEqual(['indicadores-2026-01-01-a-2026-01-31.csv']);
      expect(download.blobs).toEqual([blob]);
      expect(el.querySelector('[data-testid="announcer"]')?.textContent).toBe('Arquivo exportado.');
      expect(el.querySelector<HTMLButtonElement>('[data-testid="export"]')!.disabled).toBe(false);
    });

    it('400 e falha com as mensagens perto do botão', async () => {
      spyDownloads();
      const { el, exports, fail, button, render } = await setup();
      button('Exportar CSV').click();
      await render();
      await fail(exports[0], 400);
      expect(el.querySelector('.export')?.textContent).toContain('O período não foi aceito.');
      button('Exportar CSV').click();
      await render();
      await fail(exports[1], 500);
      expect(el.querySelector('.export')?.textContent).toContain('Não foi possível exportar.');
    });

    it('sair da tela durante a exportação: nada é baixado', async () => {
      const download = spyDownloads();
      const { exports, button, render, harness } = await setup();
      button('Exportar CSV').click();
      await render();
      harness.fixture.destroy();
      exports[0].response.next(new Blob(['x']));
      expect(download.names).toEqual([]);
    });
  });
});
