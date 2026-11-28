import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { Router, provideRouter } from '@angular/router';
import { Subject, of } from 'rxjs';
import { ReportInboxPage } from './report-inbox-page';
import { ReportsApi } from './reports.api';
import { summary } from './reports.testing';
import type { ReportCategory, ReportFilters, ReportPage } from './reports.types';

interface Call {
  filters: ReportFilters;
  after: string | null;
  response: Subject<ReportPage>;
}

async function setup(url = '/denuncias') {
  const calls: Call[] = [];
  const categories = new Subject<readonly ReportCategory[]>();
  const api = {
    categories: vi.fn(() => categories),
    list: vi.fn((filters: ReportFilters, after: string | null = null) => {
      const response = new Subject<ReportPage>();
      calls.push({ filters, after, response });
      return response;
    }),
  };
  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        { path: 'denuncias', component: ReportInboxPage },
        { path: 'denuncias/:id', children: [] },
      ]),
      { provide: ReportsApi, useValue: api },
    ],
  });
  const router = TestBed.inject(Router);
  await router.navigateByUrl(url);
  const fixture = TestBed.createComponent(ReportInboxPage);
  document.body.appendChild(fixture.nativeElement);
  fixture.detectChanges();
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  const render = async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const respond = async (page: ReportPage, index = calls.length - 1) => {
    calls[index].response.next(page);
    calls[index].response.complete();
    await render();
  };
  const fail = async (status: number, index = calls.length - 1) => {
    calls[index].response.error(new HttpErrorResponse({ status }));
    await render();
  };
  const button = (text: string) =>
    [...el.querySelectorAll('button')].find((b) => b.textContent?.includes(text));
  const rows = () => [...el.querySelectorAll('[data-testid="report-row"]')];
  const loadCategories = async (items: readonly ReportCategory[] | 'error') => {
    if (items === 'error') categories.error(new HttpErrorResponse({ status: 500 }));
    else {
      categories.next(items);
      categories.complete();
    }
    await render();
  };
  return { fixture, el, api, calls, router, respond, fail, render, button, rows, loadCategories };
}

describe('ReportInboxPage (US1)', () => {
  it('mostra a tabela com as colunas e os rótulos, na ordem da API', async () => {
    const { el, respond, rows } = await setup();
    await respond({
      items: [
        summary(1, { overdue: true, dueAt: '2026-11-01T12:00:00.000Z' }),
        summary(2, {
          priority: null,
          assignedTo: null,
          reporterType: 'THIRD_PARTY',
          status: 'IN_TRIAGE',
        }),
        summary(3, { status: 'AWAITING_REPORTER', dueAt: null }),
        summary(4, { status: 'CONCLUDED', dueAt: null }),
      ],
      nextCursor: null,
    });
    const headers = [...el.querySelectorAll('th[scope="col"]')].map((th) => th.textContent?.trim());
    expect(headers).toEqual([
      'Protocolo',
      'Categoria',
      'Tipo de denunciante',
      'Status',
      'Prioridade',
      'Responsável',
      'Recebida em',
      'Prazo',
    ]);
    expect(el.querySelector('caption')?.textContent).toContain('Denúncias');
    const region = el.querySelector('[role="region"]');
    expect(region?.getAttribute('aria-label')).toBe('Tabela de denúncias');
    expect(region?.getAttribute('tabindex')).toBe('0');
    expect(rows().map((r) => r.querySelector('a')?.textContent?.trim())).toEqual([
      'DV-AB12C-00001',
      'DV-AB12C-00002',
      'DV-AB12C-00003',
      'DV-AB12C-00004',
    ]);
    expect(rows()[0].textContent).toContain('Vencida');
    expect(rows()[1].textContent).toContain('Sem prioridade');
    expect(rows()[1].textContent).toContain('Sem responsável');
    expect(rows()[1].textContent).toContain('Terceiro');
    expect(rows()[1].textContent).toContain('Em triagem');
    expect(rows()[2].textContent).toContain('Suspenso (aguardando o denunciante)');
    expect(rows()[3].textContent).toContain('Sem prazo');
    expect(rows()[0].textContent).toMatch(/20\/11\/2026 \d{2}:\d{2}:\d{2}/);
  });

  it('o protocolo é o link para o detalhe pelo id interno (nunca pelo protocolo)', async () => {
    const { respond, rows } = await setup();
    await respond({ items: [summary(7)], nextCursor: null });
    const link = rows()[0].querySelector('a')!;
    expect(link.getAttribute('href')).toBe('/denuncias/0193a7b0-0000-7000-8000-000000000007');
  });

  it('"Carregar mais" acrescenta sem repetir, anuncia, some sem cursor e não busca duas vezes', async () => {
    const { el, calls, respond, button, rows, render } = await setup();
    await respond({ items: [summary(1), summary(2)], nextCursor: 'C1' });
    button('Carregar mais')!.click();
    button('Carregar mais')!.click();
    await render();
    expect(calls.length).toBe(2);
    expect(calls[1].after).toBe('C1');
    await respond({ items: [summary(3)], nextCursor: null });
    expect(rows().length).toBe(3);
    expect(button('Carregar mais')).toBeUndefined();
    expect(el.querySelector('[data-testid="announcer"]')?.textContent).toContain(
      '1 denúncia carregada',
    );
    // Sem o botão, o foco vai para a primeira linha nova.
    expect(document.activeElement).toBe(rows()[2].querySelector('a'));
  });

  it('cursor recusado (400) recomeça do início com aviso', async () => {
    const { el, calls, respond, fail, button, render } = await setup();
    await respond({ items: [summary(1)], nextCursor: 'VELHO' });
    button('Carregar mais')!.click();
    await render();
    await fail(400);
    expect(calls.length).toBe(3);
    expect(calls[2].after).toBeNull();
    expect(el.querySelector('[data-testid="announcer"]')?.textContent).toContain(
      'A lista recomeçou do início.',
    );
  });

  it('erro no "Carregar mais" mantém as denúncias e oferece "Tentar de novo"', async () => {
    const { calls, respond, fail, button, rows, render } = await setup();
    await respond({ items: [summary(1)], nextCursor: 'C1' });
    button('Carregar mais')!.click();
    await render();
    await fail(500);
    expect(rows().length).toBe(1);
    button('Tentar de novo')!.click();
    await render();
    expect(calls.at(-1)!.after).toBe('C1');
  });

  it('erro ao abrir: mensagem e "Tentar de novo"; vazia: mensagem de caixa vazia', async () => {
    const { el, calls, fail, respond, button, render } = await setup();
    await fail(500);
    expect(el.textContent).toContain('Não foi possível carregar as denúncias.');
    button('Tentar de novo')!.click();
    await render();
    expect(calls.length).toBe(2);
    await respond({ items: [], nextCursor: null });
    expect(el.textContent).toContain('Nenhuma denúncia por aqui.');
  });
});

describe('ReportInboxPage (US2, filtros)', () => {
  it('lê os filtros da URL ao abrir e ignora valores desconhecidos', async () => {
    const { calls, el } = await setup('/denuncias?status=IN_TRIAGE&priority=URGENTE&overdue=true');
    expect(calls[0].filters).toEqual({
      status: 'IN_TRIAGE',
      categoryId: null,
      priority: null,
      mine: false,
      overdue: true,
    });
    expect((el.querySelector('#filter-status') as HTMLSelectElement).value).toBe('IN_TRIAGE');
    expect((el.querySelector('#filter-priority') as HTMLSelectElement).value).toBe('');
  });

  it('cada filtro vai para a query string e recomeça a lista; página antiga é descartada', async () => {
    const { el, calls, router, render, respond, rows } = await setup();
    const select = el.querySelector('#filter-status') as HTMLSelectElement;
    select.value = 'RECEIVED';
    select.dispatchEvent(new Event('change'));
    await render();
    expect(router.url).toBe('/denuncias?status=RECEIVED');
    expect(calls.at(-1)!.filters.status).toBe('RECEIVED');
    expect(calls.at(-1)!.after).toBeNull();
    // A resposta da primeira busca (sem filtro) chega depois: é descartada.
    calls[0].response.next({ items: [summary(99)], nextCursor: null });
    await render();
    expect(rows().length).toBe(0);
    await respond({ items: [summary(1)], nextCursor: null });
    expect(rows().length).toBe(1);

    (el.querySelector('#filter-mine input') as HTMLInputElement).click();
    await render();
    expect(router.url).toBe('/denuncias?status=RECEIVED&assignedTo=me');
    (el.querySelector('#filter-overdue input') as HTMLInputElement).click();
    await render();
    expect(router.url).toBe('/denuncias?status=RECEIVED&assignedTo=me&overdue=true');
    const priority = el.querySelector('#filter-priority') as HTMLSelectElement;
    priority.value = 'CRITICAL';
    priority.dispatchEvent(new Event('change'));
    await render();
    expect(calls.at(-1)!.filters).toEqual({
      status: 'RECEIVED',
      categoryId: null,
      priority: 'CRITICAL',
      mine: true,
      overdue: true,
    });
  });

  it('lista vazia com filtros oferece "Limpar filtros", que volta à caixa completa', async () => {
    const { el, router, respond, button, render, calls } = await setup('/denuncias?overdue=true');
    await respond({ items: [], nextCursor: null });
    expect(el.textContent).toContain('Nenhuma denúncia com esses filtros.');
    button('Limpar filtros')!.click();
    await render();
    expect(router.url).toBe('/denuncias');
    expect(calls.at(-1)!.filters).toEqual({
      status: null,
      categoryId: null,
      priority: null,
      mine: false,
      overdue: false,
    });
  });
});

describe('ReportInboxPage (US3, volta do detalhe)', () => {
  it('foco no link do protocolo de origem; leva filtros e id ao abrir o detalhe', async () => {
    const calls: { response: Subject<ReportPage> }[] = [];
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'denuncias', component: ReportInboxPage },
          { path: 'denuncias/:id', children: [] },
        ]),
        {
          provide: ReportsApi,
          useValue: {
            categories: () => of([]),
            list: () => {
              const response = new Subject<ReportPage>();
              calls.push({ response });
              return response;
            },
          },
        },
      ],
    });
    await TestBed.inject(Router).navigateByUrl('/denuncias?overdue=true', {
      state: { fromReport: summary(2).id },
    });
    const fixture = TestBed.createComponent(ReportInboxPage);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    calls[0].response.next({ items: [summary(1), summary(2)], nextCursor: null });
    fixture.detectChanges();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(document.activeElement).toBe(el.querySelector(`#report-link-${summary(2).id}`));
  });
});

describe('ReportInboxPage (filtro por categoria, feature 012)', () => {
  const VAZ = '0193a7b0-0000-7000-8000-000000000901';
  const OLD = '0193a7b0-0000-7000-8000-000000000904';
  const CATEGORIES: ReportCategory[] = [
    { id: VAZ, code: 'VAZ', name: 'Vazamento de dados', active: true },
    { id: OLD, code: 'OLD', name: 'Categoria antiga', active: false },
  ];
  const options = (el: HTMLElement) =>
    [...(el.querySelector('#filter-category') as HTMLSelectElement).options].map((o) =>
      o.textContent?.trim(),
    );

  it('opções da API, desativada marcada; a escolha vai para a query string e para a lista', async () => {
    const { el, api, loadCategories, router, render, calls } = await setup();
    const select = el.querySelector('#filter-category') as HTMLSelectElement;
    expect(api.categories).toHaveBeenCalledTimes(1);
    expect(select.disabled).toBe(true);
    await loadCategories(CATEGORIES);
    expect(select.disabled).toBe(false);
    expect(options(el)).toEqual(['Todas', 'Vazamento de dados', 'Categoria antiga (desativada)']);
    select.value = OLD;
    select.dispatchEvent(new Event('change'));
    await render();
    expect(router.url).toBe(`/denuncias?categoryId=${OLD}`);
    expect(calls.at(-1)!.filters.categoryId).toBe(OLD);
    expect(select.value).toBe(OLD);
    select.value = '';
    select.dispatchEvent(new Event('change'));
    await render();
    expect(router.url).toBe('/denuncias');
  });

  it('id desconhecido na URL aparece como "Categoria não encontrada"; malformado é ignorado', async () => {
    const unknown = '0193a7b0-0000-7000-8000-000000000999';
    const first = await setup(`/denuncias?categoryId=${unknown}`);
    await first.loadCategories(CATEGORIES);
    expect(first.calls[0].filters.categoryId).toBe(unknown);
    expect(options(first.el)).toContain('Categoria não encontrada');
    expect((first.el.querySelector('#filter-category') as HTMLSelectElement).value).toBe(unknown);
    TestBed.resetTestingModule();
    const second = await setup('/denuncias?categoryId=vazamento');
    expect(second.calls[0].filters.categoryId).toBeNull();
  });

  it('falha das categorias: filtro indisponível com aviso, a lista continua', async () => {
    const { el, loadCategories, respond, rows } = await setup();
    await loadCategories('error');
    await respond({ items: [summary(1)], nextCursor: null });
    expect(rows().length).toBe(1);
    expect((el.querySelector('#filter-category') as HTMLSelectElement).disabled).toBe(true);
    expect(el.textContent).toContain('Não foi possível carregar as categorias.');
  });
});
