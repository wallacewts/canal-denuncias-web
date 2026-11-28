import { HttpErrorResponse } from '@angular/common/http';
import {
  CASE_MESSAGES,
  MESSAGE_TEXTS,
  classifyCaseError,
  classifyMessageError,
} from './case-messages';

const error = (status: number, code?: string) =>
  new HttpErrorResponse({
    status,
    error: {
      statusCode: status,
      error: 'X',
      message: 'mensagem crua da API',
      requestId: 'r',
      code,
    },
  });

describe('classifyCaseError (R5)', () => {
  it.each([
    ['JUSTIFICATION_REQUIRED', 'Escreva a justificativa para esta mudança.'],
    ['OUTCOME_REQUIRED', 'Escolha o desfecho para concluir.'],
    ['OUTCOME_NOT_ALLOWED', 'Esta mudança não aceita desfecho. Atualize a página e tente de novo.'],
    ['ASSIGNEE_REQUIRED', 'Defina o responsável antes de encaminhar para apuração.'],
    [
      'REPORTER_MESSAGE_REQUIRED',
      'Envie uma mensagem ao denunciante antes de aguardar a resposta dele.',
    ],
  ])('400 %s: requisito com a mensagem própria', (code, message) => {
    expect(classifyCaseError(error(400, code))).toEqual({ kind: 'invalid', message });
  });

  it('400 sem código: dados recusados', () => {
    expect(classifyCaseError(error(400))).toEqual({
      kind: 'invalid',
      message: 'Alguns dados não foram aceitos. Revise os campos destacados e tente de novo.',
    });
  });

  it.each(['REPORT_CHANGED', 'INVALID_TRANSITION'])('409 %s: denúncia mudou', (code) => {
    expect(classifyCaseError(error(409, code))).toEqual({
      kind: 'changed',
      message: 'Essa denúncia mudou enquanto você trabalhava. A tela foi atualizada.',
    });
  });

  it('409 REPORT_CLOSED: encerrada', () => {
    expect(classifyCaseError(error(409, 'REPORT_CLOSED'))).toEqual({
      kind: 'changed',
      message: 'A denúncia foi encerrada. A tela foi atualizada.',
    });
  });

  it.each([
    ['ASSIGNEE_NOT_ELIGIBLE', CASE_MESSAGES.notEligible],
    ['ASSIGNEE_BLOCKED', CASE_MESSAGES.assigneeBlocked],
    ['ALREADY_BLOCKED', CASE_MESSAGES.alreadyBlocked],
    ['NOT_BLOCKED', CASE_MESSAGES.notBlocked],
    ['BLOCK_TARGET_INVALID', CASE_MESSAGES.blockTarget],
  ])('409 %s: recusa com mensagem própria', (code, message) => {
    expect(classifyCaseError(error(409, code))).toEqual({ kind: 'refused', code, message });
  });

  it('404, 410 REPORT_SHREDDED e outros', () => {
    expect(classifyCaseError(error(404))).toEqual({ kind: 'not-found' });
    expect(classifyCaseError(error(410, 'REPORT_SHREDDED'))).toEqual({ kind: 'shredded' });
    expect(classifyCaseError(error(503))).toEqual({ kind: 'other' });
    expect(classifyCaseError(new Error('x'))).toEqual({ kind: 'other' });
    expect(JSON.stringify(classifyCaseError(error(400)))).not.toContain('mensagem crua');
  });
});

describe('classifyMessageError (feature 012, R6)', () => {
  it('400: texto recusado, fica no formulário', () => {
    expect(classifyMessageError(error(400))).toEqual({
      kind: 'invalid',
      message: 'A mensagem não foi aceita. Revise o texto e tente de novo.',
    });
  });

  it('409 REPORT_CLOSED: encerrada, rascunho mantido', () => {
    expect(classifyMessageError(error(409, 'REPORT_CLOSED'))).toEqual({
      kind: 'closed',
      message:
        'A denúncia foi encerrada e a mensagem não foi enviada. O texto que você escreveu continua no campo.',
    });
    expect(MESSAGE_TEXTS.closed).toContain('não foi enviada');
  });

  it('404, 410 e o resto', () => {
    expect(classifyMessageError(error(404))).toEqual({ kind: 'not-found' });
    expect(classifyMessageError(error(410, 'REPORT_SHREDDED'))).toEqual({ kind: 'shredded' });
    expect(classifyMessageError(error(503))).toEqual({ kind: 'other' });
    expect(classifyMessageError(new Error('x'))).toEqual({ kind: 'other' });
  });
});
