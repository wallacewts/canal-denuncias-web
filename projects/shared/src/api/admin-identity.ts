/*
 * Entry point `@canal/shared/api/admin/identity`: funções geradas da revelação da identidade (IDV-02 a IDV-06: pedido,
 * pedidos da denúncia, fila do DPO, decisão e identidade), usadas só pela aba "Identidade" do detalhe e pela fila do
 * DPO, carregadas sob demanda (feature 015, R1).
 */
export * from '../lib/api/generated/admin/fn/admin/reveal-decisions-controller-approve';
export * from '../lib/api/generated/admin/fn/admin/reveal-decisions-controller-identity';
export * from '../lib/api/generated/admin/fn/admin/reveal-decisions-controller-list';
export * from '../lib/api/generated/admin/fn/admin/reveal-decisions-controller-reject';
export * from '../lib/api/generated/admin/fn/admin/reveal-requests-controller-create';
export * from '../lib/api/generated/admin/fn/admin/reveal-requests-controller-list';
