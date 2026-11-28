// Validador mínimo de JSON Schema para os testes de contrato do simulador (contract.test.mjs e
// reports-contract.test.mjs). Sem dependência nova: cobre só as palavras-chave que os contratos da API usam.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const typeOf = (v) =>
  v === null ? 'null' : Array.isArray(v) ? 'array' : Number.isInteger(v) ? 'integer' : typeof v;

/** Carrega `openapi/<file>` e devolve o validador e os atalhos para operações e respostas. */
export function loadContract(file) {
  const contract = JSON.parse(
    readFileSync(join(import.meta.dirname, '../../openapi', file), 'utf8'),
  );
  const resolve = (schema) =>
    schema.$ref ? resolve(contract.components.schemas[schema.$ref.split('/').pop()]) : schema;

  /** Erros do valor contra o schema (caminho e palavra-chave). `skipPattern` lista caminhos sem conferência de padrão. */
  function validate(value, rawSchema, path = '$', skipPattern = new Set()) {
    const schema = resolve(rawSchema);
    const errors = [];
    const fail = (keyword) => errors.push(`${path}: ${keyword}`);
    if (schema.anyOf || schema.oneOf) {
      const options = schema.anyOf ?? schema.oneOf;
      const passing = options.filter((o) => validate(value, o, path, skipPattern).length === 0);
      if (schema.anyOf ? passing.length === 0 : passing.length !== 1)
        fail(schema.anyOf ? 'anyOf' : 'oneOf');
      return errors;
    }
    const actual = typeOf(value);
    const types = schema.type === undefined ? null : [schema.type].flat();
    if (types && !types.some((t) => t === actual || (t === 'number' && actual === 'integer')))
      return (fail(`type ${types.join(',')}`), errors);
    if (schema.enum && !schema.enum.includes(value)) fail('enum');
    if ('const' in schema && value !== schema.const) fail('const');
    if (actual === 'string') {
      if (schema.minLength !== undefined && value.length < schema.minLength) fail('minLength');
      if (schema.maxLength !== undefined && value.length > schema.maxLength) fail('maxLength');
      if (schema.pattern && !skipPattern.has(path) && !new RegExp(schema.pattern).test(value))
        fail('pattern');
      if (schema.format === 'uuid' && !/^[0-9a-f-]{36}$/i.test(value)) fail('format uuid');
    }
    if (actual === 'integer' || actual === 'number') {
      if (schema.minimum !== undefined && value < schema.minimum) fail('minimum');
      if (schema.maximum !== undefined && value > schema.maximum) fail('maximum');
    }
    if (actual === 'array') {
      if (schema.maxItems !== undefined && value.length > schema.maxItems) fail('maxItems');
      if (schema.items)
        value.forEach((item, i) =>
          errors.push(...validate(item, schema.items, `${path}[${i}]`, skipPattern)),
        );
    }
    if (actual === 'object') {
      for (const key of schema.required ?? []) if (!(key in value)) fail(`required ${key}`);
      for (const [key, item] of Object.entries(value)) {
        const child = schema.properties?.[key];
        if (child) errors.push(...validate(item, child, `${path}.${key}`, skipPattern));
        else if (schema.additionalProperties === false) fail(`additionalProperties ${key}`);
        else if (typeof schema.additionalProperties === 'object')
          errors.push(
            ...validate(item, schema.additionalProperties, `${path}.${key}`, skipPattern),
          );
      }
    }
    return errors;
  }

  const operation = (path, method) => contract.paths[path][method];
  const responseSchema = (path, method, status) =>
    operation(path, method).responses[status].content['application/json'].schema;
  return { contract, validate, operation, responseSchema };
}
