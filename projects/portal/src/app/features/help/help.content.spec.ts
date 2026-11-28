import { HELP_FAQ, HELP_LINK_TARGETS, REQUIRED_FAQ_IDS } from './help.content';

describe('conteúdo da ajuda (PINF-03)', () => {
  it('responde às cinco perguntas obrigatórias', () => {
    const ids = HELP_FAQ.map((item) => item.id);
    for (const id of REQUIRED_FAQ_IDS) expect(ids).toContain(id);
  });

  it('toda pergunta termina com "?" e tem resposta; ids únicos', () => {
    for (const item of HELP_FAQ) {
      expect(item.question.endsWith('?')).toBe(true);
      expect(item.answer.length).toBeGreaterThan(0);
    }
    expect(new Set(HELP_FAQ.map((item) => item.id)).size).toBe(HELP_FAQ.length);
  });

  it('todo link aponta para uma rota do portal', () => {
    const links = HELP_FAQ.flatMap((item) =>
      item.answer.flatMap((paragraph) =>
        paragraph.filter((part) => typeof part !== 'string').map((part) => part.link),
      ),
    );
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) expect(HELP_LINK_TARGETS).toContain(link);
  });
});
