import type { ApiBody } from '@canal/shared/api/admin';
import type { staffAttachmentsControllerList } from '@canal/shared/api/admin/attachments';

/**
 * Anexos da denúncia (ATT-03 a ATT-05; feature 015, R2), derivados do cliente gerado de `openapi/admin.json`: nenhum
 * formato de resposta escrito à mão. Só arquivos limpos são guardados (`scanStatus` é sempre `CLEAN`).
 */
export type StaffAttachment = ApiBody<typeof staffAttachmentsControllerList>['items'][number];
export type AttachmentUploader = StaffAttachment['uploadedBy'];
export type AttachmentMimeType = StaffAttachment['mimeType'];
