import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { ReportDraftState } from '../new-report/report-draft.state';

const SENTINEL = 'sentinela-DV-404';

async function open(url: string) {
  TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
  const harness = await RouterTestingHarness.create();
  await harness.navigateByUrl(url);
  harness.detectChanges();
  return {
    el: harness.routeNativeElement as HTMLElement,
    title: TestBed.inject(Title).getTitle(),
  };
}

describe('NotFoundPage (PINF-04)', () => {
  it('endereço desconhecido mostra a página, com título e links, sem redirecionar', async () => {
    const { el, title } = await open(`/${SENTINEL}`);
    expect(el.querySelector('h1')?.textContent).toBe('Página não encontrada');
    expect(title).toBe('Página não encontrada | Canal de Denúncias');
    const links = [...el.querySelectorAll('a')].map((a) => [
      a.textContent?.trim(),
      a.getAttribute('href'),
    ]);
    expect(links).toEqual([
      ['Ir para o início', '/'],
      ['Fazer uma denúncia', '/nova-denuncia'],
      ['Consultar uma denúncia', '/consultar'],
    ]);
  });

  it('nunca mostra o endereço digitado, nem no título', async () => {
    const { el, title } = await open(`/${SENTINEL}?chave=${SENTINEL}#${SENTINEL}`);
    expect(el.textContent).not.toContain(SENTINEL);
    expect(document.body.textContent).not.toContain(SENTINEL);
    expect(title).not.toContain(SENTINEL);
  });

  it('endereço desconhecido dentro do envio cai na mesma página, sem montar o fluxo', async () => {
    const { el } = await open('/nova-denuncia/inexistente');
    expect(el.querySelector('h1')?.textContent).toBe('Página não encontrada');
    expect(el.querySelector('app-new-report-flow')).toBeNull();
    expect(() => TestBed.inject(ReportDraftState)).toThrow();
  });
});
