import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CharCounter } from './char-counter';
import { DataList } from './data-list';
import { FormActions } from './form-actions';
import { LoadError } from './load-error';
import { Notice } from './notice';
import { PageContainer, type PageWidth } from './page-container';
import { PageSection } from './page-section';

@Component({
  imports: [PageContainer, PageSection, DataList, Notice, LoadError, FormActions, CharCounter],
  template: `
    <lib-page [width]="width()" [align]="align()">
      <lib-section heading="Dados da denúncia" headingId="dados">
        <button sectionActions type="button">Atualizar</button>
        <lib-data-list layout="inline">
          <dt>Categoria</dt>
          <dd>Vazamento</dd>
        </lib-data-list>
      </lib-section>
      <lib-section heading="Sem id"><p>texto</p></lib-section>
      <lib-notice tone="warning"><p>Aviso fixo.</p></lib-notice>
      <lib-load-error message="Não foi possível carregar." (retry)="retries = retries + 1" />
      <lib-form-actions><button type="button">Continuar</button></lib-form-actions>
      <lib-char-counter [length]="length()" [max]="5000" [min]="min()" />
    </lib-page>
  `,
})
class Host {
  readonly width = signal<PageWidth>('reading');
  readonly align = signal<'center' | 'start'>('center');
  readonly length = signal(1234);
  readonly min = signal<number | undefined>(undefined);
  retries = 0;
}

async function render() {
  const fixture = TestBed.createComponent(Host);
  await fixture.whenStable();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

describe('componentes de layout', () => {
  it('PageContainer aplica a variante de largura e o alinhamento como classes', async () => {
    const { fixture, el } = await render();
    const page = el.querySelector('lib-page')!;
    expect(page.classList).toContain('canal-page--reading');
    fixture.componentInstance.width.set('admin');
    fixture.componentInstance.align.set('start');
    await fixture.whenStable();
    expect(page.classList).toContain('canal-page--admin');
    expect(page.classList).toContain('canal-page--start');
    expect(page.classList).not.toContain('canal-page--reading');
  });

  it('PageSection liga o h2 à seção, com id próprio ou gerado, e projeta as ações', async () => {
    const { el } = await render();
    const [first, second] = Array.from(el.querySelectorAll('section'));
    expect(first.getAttribute('aria-labelledby')).toBe('dados');
    expect(first.querySelector('h2')?.id).toBe('dados');
    expect(first.querySelector('.canal-section__head button')?.textContent).toBe('Atualizar');
    const generated = second.getAttribute('aria-labelledby');
    expect(generated).toMatch(/^canal-section-\d+$/);
    expect(second.querySelector('h2')?.id).toBe(generated);
  });

  it('DataList usa o dl nativo, com a variante como classe', async () => {
    const { el } = await render();
    const dl = el.querySelector('dl')!;
    expect(dl.classList).toContain('canal-data-list');
    expect(dl.classList).toContain('canal-data-list--inline');
    expect(dl.querySelector('dt')?.textContent).toBe('Categoria');
  });

  it('Notice marca o tom de atenção', async () => {
    const { el } = await render();
    expect(el.querySelector('lib-notice')?.classList).toContain('canal-notice--warning');
  });

  it('LoadError é um alerta com "Tentar de novo" que emite retry', async () => {
    const { fixture, el } = await render();
    const alert = el.querySelector('lib-load-error [role="alert"]')!;
    expect(alert.textContent).toContain('Não foi possível carregar.');
    alert.querySelector('button')!.click();
    expect(fixture.componentInstance.retries).toBe(1);
    expect(alert.querySelector('button')?.textContent?.trim()).toBe('Tentar de novo');
  });

  it('FormActions marca a barra com a classe do canal', async () => {
    const { el } = await render();
    expect(el.querySelector('lib-form-actions')?.classList).toContain('canal-form-actions');
  });

  it('CharCounter mostra "N / limite" e diz o texto completo ao leitor de tela', async () => {
    const { fixture, el } = await render();
    const counter = el.querySelector('lib-char-counter')!;
    expect(counter.querySelector('[aria-hidden="true"]')?.textContent).toBe('1.234 / 5.000');
    expect(counter.querySelector('.canal-visually-hidden')?.textContent).toBe(
      '1.234 de 5.000 caracteres',
    );
    fixture.componentInstance.min.set(100);
    fixture.componentInstance.length.set(3);
    await fixture.whenStable();
    expect(counter.textContent).toContain('3 / 5.000 (mínimo 100)');
    expect(counter.textContent).toContain('3 de 5.000 caracteres (mínimo 100)');
  });
});
