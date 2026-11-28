import { toTrackingMessage, toTrackingMessages } from './tracking-messages.types';
import { InvalidTrackingResponseError } from './tracking-validation';

const MESSAGE = { id: 'm1', author: 'TEAM', body: 'Olá', sentOn: '2026-11-20' };

describe('tracking-messages.types (provisório até MSG-01 e MSG-02)', () => {
  it('aceita mensagem e lista no formato combinado', () => {
    expect(toTrackingMessages({ items: [MESSAGE] })).toEqual([MESSAGE]);
    expect(toTrackingMessage(MESSAGE)).toEqual(MESSAGE);
  });

  it.each([
    ['autor desconhecido', () => toTrackingMessage({ ...MESSAGE, author: 'XQZ' })],
    ['mensagem com nome', () => toTrackingMessage({ ...MESSAGE, authorName: 'XQZ' })],
    [
      'data da mensagem com hora',
      () => toTrackingMessage({ ...MESSAGE, sentOn: '2026-11-20T09:15' }),
    ],
    ['lista sem items', () => toTrackingMessages([MESSAGE])],
  ])('recusa %s sem repetir o valor recebido', (_name, parse) => {
    let error: unknown;
    try {
      parse();
    } catch (e) {
      error = e;
    }
    expect(error).toBeInstanceOf(InvalidTrackingResponseError);
    expect(String((error as Error).message)).not.toContain('XQZ');
  });
});
