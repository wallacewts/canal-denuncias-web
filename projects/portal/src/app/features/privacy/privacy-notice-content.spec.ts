import { TestBed } from '@angular/core/testing';
import { PrivacyNoticeContent } from './privacy-notice-content';
import { PRIVACY_NOTICE, type PrivacyNoticeData } from './privacy-notice.content';

function setup(inputs: { showToc?: boolean; data?: PrivacyNoticeData } = {}) {
  const fixture = TestBed.createComponent(PrivacyNoticeContent);
  if (inputs.showToc !== undefined) fixture.componentRef.setInput('showToc', inputs.showToc);
  if (inputs.data) fixture.componentRef.setInput('data', inputs.data);
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

describe('PrivacyNoticeContent', () => {
  it('mostra versão e data (só o dia) no topo', () => {
    const { el } = setup();
    expect(el.querySelector('[data-testid=notice-version]')?.textContent?.trim()).toBe(
      'Versão 1.1 · atualizada em 29/11/2026',
    );
  });

  it('texto validado: sem a faixa de validação; texto em revisão: faixa role="note"', () => {
    expect(setup().el.querySelector('[data-testid=notice-review-banner]')).toBeNull();
    TestBed.resetTestingModule();
    const { el } = setup({ data: { ...PRIVACY_NOTICE, status: 'for-dpo-review' } });
    const banner = el.querySelector('[data-testid=notice-review-banner]');
    expect(banner?.getAttribute('role')).toBe('note');
    expect(banner?.textContent).toContain('Versão para validação do DPO.');
  });

  it('uma seção com h2 por item do conteúdo, na ordem', () => {
    const { el } = setup();
    const titles = [...el.querySelectorAll('section h2')].map((h) => h.textContent?.trim());
    expect(titles).toEqual(PRIVACY_NOTICE.sections.map((s) => s.title));
    for (const h2 of el.querySelectorAll('section h2')) {
      expect(h2.getAttribute('tabindex')).toBe('-1');
    }
  });

  it('índice só quando pedido; cada botão rola até o h2 da seção e põe o foco nele', () => {
    expect(setup().el.querySelector('nav')).toBeNull();
    TestBed.resetTestingModule();
    const { el } = setup({ showToc: true });
    const nav = el.querySelector('nav');
    expect(nav?.getAttribute('aria-label')).toBe('Seções do aviso');
    const buttons = [...nav!.querySelectorAll('button')];
    expect(buttons.map((b) => b.textContent?.trim())).toEqual(
      PRIVACY_NOTICE.sections.map((s) => s.title),
    );
    document.body.appendChild(el);
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    buttons[5].click();
    const target = el.querySelector('#por-quanto-tempo');
    expect(document.activeElement).toBe(target);
    expect(scroll).toHaveBeenCalled();
    el.remove();
  });

  it('dados não informados aparecem como espaço reservado visível', () => {
    const data: PrivacyNoticeData = {
      ...PRIVACY_NOTICE,
      organization: { ...PRIVACY_NOTICE.organization, dpoContact: null },
      retentionDays: { ...PRIVACY_NOTICE.retentionDays, substantiated: null },
    };
    const { el } = setup({ data });
    const placeholders = [...el.querySelectorAll('[data-testid=placeholder]')].map(
      (s) => s.textContent,
    );
    expect(placeholders).toEqual([
      '[a preencher: prazo para denúncia procedente]',
      '[a preencher: contato do encarregado]',
    ]);
    expect(el.querySelector('span.placeholder')).not.toBeNull();
  });

  it('dados de demonstração preenchidos: prazos em dias e empresa de exemplo, sem espaço reservado', () => {
    const { el } = setup();
    expect(el.querySelector('[data-testid=placeholder]')).toBeNull();
    // Valores colados à pontuação, sem espaço sobrando antes de ";", "," ou ".".
    const text = el.textContent!.replace(/\s+/g, ' ');
    expect(text).toContain('denúncia procedente ou parcialmente procedente: 1.825 dias.');
    expect(text).toContain('denúncia considerada inválida: 180 dias;');
    expect(text).toContain(
      'Controlador: Empresa Exemplo Ltda., CNPJ 00.000.000/0001-00, Rua Exemplo, 100, Centro, São Paulo/SP, CEP ' +
        '00000-000.',
    );
    expect(text).toContain('Contato do encarregado: dpo@exemplo.com.br.');
  });

  it('nunca interpreta o texto como HTML', () => {
    const data: PrivacyNoticeData = {
      ...PRIVACY_NOTICE,
      intro: ['<b>sem negrito</b>'],
    };
    const { el } = setup({ data });
    expect(el.textContent).toContain('<b>sem negrito</b>');
    expect(el.querySelector('b')).toBeNull();
  });
});
