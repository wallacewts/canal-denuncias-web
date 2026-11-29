import {
  MAX_ATTACHMENT_BYTES,
  MAX_FILES_PER_SEND,
  checkAttachmentFile,
  formatBytes,
  selectFiles,
} from './attachment-rules';

const file = (name: string, size: number, type = '') =>
  new File([new Uint8Array(size)], name, { type });

describe('regras de anexo no navegador (R4)', () => {
  it('limites iguais aos padrões da API: 10 MiB e 5 arquivos', () => {
    expect(MAX_ATTACHMENT_BYTES).toBe(10_485_760);
    expect(MAX_FILES_PER_SEND).toBe(5);
  });

  it.each([
    ['relato.pdf', ''],
    ['foto.PNG', ''],
    ['foto.jpg', ''],
    ['foto.jpeg', ''],
    ['notas.txt', ''],
    ['sem-extensao', 'application/pdf'],
    ['sem-extensao', 'image/jpeg'],
    ['sem-extensao', 'text/plain'],
  ])('aceita %s (%s)', (name, type) => {
    expect(checkAttachmentFile(file(name, 10, type))).toBeNull();
  });

  it.each([
    ['programa.exe', 'application/x-msdownload'],
    ['planilha.xlsx', ''],
    ['foto.gif', 'image/gif'],
    ['sem-extensao', ''],
  ])('recusa o tipo de %s', (name, type) => {
    expect(checkAttachmentFile(file(name, 10, type))).toBe('type');
  });

  it('recusa arquivo vazio e acima de 10 MiB; aceita exatamente 10 MiB', () => {
    expect(checkAttachmentFile(file('a.pdf', 0))).toBe('empty');
    expect(checkAttachmentFile(file('a.pdf', MAX_ATTACHMENT_BYTES))).toBeNull();
    expect(checkAttachmentFile(file('a.pdf', MAX_ATTACHMENT_BYTES + 1))).toBe('too-large');
  });

  it('seleciona até o limite e devolve as recusas com o motivo, sem perder os já escolhidos', () => {
    const current = [file('1.pdf', 1), file('2.pdf', 1), file('3.pdf', 1)];
    const result = selectFiles(current, [
      file('4.pdf', 1),
      file('x.exe', 1),
      file('5.png', 1),
      file('6.txt', 1),
    ]);
    expect(result.files.map((f) => f.name)).toEqual(['1.pdf', '2.pdf', '3.pdf', '4.pdf', '5.png']);
    expect(result.added).toBe(2);
    expect(result.rejected.map((r) => [r.name, r.reason])).toEqual([
      ['x.exe', 'type'],
      ['6.txt', 'limit'],
    ]);
  });

  it('tamanho legível em português', () => {
    expect(formatBytes(512)).toBe('512 bytes');
    expect(formatBytes(350 * 1024)).toBe('350 KB');
    expect(formatBytes(1.25 * 1024 * 1024)).toBe('1,3 MB');
    expect(formatBytes(MAX_ATTACHMENT_BYTES)).toBe('10 MB');
  });
});
