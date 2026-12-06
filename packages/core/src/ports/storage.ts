/**
 * Small key-value store (web: `sessionStorage`, React Native: async storage).
 *
 * SECURITY: never store credentials, card data or PII here (doc 09).
 */
export interface StoragePort {
  get(key: string): Promise<string | undefined>;
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
}
