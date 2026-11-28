import { Component } from '@angular/core';
import { PageHeader } from '@canal/shared';
import { PrivacyNoticeContent } from './privacy-notice-content';

/** Página do aviso de privacidade (PINF-02), com o índice das seções. */
@Component({
  selector: 'app-privacy-notice-page',
  imports: [PageHeader, PrivacyNoticeContent],
  template: `
    <lib-page-header title="Aviso de privacidade" />
    <app-privacy-notice-content [showToc]="true" />
  `,
})
export class PrivacyNoticePage {}
