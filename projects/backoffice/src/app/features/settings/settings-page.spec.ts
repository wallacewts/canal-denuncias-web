import { Component, output, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { Subject, of, throwError } from 'rxjs';
import { StaffSession } from '../auth/staff-session';
import { CategoriesSection } from './categories-section';
import { SettingsApi } from './settings.api';
import { SettingsPage } from './settings-page';
import type { Setting } from './settings.types';
import { setting } from './settings.testing';

const ALL: Setting[] = [
  setting(),
  setting({ key: 'sla.investigationDays', unit: 'DAYS', value: 30, max: 365 }),
  setting({ key: 'reporter.replyDeadlineDays', unit: 'DAYS', value: 30, max: 180 }),
  setting({ key: 'identityReveal.windowMinutes', unit: 'MINUTES', value: 30, min: 5, max: 1440 }),
  setting({
    key: 'retention.invalidDays',
    unit: 'DAYS',
    value: 180,
    min: 30,
    max: 3650,
    editable: false,
  }),
  setting({
    key: 'retention.unsubstantiatedDays',
    unit: 'DAYS',
    value: 365,
    min: 30,
    max: 3650,
    editable: false,
  }),
  setting({
    key: 'retention.substantiatedDays',
    unit: 'DAYS',
    value: 1825,
    min: 30,
    max: 3650,
    editable: false,
  }),
];

export function renderSettingsPage(abilities: string[], providers: unknown[] = []) {
  TestBed.configureTestingModule({
    providers: [
      {
        provide: StaffSession,
        useValue: { can: (a: string) => abilities.includes(a), user: signal(null) },
      },
      ...(providers as never[]),
    ],
  });
  const fixture = TestBed.createComponent(SettingsPage);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  const headings = () => [...el.querySelectorAll('h2')].map((h) => h.textContent?.trim());
  const button = (name: string) =>
    [...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === name);
  return { fixture, el, headings, button };
}

describe('SettingsPage: prazos (BADM-06)', () => {
  const list = vi.fn();
  const update = vi.fn();
  const render = (abilities: string[]) =>
    renderSettingsPage(abilities, [{ provide: SettingsApi, useValue: { list, update } }]);

  beforeEach(() => {
    list.mockReset().mockReturnValue(of(ALL));
    update.mockReset();
  });

  it('sem settings.sla nem retention.manage: nenhuma seção de prazos e nenhuma chamada', () => {
    const { headings } = render(['categories.manage']);
    expect(list).not.toHaveBeenCalled();
    expect(headings()).not.toContain('Prazos de atendimento');
    expect(headings()).not.toContain('Retenção');
  });

  it('com settings.sla: grupos na ordem da API, retenção só para leitura pelo editable', () => {
    const { el, headings } = render(['settings.sla']);
    expect(headings()).toEqual(['Prazos de atendimento', 'Retenção']);
    const sections = [...el.querySelectorAll('section')];
    const service = sections.find((s) =>
      s.querySelector('h2')?.textContent?.includes('atendimento'),
    )!;
    expect([...service.querySelectorAll('mat-label')].map((l) => l.textContent?.trim())).toEqual([
      'Prazo de triagem',
      'Prazo de apuração',
      'Prazo de resposta do denunciante',
      'Janela de revelação de identidade',
    ]);
    const retention = sections.find((s) => s.querySelector('h2')?.textContent === 'Retenção')!;
    expect(retention.querySelectorAll('input')).toHaveLength(0);
    expect(retention.textContent).toContain('1.825 dias');
  });

  it('com só retention.manage também carrega a lista', () => {
    render(['retention.manage']);
    expect(list).toHaveBeenCalledTimes(1);
  });

  it('carregando e erro com "Tentar de novo"', () => {
    const pending = new Subject<Setting[]>();
    list.mockReturnValue(pending);
    const { el, fixture, button } = render(['settings.sla']);
    expect(el.textContent).toContain('Carregando os prazos…');
    pending.error(new HttpErrorResponse({ status: 500 }));
    fixture.detectChanges();
    expect(el.textContent).toContain('Não foi possível carregar os prazos.');
    list.mockReturnValue(of(ALL));
    button('Tentar de novo')?.click();
    fixture.detectChanges();
    expect(list).toHaveBeenCalledTimes(2);
    expect(el.textContent).toContain('Prazo de triagem');
  });

  it('limite de anexos (unidade COUNT, feature 013 da API) em seção própria, anunciado como limite', () => {
    const count = setting({
      key: 'attachments.reporterMaxFiles',
      unit: 'COUNT',
      value: 5,
      min: 1,
      max: 20,
    });
    list.mockReturnValue(of([...ALL, count]));
    update.mockReturnValue(of({ ...count, value: 6 }));
    const { el, fixture, headings } = render(['settings.sla']);
    expect(headings()).toEqual(['Prazos de atendimento', 'Retenção', 'Anexos do denunciante']);
    const section = [...el.querySelectorAll('section')].find(
      (s) => s.querySelector('h2')?.textContent === 'Anexos do denunciante',
    )!;
    expect(section.textContent).toContain('De 1 a 20 arquivos.');
    const input = section.querySelector('input') as HTMLInputElement;
    input.value = '6';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    section.querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    expect(el.querySelector('[data-testid="settings-announcer"]')?.textContent?.trim()).toBe(
      'Limite salvo.',
    );
  });

  it('lista vazia: nenhuma seção de prazos', () => {
    list.mockReturnValue(of([]));
    const { headings } = render(['settings.sla']);
    expect(headings()).toEqual([]);
  });

  it('chave desconhecida aparece pela própria chave, sem quebrar', () => {
    list.mockReturnValue(of([setting({ key: 'sla.novaChave' as Setting['key'] })]));
    const { el } = render(['settings.sla']);
    expect(el.querySelector('mat-label')?.textContent?.trim()).toBe('sla.novaChave');
  });

  it('salvar substitui a linha e anuncia "Prazo salvo."', () => {
    update.mockReturnValue(of(setting({ value: 48 })));
    const { el, fixture } = render(['settings.sla']);
    const input = el.querySelector('input') as HTMLInputElement;
    input.value = '48';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    el.querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    expect(el.querySelector('[data-testid="settings-announcer"]')?.textContent?.trim()).toBe(
      'Prazo salvo.',
    );
    expect((el.querySelector('input') as HTMLInputElement).value).toBe('48');
  });

  it('403/404 avisam em alerta e recarregam a lista', () => {
    update.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));
    const { el, fixture } = render(['settings.sla']);
    const input = el.querySelector('input') as HTMLInputElement;
    input.value = '48';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    el.querySelector('form')!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    expect(el.querySelector('[role="alert"]')?.textContent?.trim()).toBe(
      'Este prazo mudou ou você não pode mais alterá-lo.',
    );
    expect(list).toHaveBeenCalledTimes(2);
  });

  it('seção Retenção com o aviso fixo, editável ou não (BADM-06, R5)', () => {
    const { el } = render(['settings.sla']);
    const notice = el.querySelector('[data-testid="retention-notice"]');
    expect(notice?.textContent?.trim()).toBe(
      'Mudar um prazo de retenção vale só para denúncias encerradas depois da mudança. As datas de expurgo já calculadas não mudam. Os backups são mantidos por tempo indeterminado e não são alcançados pelo expurgo.',
    );
    expect(notice?.closest('section')?.querySelector('h2')?.textContent).toBe('Retenção');
    expect(notice?.getAttribute('role')).toBeNull();
  });

  it('DPO edita a retenção (editable da API) e vê os prazos de atendimento só para leitura', () => {
    list.mockReturnValue(of(ALL.map((s) => ({ ...s, editable: s.key.startsWith('retention.') }))));
    const { el } = render(['retention.manage']);
    const labels = [...el.querySelectorAll('mat-label')].map((l) => l.textContent?.trim());
    expect(labels).toEqual([
      'Retenção de denúncias inválidas',
      'Retenção de denúncias improcedentes',
      'Retenção de denúncias procedentes',
    ]);
  });

  it('seção Categorias só com categories.manage (BADM-07)', () => {
    TestBed.overrideComponent(SettingsPage, {
      remove: { imports: [CategoriesSection] },
      add: { imports: [CategoriesSectionStub] },
    });
    const withIt = render(['settings.sla', 'categories.manage']);
    expect(withIt.el.querySelector('app-categories-section')).not.toBeNull();
  });

  it('sem categories.manage, sem a seção Categorias', () => {
    TestBed.overrideComponent(SettingsPage, {
      remove: { imports: [CategoriesSection] },
      add: { imports: [CategoriesSectionStub] },
    });
    const { el } = render(['retention.manage']);
    expect(el.querySelector('app-categories-section')).toBeNull();
  });
});

@Component({ selector: 'app-categories-section', template: '' })
class CategoriesSectionStub {
  readonly announce = output<string>();
}
