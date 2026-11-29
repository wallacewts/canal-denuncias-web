import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { Period } from './reporting-period';
import { ReportingPeriodForm } from './reporting-period-form';

@Component({
  imports: [ReportingPeriodForm],
  template: `<app-reporting-period-form [period]="period()" (apply)="applied.push($event)" />`,
})
class Host {
  readonly period = signal<Period>({ from: '2026-10-31', to: '2026-11-29' });
  readonly applied: Period[] = [];
}

async function setup() {
  const fixture = TestBed.createComponent(Host);
  document.body.appendChild(fixture.nativeElement);
  fixture.detectChanges();
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  const input = (id: string) => el.querySelector<HTMLInputElement>(`#reporting-${id}`)!;
  const type = async (id: string, value: string) => {
    const i = input(id);
    i.value = value;
    i.dispatchEvent(new Event('input'));
    i.dispatchEvent(new Event('blur'));
    fixture.detectChanges();
    await fixture.whenStable();
  };
  const submit = async () => {
    el.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
    fixture.detectChanges();
    await fixture.whenStable();
  };
  return { fixture, el, input, type, submit, host: fixture.componentInstance };
}

describe('ReportingPeriodForm', () => {
  it('começa com o período aplicado e emite o período válido', async () => {
    const { input, type, submit, host } = await setup();
    expect(input('from').value).toBe('2026-10-31');
    expect(input('to').value).toBe('2026-11-29');
    await type('from', '2026-01-01');
    await type('to', '2026-01-31');
    await submit();
    expect(host.applied).toEqual([{ from: '2026-01-01', to: '2026-01-31' }]);
  });

  it('data vazia, invertida ou acima de 366 dias: mensagem ligada ao campo e nada emitido', async () => {
    const { el, input, type, submit, host } = await setup();
    await type('from', '');
    await submit();
    expect(el.textContent).toContain('Informe uma data válida.');
    expect(input('from').getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(input('from'));

    await type('from', '2026-02-01');
    await type('to', '2026-01-01');
    await submit();
    expect(el.textContent).toContain('A data inicial precisa ser igual ou anterior à final.');

    await type('from', '2025-01-01');
    await type('to', '2026-01-02');
    await submit();
    expect(el.textContent).toContain('Escolha um período de até 366 dias.');
    expect(host.applied).toEqual([]);
  });
});
