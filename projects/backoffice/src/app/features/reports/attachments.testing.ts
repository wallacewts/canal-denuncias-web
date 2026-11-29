import type { StaffAttachment } from './attachments.types';

/** Dados de teste dos anexos (só para os specs). */
export function attachment(overrides: Partial<StaffAttachment> = {}): StaffAttachment {
  return {
    id: '0193a7b0-0000-7000-8003-000001000001',
    name: 'anexo-1.pdf',
    mimeType: 'application/pdf',
    sizeBytes: 2_516_582,
    uploadedBy: { type: 'REPORTER' },
    messageId: null,
    scanStatus: 'CLEAN',
    createdAt: '2026-11-20T12:00:00.000Z',
    ...overrides,
  };
}
