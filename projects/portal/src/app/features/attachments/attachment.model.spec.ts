import { toPublicAttachment, toPublicAttachments } from './attachment.model';

const VALID = {
  id: 'Ab-cdEfGhIjKlMnOpQrSt_',
  name: 'anexo-1.pdf',
  mimeType: 'application/pdf',
  sizeBytes: 1024,
  author: 'REPORTER',
  messageId: null,
  sentOn: '2026-11-28',
};

describe('validação do anexo da API (chaves exatas)', () => {
  it('aceita o formato do contrato', () => {
    expect(toPublicAttachment(VALID)).toEqual(VALID);
    const team = { ...VALID, author: 'TEAM', messageId: 'Zz-cdEfGhIjKlMnOpQrSt_' };
    expect(toPublicAttachment(team)).toEqual(team);
  });

  it.each([
    ['campo a mais', { ...VALID, uploadedBy: 'Fulana' }],
    ['campo a menos', Object.fromEntries(Object.entries(VALID).filter(([k]) => k !== 'sentOn'))],
    ['id fora do formato', { ...VALID, id: 'curto' }],
    ['messageId fora do formato', { ...VALID, messageId: 'x' }],
    ['tipo fora do contrato', { ...VALID, mimeType: 'image/gif' }],
    ['autor fora do contrato', { ...VALID, author: 'STAFF' }],
    ['tamanho zero', { ...VALID, sizeBytes: 0 }],
    ['tamanho fracionado', { ...VALID, sizeBytes: 1.5 }],
    ['data com hora', { ...VALID, sentOn: '2026-11-28T10:00:00Z' }],
    ['nome vazio', { ...VALID, name: '' }],
  ])('recusa %s', (_label, body) => {
    expect(() => toPublicAttachment(body)).toThrow();
  });

  it('lista: só { items }', () => {
    expect(toPublicAttachments({ items: [VALID] })).toEqual([VALID]);
    expect(() => toPublicAttachments([VALID])).toThrow();
    expect(() => toPublicAttachments({ items: [VALID], total: 1 })).toThrow();
  });
});
