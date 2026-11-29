import { BreakpointObserver } from '@angular/cdk/layout';
import {
  Component,
  DestroyRef,
  type ElementRef,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatSidenav, MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import { ActivatedRoute, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { PageContainer } from '@canal/shared/layout';
import { map } from 'rxjs';
import { routeAllowed } from '../features/auth/auth.guards';
import { StaffSession } from '../features/auth/staff-session';
import { NAV_DRAWER_QUERY } from './breakpoints';
import { SessionExpiryBanner } from './session-expiry-banner';

interface NavItem {
  path: string;
  label: string;
}

/** Até `breakpoint-nav-drawer` o menu é gaveta (FR-025: 320 px e zoom de 200%; feature 018: até 1023 px). */
const NARROW = NAV_DRAWER_QUERY;

/** Altura padrão da barra do topo (`toolbar-height`), até a primeira medição do cabeçalho. */
const DEFAULT_HEADER_HEIGHT = 64;

/**
 * Área autenticada da equipe (protegida pelo `authGuard`). O menu é derivado das declarações das rotas filhas
 * (`data.nav` e `data.ability`) e das permissões efetivas devolvidas pela API (Q1): o front não copia a matriz de
 * perfis, e a API continua checando cada rota.
 *
 * Layout administrativo (feature 018, D2): quem rola é o documento. O cabeçalho (barra do topo e aviso de expiração) é
 * fixo (`sticky`), e o menu fica fixo na janela logo abaixo dele (`fixedInViewport`, com o `fixedTopGap` medido), como
 * coluna de 256 px a partir de 1024 px e como gaveta sobreposta abaixo disso (`breakpoint-nav-drawer`). O contêiner e a área de conteúdo do Material
 * perdem a altura fixa e o `overflow`: nada do conteúdo fica escondido, e o Router volta ao topo a cada tela. As telas
 * ficam na moldura administrativa (até 90rem, centralizada).
 */
@Component({
  selector: 'app-shell',
  imports: [
    MatButtonModule,
    MatIconModule,
    MatListModule,
    MatSidenavModule,
    MatToolbarModule,
    RouterLink,
    RouterLinkActive,
    PageContainer,
    RouterOutlet,
    SessionExpiryBanner,
  ],
  template: `
    <div class="top" #top>
      <mat-toolbar class="toolbar">
        @if (narrow()) {
          <button
            mat-icon-button
            type="button"
            aria-label="Menu"
            aria-controls="menu-principal"
            [attr.aria-expanded]="sidenav().opened"
            (click)="sidenav().toggle()"
          >
            <mat-icon fontSet="material-symbols-outlined" aria-hidden="true">menu</mat-icon>
          </button>
        }
        <span class="title">Canal de Denúncias · Backoffice</span>
        <button mat-button type="button" (click)="signOut()">Sair</button>
      </mat-toolbar>
      <app-session-expiry-banner (signOut)="signOut()" />
    </div>
    <mat-sidenav-container class="container">
      <mat-sidenav
        id="menu-principal"
        class="menu"
        [mode]="narrow() ? 'over' : 'side'"
        [opened]="!narrow()"
        [fixedInViewport]="true"
        [fixedTopGap]="headerHeight()"
      >
        <mat-nav-list aria-label="Menu">
          @for (item of nav(); track item.path) {
            <a
              mat-list-item
              [routerLink]="item.path"
              routerLinkActive
              #rla="routerLinkActive"
              [activated]="rla.isActive"
              (click)="narrow() && sidenav().close()"
            >
              {{ item.label }}
            </a>
          }
        </mat-nav-list>
      </mat-sidenav>
      <mat-sidenav-content class="content">
        <lib-page width="admin">
          <router-outlet />
        </lib-page>
      </mat-sidenav-content>
    </mat-sidenav-container>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      min-height: 100dvh;
    }
    /* Cabeçalho fixo: barra do topo e aviso de expiração continuam visíveis com a página rolada. */
    .top {
      position: sticky;
      top: 0;
      z-index: 4;
    }
    .toolbar {
      gap: var(--canal-space-050);
    }
    /* No celular o nome fica numa linha só, cortado com reticências (D9); "Sair" continua visível. */
    .title {
      flex: 1;
      min-inline-size: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    /* O documento rola: sem a altura de 100% e o overflow do Material, nada fica escondido (P1) nem rola por dentro. */
    .container {
      flex: 1;
      overflow: visible;
    }
    .content {
      height: auto;
      overflow: visible;
      padding: var(--canal-space-150) max(var(--canal-gutter-inline), env(safe-area-inset-left));
    }
  `,
})
export class Shell {
  protected readonly sidenav = viewChild.required(MatSidenav);
  private readonly top = viewChild.required<ElementRef<HTMLElement>>('top');
  /** Altura do cabeçalho fixo, para o menu começar logo abaixo dele (muda com o aviso de expiração). */
  protected readonly headerHeight = signal(DEFAULT_HEADER_HEIGHT);
  protected readonly narrow = toSignal(
    inject(BreakpointObserver)
      .observe(NARROW)
      .pipe(map((state) => state.matches)),
    { initialValue: false },
  );

  protected readonly session = inject(StaffSession);
  private readonly children = inject(ActivatedRoute).routeConfig?.children ?? [];

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const element = this.top().nativeElement;
      const measure = () =>
        this.headerHeight.set(Math.round(element.getBoundingClientRect().height));
      measure();
      if (typeof ResizeObserver === 'undefined') return;
      const observer = new ResizeObserver(measure);
      observer.observe(element);
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }

  protected readonly nav = computed<NavItem[]>(() => {
    // Lido dentro do computed para o menu acompanhar o usuário atual (troca de sessão, perfil retirado).
    this.session.user();
    return this.children
      .filter((route) => typeof route.data?.['nav'] === 'string')
      .filter((route) => routeAllowed(route.data?.['ability'], (a) => this.session.can(a)))
      .map((route) => ({ path: route.path ?? '', label: route.data?.['nav'] as string }));
  });

  /** "Sair" (BAUTH-06): o mesmo caminho do "Sair desta sessão" do perfil (`StaffSession.signOut`). */
  protected signOut(): void {
    this.session.signOut();
  }
}
