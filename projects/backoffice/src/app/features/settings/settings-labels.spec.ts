import {
  formatNumber,
  rangeLabel,
  settingGroup,
  settingHelp,
  settingName,
  unitLabel,
} from './settings-labels';
import { setting } from './settings.testing';

describe('rótulos dos parâmetros (feature 010, R4)', () => {
  it.each([
    ['sla.triageHours', 'Prazo de triagem'],
    ['sla.investigationDays', 'Prazo de apuração'],
    ['reporter.replyDeadlineDays', 'Prazo de resposta do denunciante'],
    ['identityReveal.windowMinutes', 'Janela de revelação de identidade'],
    ['retention.invalidDays', 'Retenção de denúncias inválidas'],
    ['retention.unsubstantiatedDays', 'Retenção de denúncias improcedentes'],
    ['retention.substantiatedDays', 'Retenção de denúncias procedentes'],
    ['attachments.reporterMaxFiles', 'Anexos por denúncia'],
  ])('%s → "%s", com ajuda', (key, name) => {
    expect(settingName(key)).toBe(name);
    expect(settingHelp(key)).toMatch(/\.$/);
  });

  it('chave desconhecida aparece pela própria chave, sem ajuda', () => {
    expect(settingName('sla.newKey')).toBe('sla.newKey');
    expect(settingHelp('sla.newKey')).toBeNull();
  });

  it('unidade por extenso, no singular só para 1', () => {
    expect(unitLabel('HOURS', 1)).toBe('hora');
    expect(unitLabel('HOURS', 2)).toBe('horas');
    expect(unitLabel('DAYS', 1)).toBe('dia');
    expect(unitLabel('DAYS', 30)).toBe('dias');
    expect(unitLabel('MINUTES', 0)).toBe('minutos');
    expect(unitLabel('COUNT', 1)).toBe('arquivo');
    expect(unitLabel('COUNT', 20)).toBe('arquivos');
    expect(unitLabel('WEEKS', 3)).toBe('WEEKS');
  });

  it('números e limites em pt-BR', () => {
    expect(formatNumber(3650)).toBe('3.650');
    expect(rangeLabel(setting())).toBe('de 1 a 720 horas');
    expect(rangeLabel(setting({ unit: 'DAYS', min: 30, max: 3650 }))).toBe('de 30 a 3.650 dias');
  });

  it('grupo pelo prefixo da chave (só visual)', () => {
    expect(settingGroup('retention.invalidDays')).toBe('retention');
    expect(settingGroup('sla.triageHours')).toBe('service');
    expect(settingGroup('identityReveal.windowMinutes')).toBe('service');
    expect(settingGroup('attachments.reporterMaxFiles')).toBe('attachments');
    expect(settingGroup('qualquer')).toBe('service');
  });
});
