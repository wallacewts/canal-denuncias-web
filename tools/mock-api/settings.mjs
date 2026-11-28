// Parâmetros e categorias administrativas simulados (CAT-02 e CAT-03 da API), conforme
// specs/010-backoffice-admin-settings/contracts/mock-admin-api.md e openapi/admin.json. Só para desenvolvimento e e2e:
// o build dos apps nunca importa este arquivo. A matriz de quem edita cada chave é cópia do catálogo da API
// (`settings-catalog.ts`) e fica só aqui, em tools/.
import { randomUUID } from 'node:crypto';
import { currentSession, now } from './auth.mjs';

const ADMIN = '/api/admin/v1';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CODE = /^[A-Z][A-Z0-9_]{1,39}$/;
const SORT_MAX = 1_000_000;

/** Catálogo da API: unidade, limites, habilidade de edição e o padrão do seed (`SeedCatalog`). */
const CATALOG = {
  'sla.triageHours': { unit: 'HOURS', min: 1, max: 720, ability: 'settings.sla', value: 72 },
  'sla.investigationDays': { unit: 'DAYS', min: 1, max: 365, ability: 'settings.sla', value: 30 },
  'reporter.replyDeadlineDays': {
    unit: 'DAYS',
    min: 1,
    max: 180,
    ability: 'settings.sla',
    value: 30,
  },
  'identityReveal.windowMinutes': {
    unit: 'MINUTES',
    min: 5,
    max: 1440,
    ability: 'settings.sla',
    value: 30,
  },
  // Feature 013 da API (anexos): quantidade de arquivos por denúncia, editada com `settings.sla`.
  'attachments.reporterMaxFiles': {
    unit: 'COUNT',
    min: 1,
    max: 20,
    ability: 'settings.sla',
    value: 5,
  },
  'retention.invalidDays': {
    unit: 'DAYS',
    min: 30,
    max: 3650,
    ability: 'retention.manage',
    value: 180,
  },
  'retention.unsubstantiatedDays': {
    unit: 'DAYS',
    min: 30,
    max: 3650,
    ability: 'retention.manage',
    value: 365,
  },
  'retention.substantiatedDays': {
    unit: 'DAYS',
    min: 30,
    max: 3650,
    ability: 'retention.manage',
    value: 1825,
  },
};

const SEED_DATE = '2026-01-01T00:00:00.000Z';

/** Estado do catálogo da sessão de teste, criado na primeira leitura a partir das categorias públicas do simulador. */
export function catalogOf(auth, publicCategories) {
  if (!auth.catalog) {
    auth.catalog = {
      settings: Object.fromEntries(
        Object.entries(CATALOG).map(([key, d]) => [key, { value: d.value, updatedAt: SEED_DATE }]),
      ),
      categories: [
        ...publicCategories.map((c, i) => ({
          id: randomUUID(),
          code: c.code,
          name: c.name,
          description: c.description,
          active: true,
          sortOrder: (i + 1) * 10,
        })),
        {
          id: randomUUID(),
          code: 'SIMULADA_ANTIGA',
          name: 'Categoria antiga',
          description: 'Categoria desativada, ainda presente em denúncias antigas.',
          active: false,
          sortOrder: 90,
        },
      ],
    };
  }
  return auth.catalog;
}

const ordered = (categories) =>
  [...categories].sort((a, b) => a.sortOrder - b.sortOrder || a.code.localeCompare(b.code));

/** Categorias ativas para a lista pública, no formato de `GET /api/public/v1/categories`. */
export const publicCategoriesOf = (auth, publicCategories) =>
  ordered(catalogOf(auth, publicCategories).categories)
    .filter((c) => c.active)
    .map(({ code, name, description }) => ({ code, name, description }));

const settingView = (acc, key, s) => {
  const d = CATALOG[key];
  return {
    key,
    value: s.value,
    unit: d.unit,
    min: d.min,
    max: d.max,
    editable: acc.abilities.includes(d.ability),
    updatedAt: s.updatedAt,
  };
};

const onlyKeys = (body, keys) =>
  typeof body === 'object' &&
  body !== null &&
  !Array.isArray(body) &&
  Object.keys(body).every((k) => keys.includes(k));
const isName = (v) => typeof v === 'string' && v.length >= 1 && v.length <= 80;
const isDescription = (v) => typeof v === 'string' && v.length <= 500;
const isSort = (v) => Number.isInteger(v) && v >= 0 && v <= SORT_MAX;

/**
 * Trata `/settings` e `/categories` administrativos. Devolve false se a rota não for dela.
 * `helpers`: { json, apiError, readBody, scenario, publicCategories }.
 */
export async function handleSettings(req, res, url, auth, helpers) {
  const { json, apiError, readBody, scenario, publicCategories } = helpers;
  const path = url.pathname;
  const isSettings = path === `${ADMIN}/settings` || path.startsWith(`${ADMIN}/settings/`);
  const isCategories = path === `${ADMIN}/categories` || path.startsWith(`${ADMIN}/categories/`);
  if (!isSettings && !isCategories) return false;

  const noStore = { 'Cache-Control': 'no-store' };
  const fail = (status, error, message, extra = {}) => (
    json(res, status, { ...apiError(status, error, message), ...extra }, noStore),
    true
  );
  const badRequest = () => fail(400, 'Bad Request', 'Requisição inválida.');
  const denied = () => fail(403, 'Forbidden', 'Acesso negado.', { code: 'ACCESS_DENIED' });
  const ok = (status, body) => (json(res, status, body, noStore), true);

  const cur = currentSession(req, auth);
  if (!cur || cur.s.mfa !== 'verified') return fail(401, 'Unauthorized', 'Não autenticado.');
  const acc = cur.acc;
  const catalog = catalogOf(auth, publicCategories);

  let body = {};
  if (req.method !== 'GET') {
    const raw = await readBody(req);
    try {
      body = raw ? JSON.parse(raw) : {};
    } catch {
      return badRequest();
    }
  }

  if (isSettings) {
    const key =
      path === `${ADMIN}/settings`
        ? null
        : decodeURIComponent(path.slice(`${ADMIN}/settings/`.length));
    if (key === null && req.method === 'GET') {
      if (!acc.abilities.includes('settings.sla') && !acc.abilities.includes('retention.manage'))
        return denied();
      if (scenario.settings === 'error') return fail(500, 'Internal Server Error', 'Erro interno.');
      return ok(
        200,
        Object.entries(catalog.settings).map(([k, s]) => settingView(acc, k, s)),
      );
    }
    if (key !== null && req.method === 'PUT') {
      if (!/^[A-Za-z0-9_.]{1,80}$/.test(key)) return badRequest();
      if (!(key in CATALOG)) return fail(404, 'Not Found', 'Parâmetro não encontrado.');
      if (!acc.abilities.includes(CATALOG[key].ability)) return denied();
      const d = CATALOG[key];
      if (
        !onlyKeys(body, ['value']) ||
        !Number.isInteger(body.value) ||
        body.value < d.min ||
        body.value > d.max
      )
        return badRequest();
      const s = catalog.settings[key];
      if (s.value !== body.value) {
        s.value = body.value;
        s.updatedAt = new Date(now(auth)).toISOString();
      }
      return ok(200, settingView(acc, key, s));
    }
    return false;
  }

  // Categorias.
  if (!acc.abilities.includes('categories.manage')) return denied();
  if (path === `${ADMIN}/categories` && req.method === 'GET')
    return ok(200, ordered(catalog.categories));
  if (path === `${ADMIN}/categories` && req.method === 'POST') {
    const valid =
      onlyKeys(body, ['code', 'name', 'description', 'sortOrder']) &&
      typeof body.code === 'string' &&
      CODE.test(body.code) &&
      isName(body.name) &&
      isSort(body.sortOrder) &&
      (body.description === undefined || isDescription(body.description));
    if (!valid) return badRequest();
    if (catalog.categories.some((c) => c.code === body.code))
      return fail(409, 'Conflict', 'Conflito.', { code: 'CATEGORY_CODE_TAKEN' });
    const created = {
      id: randomUUID(),
      code: body.code,
      name: body.name,
      description: body.description ? body.description : null,
      active: true,
      sortOrder: body.sortOrder,
    };
    catalog.categories.push(created);
    return ok(201, created);
  }
  const id = path.slice(`${ADMIN}/categories/`.length);
  if (req.method === 'PATCH' && !id.includes('/')) {
    if (!UUID.test(id)) return badRequest();
    const valid =
      onlyKeys(body, ['name', 'description', 'sortOrder', 'active']) &&
      Object.keys(body).length > 0 &&
      (body.name === undefined || isName(body.name)) &&
      (body.description === undefined ||
        body.description === null ||
        isDescription(body.description)) &&
      (body.sortOrder === undefined || isSort(body.sortOrder)) &&
      (body.active === undefined || typeof body.active === 'boolean');
    if (!valid) return badRequest();
    const category = catalog.categories.find((c) => c.id === id);
    if (!category) return fail(404, 'Not Found', 'Categoria não encontrada.');
    if (body.name !== undefined) category.name = body.name;
    if (body.description !== undefined) category.description = body.description || null;
    if (body.sortOrder !== undefined) category.sortOrder = body.sortOrder;
    if (body.active !== undefined) category.active = body.active;
    return ok(200, category);
  }
  return false;
}
