/*
 * Entry point `@canal/shared/api/public/attachments`: funções geradas dos anexos do denunciante (ATT-02, feature 013 da
 * API): envio (multipart, um arquivo por requisição), lista e download. Importadas do próprio arquivo de cada rota, como
 * as do envio e do acompanhamento, para só irem aos chunks do wizard e do acompanhamento (feature 014 do front, R3).
 */
export * from '../lib/api/generated/public/fn/public/reporter-attachments-controller-content';
export * from '../lib/api/generated/public/fn/public/reporter-attachments-controller-list';
export * from '../lib/api/generated/public/fn/public/reporter-attachments-controller-upload';
