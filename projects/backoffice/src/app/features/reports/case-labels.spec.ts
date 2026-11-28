import {
  actorLabel,
  historyText,
  transitionDone,
  transitionLabel,
  unmetLabel,
} from './case-labels';
import { historyEvents } from './case.testing';
import type { HistoryEvent } from './case.types';
import { REPORT_STATUSES } from './report-labels';

describe('rótulos da tratativa (R3, R12)', () => {
  it('ação de cada destino; "apuração" e o verbo de retomar quando vem de aguardar o denunciante', () => {
    for (const to of REPORT_STATUSES) expect(transitionLabel(to, 'RECEIVED')).not.toBe('');
    expect(transitionLabel('IN_TRIAGE', 'RECEIVED')).toBe('Iniciar triagem');
    expect(transitionLabel('UNDER_INVESTIGATION', 'IN_TRIAGE')).toBe('Encaminhar para apuração');
    expect(transitionLabel('UNDER_INVESTIGATION', 'AWAITING_REPORTER')).toBe('Retomar apuração');
    expect(transitionLabel('AWAITING_REPORTER', 'UNDER_INVESTIGATION')).toBe(
      'Aguardar o denunciante',
    );
    expect(transitionLabel('CONCLUDED', 'UNDER_INVESTIGATION')).toBe('Concluir');
    expect(transitionLabel('INVALID', 'IN_TRIAGE')).toBe('Marcar como inválida');
    expect(transitionLabel('ARCHIVED', 'CONCLUDED')).toBe('Arquivar');
    expect(transitionDone('UNDER_INVESTIGATION')).toBe('Status alterado para Em apuração.');
  });

  it('condições pendentes: responsável, mensagem ao denunciante e texto genérico para código desconhecido', () => {
    expect(unmetLabel('ASSIGNEE')).toBe('Defina o responsável antes.');
    expect(unmetLabel('REPORTER_MESSAGE')).toBe('Envie uma mensagem ao denunciante antes.');
    expect(unmetLabel('QUALQUER_COISA')).toBe('Falta cumprir uma condição antes desta mudança.');
  });

  it('texto de cada evento e autor, com fallback para tipo desconhecido', () => {
    expect(historyEvents.map(historyText)).toEqual([
      'Status: Recebida',
      'Ana Analista passou a ser responsável',
      'Ana Analista deixou de ser responsável',
      'Bia Souza foi bloqueada por conflito de interesse',
      'Gestora Lima declarou conflito de interesse',
      'Bloqueio de Bia Souza removido',
      'Status: Em apuração → Concluída',
      'Status: Concluída → Arquivada',
    ]);
    expect(historyText({ type: 'NOVO_TIPO' } as unknown as HistoryEvent)).toBe('Evento registrado');
    expect(actorLabel(historyEvents[0].actor)).toBe('Denunciante');
    expect(actorLabel(historyEvents[1].actor)).toBe('Gestora Lima');
    expect(actorLabel(historyEvents[7].actor)).toBe('Sistema');
  });
});
