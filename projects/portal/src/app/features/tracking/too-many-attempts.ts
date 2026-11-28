/**
 * Mensagem do 429 da abertura do acesso (`TOO_MANY_ATTEMPTS`, PUB-01): a da voz do design system ("Muitas tentativas
 * em pouco tempo…"), com a espera do `Retry-After` arredondada para cima em minutos. O limite é igual para protocolo
 * existente ou não (D76 da API), então a mensagem não revela nada sobre a denúncia. Sem o cabeçalho, ou com um valor
 * que não seja um número de segundos, fica o texto padrão ("alguns minutos").
 */
export function tooManyAttemptsMessage(retryAfter: string | null): string {
  const seconds = retryAfter !== null && /^\d+$/.test(retryAfter.trim()) ? Number(retryAfter) : NaN;
  if (!Number.isFinite(seconds)) {
    return 'Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente de novo.';
  }
  const minutes = Math.max(1, Math.ceil(seconds / 60));
  return `Muitas tentativas em pouco tempo. Aguarde ${minutes} ${minutes === 1 ? 'minuto' : 'minutos'} e tente de novo.`;
}
