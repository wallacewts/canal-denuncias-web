import {
  PRIVACY_NOTICE,
  type PrivacyNoticeData,
  REQUIRED_SECTION_IDS,
  pendingFields,
  resolvePart,
  validatePrivacyNotice,
} from './privacy-notice.content';

/** Aviso com todos os dados da empresa e prazos ainda não informados (a regra do espaço reservado continua valendo). */
const empty: PrivacyNoticeData = {
  ...PRIVACY_NOTICE,
  organization: {
    controllerName: null,
    controllerDocument: null,
    controllerAddress: null,
    dpoName: null,
    dpoContact: null,
  },
  retentionDays: { invalid: null, unsubstantiated: null, substantiated: null },
};
const filled = PRIVACY_NOTICE;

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

  it('dados de demonstração (feature 013): empresa de exemplo e prazos atuais da API, nada pendente', () => {
    // Dados fictícios por decisão do usuário: trocar pelos reais antes de produção
    // (docs/validacoes/aviso-de-privacidade.md). Prazos: valores atuais de retention.* na API.
    expect(PRIVACY_NOTICE.organization).toEqual({
      controllerName: 'Empresa Exemplo Ltda.',
      controllerDocument: '00.000.000/0001-00',
      controllerAddress: 'Rua Exemplo, 100, Centro, São Paulo/SP, CEP 00000-000',
      dpoName: 'Encarregado Exemplo',
      dpoContact: 'dpo@exemplo.com.br',
    });
    expect(PRIVACY_NOTICE.retentionDays).toEqual({
      invalid: 180,
      unsubstantiated: 365,
      substantiated: 1825,
    });
    expect(pendingFields(PRIVACY_NOTICE)).toEqual([]);
  });

  it('dado não informado volta a ser listado como pendente, na ordem da tela', () => {
    expect(pendingFields(empty)).toEqual([
      'nome do controlador',
      'CNPJ do controlador',
      'endereço do controlador',
      'nome do encarregado',
      'contato do encarregado',
      'prazo para denúncia inválida',
      'prazo para denúncia improcedente',
      'prazo para denúncia procedente',
    ]);
  });

  it('campos pendentes não impedem o estado validado', () => {
    expect(validatePrivacyNotice({ ...empty, status: 'validated' })).toEqual([]);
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
    expect(resolvePart({ organization: 'dpoContact' }, empty)).toEqual({
      text: '[a preencher: contato do encarregado]',
      placeholder: true,
    });
    expect(resolvePart({ organization: 'dpoContact' }, filled)).toEqual({
      text: 'dpo@exemplo.com.br',
      placeholder: false,
    });
    expect(resolvePart({ retention: 'substantiated' }, filled)).toEqual({
      text: '1.825 dias',
      placeholder: false,
    });
    expect(resolvePart({ retention: 'invalid' }, empty).placeholder).toBe(true);
  });

  it('descreve identificação e anexos sem a ressalva "quando disponível" (entregues na feature 014)', () => {
    const text = JSON.stringify(PRIVACY_NOTICE.sections);
    expect(text).toContain('O relato, as mensagens e os anexos são cifrados');
    expect(text).toContain('Identificar-se é opcional e funciona assim');
    expect(text).not.toContain('quando disponíve');
  });
});
