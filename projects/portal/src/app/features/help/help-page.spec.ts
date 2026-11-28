import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { HelpPage } from './help-page';
import { HELP_FAQ } from './help.content';

async function setup() {
  TestBed.configureTestingModule({ imports: [HelpPage], providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(HelpPage);
  fixture.detectChanges();
  await fixture.whenStable();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

describe('HelpPage', () => {
  it('título "Ajuda" e um painel por pergunta, todos fechados', async () => {
    const { el } = await setup();
    expect(el.querySelector('h1')?.textContent).toBe('Ajuda');
    const headers = [...el.querySelectorAll('h2 > button')];
    expect(headers.map((h) => h.textContent?.trim())).toEqual(HELP_FAQ.map((i) => i.question));
    for (const header of headers) expect(header.getAttribute('aria-expanded')).toBe('false');
    for (const answer of el.querySelectorAll<HTMLElement>('[role="region"]')) {
      expect(answer.hidden).toBe(true);
    }
  });

  it('abrir uma pergunta anuncia o estado; várias podem ficar abertas', async () => {
    const { fixture, el } = await setup();
    const headers = [...el.querySelectorAll<HTMLButtonElement>('h2 > button')];
    headers[0].click();
    headers[1].click();
    fixture.detectChanges();
    expect(headers[0].getAttribute('aria-expanded')).toBe('true');
    expect(headers[1].getAttribute('aria-expanded')).toBe('true');
    const region = el.querySelector<HTMLElement>(`#${headers[0].getAttribute('aria-controls')}`);
    expect(region?.getAttribute('role')).toBe('region');
    expect(region?.getAttribute('aria-labelledby')).toBe(headers[0].id);
    expect(region?.hidden).toBe(false);
    headers[0].click();
    fixture.detectChanges();
    expect(headers[0].getAttribute('aria-expanded')).toBe('false');
  });

  it('respostas com links internos', async () => {
    const { el } = await setup();
    const hrefs = [...el.querySelectorAll('a')].map((a) => a.getAttribute('href'));
    expect(hrefs).toContain('/consultar');
    expect(hrefs).toContain('/nova-denuncia');
    expect(hrefs).toContain('/privacidade');
  });
});
