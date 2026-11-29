import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';

describe('App (portal)', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(routes)],
    }).compileComponents();
  });

  it('mostra a navegação principal e o aviso de privacidade', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Nova denúncia');
    expect(text).toContain('Consultar');
    expect(text).toContain('Aviso de privacidade');
  });

  it('define as 8 telas do portal, com o envio como rota-pai e as etapas de anexos e identificação', () => {
    const paths = routes.flatMap((r) => [
      r.path,
      ...(r.children ?? []).map((c) => `${r.path}/${c.path}`),
    ]);
    for (const screen of [
      '',
      'privacidade',
      'nova-denuncia/tipo',
      'nova-denuncia/revisao',
      'nova-denuncia/protocolo',
      'consultar',
      'acompanhamento',
      'ajuda',
    ]) {
      expect(paths).toContain(screen);
    }
    // Anexos e identificação (PNEW-07 e PNEW-08, feature 014) são etapas do envio.
    expect(paths).toContain('nova-denuncia/anexos');
    expect(paths).toContain('nova-denuncia/identificacao');
  });
});
