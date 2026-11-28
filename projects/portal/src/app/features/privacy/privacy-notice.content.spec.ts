import {
  PRIVACY_NOTICE,
  type PrivacyNoticeData,
  REQUIRED_SECTION_IDS,
  pendingFields,
  resolvePart,
  validatePrivacyNotice,
} from './privacy-notice.content';

const filled: PrivacyNoticeData = {
  ...PRIVACY_NOTICE,
  organization: {
    controllerName: 'Empresa Exemplo S.A.',
    controllerDocument: '00.000.000/0001-00',
    controllerAddress: 'Rua Exemplo, 1',
    dpoName: 'Encarregado',
    dpoContact: 'canal de contato',
  },
  retentionDays: { invalid: 180, unsubstantiated: 365, substantiated: 1825 },
};

describe('conteúdo do aviso de privacidade', () => {
  it('o conteúdo entregue é válido e está validado pelo DPO', () => {
    expect(validatePrivacyNotice(PRIVACY_NOTICE)).toEqual([]);
    expect(PRIVACY_NOTICE.status).toBe('validated');
  });

  it('tem as 13 seções obrigatórias na ordem, com títulos', () => {
    expect(PRIVACY_NOTICE.sections.map((s) => s.id)).toEqual([...REQUIRED_SECTION_IDS]);
    for (const section of PRIVACY_NOTICE.sections) {
      expect(section.title.trim()).not.toBe('');
      expect(section.blocks.length).toBeGreaterThan(0);
    }
  });

  it('pendência registrada: lista os dados da empresa e os prazos ainda não informados', () => {
    // Quando alguém preencher um campo, atualize esta lista e a pendência em docs/validacoes/aviso-de-privacidade.md,
    // no backlog (docs/tarefas/04) e no README.
    expect(pendingFields(PRIVACY_NOTICE)).toEqual([
      'nome do controlador',
      'CNPJ do controlador',
      'endereço do controlador',
      'nome do encarregado',
      'contato do encarregado',
      'prazo para denúncia inválida',
      'prazo para denúncia improcedente',
      'prazo para denúncia procedente',
    ]);
    expect(pendingFields(filled)).toEqual([]);
  });

  it('campos pendentes não impedem o estado validado', () => {
    expect(validatePrivacyNotice({ ...PRIVACY_NOTICE, status: 'validated' })).toEqual([]);
    expect(validatePrivacyNotice({ ...filled, status: 'for-dpo-review' })).toEqual([]);
  });

  it('recusa versão vazia, data inválida, prazo fora de 30 a 3.650 dias e seção faltando', () => {
    expect(validatePrivacyNotice({ ...filled, version: ' ' })).toContain('versão vazia');
    expect(validatePrivacyNotice({ ...filled, date: '' })).toContain('data inválida');
    expect(validatePrivacyNotice({ ...filled, date: '28/11/2026' })).toContain('data inválida');
    expect(
      validatePrivacyNotice({ ...filled, retentionDays: { ...filled.retentionDays, invalid: 29 } }),
    ).toEqual(['prazo para denúncia inválida fora de 30 a 3650 dias']);
    expect(
      validatePrivacyNotice({
        ...filled,
        retentionDays: { ...filled.retentionDays, substantiated: 3651 },
      }),
    ).toHaveLength(1);
    expect(
      validatePrivacyNotice({
        ...filled,
        retentionDays: { ...filled.retentionDays, invalid: 30.5 },
      }),
    ).toHaveLength(1);
    expect(validatePrivacyNotice({ ...filled, sections: filled.sections.slice(1) })).toContain(
      'seções obrigatórias faltando ou fora de ordem',
    );
  });

  it('resolve trechos: texto, valor do campo, prazo em dias ou espaço reservado', () => {
    expect(resolvePart('texto', PRIVACY_NOTICE)).toEqual({ text: 'texto', placeholder: false });
    expect(resolvePart({ organization: 'dpoContact' }, PRIVACY_NOTICE)).toEqual({
      text: '[a preencher: contato do encarregado]',
      placeholder: true,
    });
    expect(resolvePart({ organization: 'dpoContact' }, filled)).toEqual({
      text: 'canal de contato',
      placeholder: false,
    });
    expect(resolvePart({ retention: 'substantiated' }, filled)).toEqual({
      text: '1.825 dias',
      placeholder: false,
    });
    expect(resolvePart({ retention: 'invalid' }, PRIVACY_NOTICE).placeholder).toBe(true);
  });

  it('descreve identificação e anexos com a ressalva "quando disponível"', () => {
    const text = JSON.stringify(PRIVACY_NOTICE.sections);
    expect(text).toContain('anexos (quando disponíveis)');
    expect(text).toContain('quando disponível no formulário');
  });
});
