import { toAccessGrant, toTrackingReport } from './tracking.model';
import { InvalidTrackingResponseError } from './tracking-validation';

const TOKEN = 'q3V9yJ1x_Ab-cdEfGhIjKlMnOpQrStUvWxYz0123456';
const REPORT = {
  status: 'AWAITING_REPORTER',
  outcome: null,
  replyDeadline: '2026-12-03',
  category: { code: 'VAZAMENTO', name: 'Vazamento de dados' },
  receivedOn: '2026-11-18',
  timeline: [
    { on: '2026-11-18', status: 'RECEIVED' },
    { on: '2026-11-25', status: 'AWAITING_REPORTER' },
  ],
  canReply: true,
};

describe('tracking.model (cliente gerado, PUB-01 e PUB-03)', () => {
  it('aceita o acesso e o andamento no formato do contrato', () => {
    expect(TOKEN).toHaveLength(43);
    expect(toAccessGrant({ token: TOKEN, expiresAt: '2026-11-28T12:15:00.000Z' })).toEqual({
      token: TOKEN,
      expiresAt: new Date('2026-11-28T12:15:00.000Z'),
    });
    expect(toTrackingReport(REPORT)).toEqual(REPORT);
    expect(
      toTrackingReport({
        ...REPORT,
        status: 'CONCLUDED',
        outcome: 'SUBSTANTIATED',
        replyDeadline: null,
        canReply: false,
      }),
    ).toMatchObject({ outcome: 'SUBSTANTIATED' });
  });

  it.each([
    ['token ausente', () => toAccessGrant({ expiresAt: '2026-11-28T12:15:00.000Z' })],
    ['token fora do formato', () => toAccessGrant({ token: 'XQZ', expiresAt: '2026-11-28' })],
    [
      'token com quebra de linha',
      () => toAccessGrant({ token: `${TOKEN.slice(1)}\n`, expiresAt: '2026-11-28' }),
    ],
    ['expiração inválida', () => toAccessGrant({ token: TOKEN, expiresAt: 'XQZ' })],
    [
      'acesso com campo extra',
      () => toAccessGrant({ token: TOKEN, expiresAt: '2026-11-28', protocol: 'XQZ' }),
    ],
    ['status desconhecido', () => toTrackingReport({ ...REPORT, status: 'XQZ' })],
    ['desfecho desconhecido', () => toTrackingReport({ ...REPORT, outcome: 'XQZ' })],
    ['data com hora', () => toTrackingReport({ ...REPORT, receivedOn: '2026-11-18T10:00:00Z' })],
    ['canReply ausente', () => toTrackingReport({ ...REPORT, canReply: undefined })],
    ['campo extra com nome', () => toTrackingReport({ ...REPORT, analystName: 'XQZ' })],
    [
      'linha do tempo com status desconhecido',
      () => toTrackingReport({ ...REPORT, timeline: [{ on: '2026-11-18', status: 'XQZ' }] }),
    ],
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
