import { downloadFile } from './blob-file';

describe('downloadFile', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('entrega o Blob ao navegador como download, com o nome pedido, e libera a URL logo depois', () => {
    vi.useFakeTimers();
    const blob = new Blob(['%PDF'], { type: 'application/octet-stream' });
    const createObjectURL = vi.fn(() => 'blob:local/2');
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', { ...URL, createObjectURL, revokeObjectURL });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      expect(this.download).toBe('relatório final.pdf');
      expect(this.href).toBe('blob:local/2');
      expect(this.isConnected).toBe(false);
    });

    downloadFile('relatório final.pdf', blob);

    expect(createObjectURL).toHaveBeenCalledWith(blob);
    expect(click).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1_000);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:local/2');
  });
});
