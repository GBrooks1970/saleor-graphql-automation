/**
 * Response shape guards (SGR-MAINT-04).
 *
 * `response.json()` returns `unknown` data. These guards check the exact shape a caller
 * relies on before it is used, so a wrong shape fails with a clear reason instead of
 * passing on a truthy value or failing later inside another library.
 */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** True when `json.data.shop.name` is a non-empty, non-blank string. */
export function hasShopName(json: unknown): json is { data: { shop: { name: string } } } {
  if (!isRecord(json) || !isRecord(json.data) || !isRecord(json.data.shop)) {
    return false;
  }
  const name = json.data.shop.name;
  return typeof name === 'string' && name.trim().length > 0;
}

/** True when `data` is introspection data: an object `__schema` with a `types` array. */
export function isIntrospectionData(data: unknown): data is { __schema: { types: unknown[] } } {
  return isRecord(data) && isRecord(data.__schema) && Array.isArray(data.__schema.types);
}
