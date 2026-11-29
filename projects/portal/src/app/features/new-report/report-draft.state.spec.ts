import { TestBed } from '@angular/core/testing';
import { IDENTITY_TEXT_MAX, MAX_INVOLVED, ReportDraftState } from './report-draft.state';

describe('ReportDraftState', () => {
  let state: ReportDraftState;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 28, 12, 0, 0));
    TestBed.configureTestingModule({ providers: [ReportDraftState] });
    state = TestBed.inject(ReportDraftState);
  });

  afterEach(() => vi.useRealTimers());

  const content = () => state.form.controls.content;
  const description = () => content().controls.description;

  it('começa vazio, sem dados e com as etapas obrigatórias incompletas', () => {
    expect(state.hasData()).toBe(false);
    expect(state.isComplete('reporterType')).toBe(false);
    expect(state.isComplete('category')).toBe(false);
    expect(state.isComplete('content')).toBe(false);
    expect(state.isComplete('involved')).toBe(true);
  });

  it.each([
    [99, false],
    [100, true],
    [10_000, true],
    [10_001, false],
  ])('descrição com %i caracteres: válida = %s', (length, valid) => {
    description().setValue('x'.repeat(length));
    expect(description().valid).toBe(valid);
  });

  it('descrição só com espaços é recusada', () => {
    description().setValue(' '.repeat(100));
    expect(description().valid).toBe(false);
  });

  it.each(['location', 'affectedSystems', 'howKnown', 'evidenceNotes'] as const)(
    '%s aceita 2.000 caracteres e recusa 2.001',
    (field) => {
      const control = content().controls[field];
      control.setValue('y'.repeat(2_000));
      expect(control.valid).toBe(true);
      control.setValue('y'.repeat(2_001));
      expect(control.valid).toBe(false);
    },
  );

  it('data exata futura é recusada; hoje é aceita', () => {
    description().setValue('x'.repeat(100));
    content().patchValue({ occurredKind: 'date', occurredDate: '2026-11-29' });
    expect(content().hasError('futureDate')).toBe(true);
    content().patchValue({ occurredDate: '2026-11-28' });
    expect(content().valid).toBe(true);
  });

  it('mês futuro é recusado; o mês atual é aceito', () => {
    description().setValue('x'.repeat(100));
    content().patchValue({ occurredKind: 'month', occurredMonth: '12', occurredYear: '2026' });
    expect(content().hasError('futureDate')).toBe(true);
    content().patchValue({ occurredMonth: '11' });
    expect(content().valid).toBe(true);
  });

  it('"quando aconteceu" escolhido mas incompleto é recusado', () => {
    description().setValue('x'.repeat(100));
    content().patchValue({ occurredKind: 'month', occurredMonth: '05', occurredYear: '' });
    expect(content().hasError('occurredIncomplete')).toBe(true);
  });

  it('aceita até 20 envolvidos e recusa o 21º', () => {
    for (let i = 0; i < MAX_INVOLVED; i++) expect(state.addInvolved()).toBe(true);
    expect(state.addInvolved()).toBe(false);
    expect(state.form.controls.involved.length).toBe(MAX_INVOLVED);
  });

  it('nome e função de envolvido aceitam 200 e recusam 201 caracteres (PNEW-09)', () => {
    state.addInvolved();
    const row = state.form.controls.involved.at(0);
    for (const field of ['name', 'role'] as const) {
      row.controls[field].setValue('n'.repeat(201));
      expect(row.valid).toBe(false);
      row.controls[field].setValue('n'.repeat(200));
      expect(row.valid).toBe(true);
    }
  });

  it('o limite de 200 vale só para os envolvidos: os textos do relato continuam até 2.000', () => {
    const content = state.form.controls.content.controls;
    for (const field of ['location', 'affectedSystems', 'howKnown', 'evidenceNotes'] as const) {
      content[field].setValue('y'.repeat(2_000));
      expect(content[field].valid).toBe(true);
      content[field].setValue('y'.repeat(2_001));
      expect(content[field].valid).toBe(false);
    }
  });

  it('marca "rascunho com dados" ao preencher qualquer campo, inclusive um curto', () => {
    content().controls.location.setValue('a');
    expect(state.hasData()).toBe(true);
  });

  it('clear() volta ao estado inicial e apaga os envolvidos', () => {
    state.form.controls.reporterType.controls.type.setValue('EMPLOYEE');
    description().setValue('x'.repeat(100));
    state.addInvolved();
    state.clear();
    expect(state.hasData()).toBe(false);
    expect(state.form.controls.involved.length).toBe(0);
    expect(description().value).toBe('');
  });

  it('descarta o rascunho quando a tela é destruída', () => {
    description().setValue('relato');
    state.ngOnDestroy();
    expect(state.hasData()).toBe(false);
  });

  describe('anexos (PNEW-07)', () => {
    const file = (name: string, size = 3) => new File([new Uint8Array(size)], name);

    it('guarda os arquivos só em memória, marca o rascunho e limpa no clear()', () => {
      state.setAttachments([file('a.pdf'), file('b.png')]);
      expect(state.attachments().map((f) => f.name)).toEqual(['a.pdf', 'b.png']);
      expect(state.hasData()).toBe(true);
      expect(state.isComplete('attachments')).toBe(true);
      state.clear();
      expect(state.attachments()).toEqual([]);
      expect(state.hasData()).toBe(false);
    });

    it('nunca guarda mais que 5', () => {
      state.setAttachments(['1', '2', '3', '4', '5', '6'].map((n) => file(`${n}.pdf`)));
      expect(state.attachments().length).toBe(5);
    });
  });

  describe('identificação (PNEW-08)', () => {
    const identity = () => state.form.controls.identity;

    it('começa em "não quero me identificar", completa e sem dados', () => {
      expect(identity().controls.choice.value).toBe('anonymous');
      expect(state.isComplete('identity')).toBe(true);
      expect(state.hasData()).toBe(false);
    });

    it('identificada: nome obrigatório, não só espaços e até 200 em todos os campos', () => {
      identity().controls.choice.setValue('identified');
      expect(state.isComplete('identity')).toBe(false);
      identity().controls.name.setValue('   ');
      expect(identity().controls.name.hasError('blank')).toBe(true);
      identity().controls.name.setValue('n'.repeat(IDENTITY_TEXT_MAX));
      expect(state.isComplete('identity')).toBe(true);
      identity().controls.name.setValue('n'.repeat(IDENTITY_TEXT_MAX + 1));
      expect(state.isComplete('identity')).toBe(false);
      identity().controls.name.setValue('Fulana');
      identity().controls.jobTitle.setValue('c'.repeat(IDENTITY_TEXT_MAX + 1));
      expect(state.isComplete('identity')).toBe(false);
      identity().controls.jobTitle.setValue('  ');
      expect(state.isComplete('identity')).toBe(false);
      identity().controls.jobTitle.setValue('');
      identity().controls.contact.setValue('c'.repeat(IDENTITY_TEXT_MAX + 1));
      expect(state.isComplete('identity')).toBe(false);
    });

    it('voltar para anônima apaga o que foi digitado', () => {
      identity().controls.choice.setValue('identified');
      identity().patchValue({ name: 'Fulana', jobTitle: 'Analista', contact: 'x@y' });
      identity().controls.choice.setValue('anonymous');
      expect(identity().getRawValue()).toEqual({
        choice: 'anonymous',
        name: '',
        jobTitle: '',
        contact: '',
      });
      expect(state.isComplete('identity')).toBe(true);
    });
  });
});
