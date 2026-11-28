import { DOCUMENT } from '@angular/common';
import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, type OnDestroy, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { ReporterSession } from '@canal/shared';
import { PublicApiConfiguration } from '@canal/shared/api/public';
import type { trackingSessionsControllerClose } from '@canal/shared/api/public/tracking';
// Entrada secundária: o barril levaria a lib inteira para o bundle inicial (ver src/http.ts).
import { API_CALLER_HANDLES } from '@canal/shared/http';

export type EndReason = 'expired' | 'logout';
/** `restored`: a página voltou do cache de navegação com o acesso ainda na memória. */
type EndCause = EndReason | 'unauthorized' | 'restored';

/** O encerramento no servidor nunca mostra mensagem: a saída acontece do mesmo jeito (PACC-04). */
const ANY_ERROR_STATUS = [0, ...Array.from({ length: 200 }, (_, i) => 400 + i)];

const WARN_BEFORE_MS = 2 * 60_000;
const TICK_MS = 15_000;

/**
 * Ciclo de vida do acesso do denunciante (research R3 e R5). Único ponto de encerramento: expirar (15 min), receber
 * 401, clicar em "Sair" ou a página voltar do cache de navegação apagam a credencial, cancelam os temporizadores e
 * levam à consulta com `replaceUrl`. "Sair" e a volta do cache pedem antes à API que apague a credencial
 * (`DELETE /tracking/sessions/current`, PUB-04), sem esperar a resposta; expirar e 401 não chamam nada (a credencial
 * já não vale). A função gerada do encerramento é carregada sob demanda ao abrir o acesso (chunk já baixado pela
 * consulta), para o construtor de requisições do cliente gerado (~5 kB) não ir para o bundle inicial. A credencial fica
 * só na `ReporterSession` (memória); este serviço nunca guarda o andamento nem as mensagens. O motivo do encerramento é lido uma vez pela tela de consulta (único mecanismo de
 * mensagem, analyze I3).
 */
@Injectable({ providedIn: 'root' })
export class ReporterAccess implements OnDestroy {
  private readonly session = inject(ReporterSession);
  private readonly router = inject(Router);
  private readonly window = inject(DOCUMENT).defaultView;
  private readonly http = inject(HttpClient);
  private readonly rootUrl = inject(PublicApiConfiguration).rootUrl;

  private readonly expiringState = signal(false);
  private readonly minutesState = signal(0);
  private readonly generationState = signal(0);
  private endReason: EndReason | null = null;
  private timers: ReturnType<typeof setTimeout>[] = [];
  private close: typeof trackingSessionsControllerClose | null = null;
  private tick: ReturnType<typeof setInterval> | null = null;

  readonly active = computed(() => this.session.token() !== null);
  readonly expiringSoon = this.expiringState.asReadonly();
  readonly minutesLeft = this.minutesState.asReadonly();
  readonly generation = this.generationState.asReadonly();

  private readonly onPageShow = (event: Event) => {
    if ((event as PageTransitionEvent).persisted && this.active()) this.end('restored');
  };

  constructor() {
    this.window?.addEventListener('pageshow', this.onPageShow);
  }

  open(token: string, expiresAt: Date): void {
    this.cancelTimers();
    this.endReason = null;
    this.generationState.update((g) => g + 1);
    this.session.start(token, expiresAt);
    this.loadClose();
    const remaining = expiresAt.getTime() - Date.now();
    this.timers.push(
      setTimeout(() => this.startWarning(expiresAt), Math.max(0, remaining - WARN_BEFORE_MS)),
      setTimeout(() => this.end('expired'), Math.max(0, remaining)),
    );
    if (remaining <= WARN_BEFORE_MS) this.startWarning(expiresAt);
  }

  /** Verdadeiro só se a resposta pertence ao acesso ainda aberto (analyze C1). */
  isCurrent(generation: number): boolean {
    return this.active() && generation === this.generationState();
  }

  end(cause: EndCause): void {
    if (!this.active()) return;
    if (cause === 'logout' || cause === 'restored') this.revoke();
    this.cancelTimers();
    this.session.clear();
    this.expiringState.set(false);
    this.generationState.update((g) => g + 1);
    this.endReason = cause === 'logout' ? 'logout' : 'expired';
    void this.router.navigateByUrl('/consultar', { replaceUrl: true });
  }

  /** Lê o motivo do último encerramento uma única vez. */
  consumeEndReason(): EndReason | null {
    const reason = this.endReason;
    this.endReason = null;
    return reason;
  }

  ngOnDestroy(): void {
    this.cancelTimers();
    this.window?.removeEventListener('pageshow', this.onPageShow);
  }

  /**
   * Pede o encerramento da credencial no servidor. Precisa sair antes de `session.clear()`: o `credentialsInterceptor`
   * lê o token na assinatura, que é síncrona. Falha (rede, 401, 503) não impede a saída e não mostra mensagem.
   */
  private revoke(): void {
    // Ainda não carregada (só se a pessoa sair no mesmo instante em que entrou): a credencial expira sozinha.
    this.close?.(
      this.http,
      this.rootUrl,
      undefined,
      new HttpContext().set(API_CALLER_HANDLES, ANY_ERROR_STATUS),
    ).subscribe({ error: () => undefined });
  }

  private loadClose(): void {
    if (this.close) return;
    import('@canal/shared/api/public/tracking').then(
      (m) => (this.close = m.trackingSessionsControllerClose),
      () => undefined,
    );
  }

  private startWarning(expiresAt: Date): void {
    if (this.expiringState()) return;
    const update = () =>
      this.minutesState.set(Math.max(1, Math.ceil((expiresAt.getTime() - Date.now()) / 60_000)));
    update();
    this.expiringState.set(true);
    this.tick = setInterval(update, TICK_MS);
  }

  private cancelTimers(): void {
    this.timers.forEach(clearTimeout);
    this.timers = [];
    if (this.tick) clearInterval(this.tick);
    this.tick = null;
  }
}
