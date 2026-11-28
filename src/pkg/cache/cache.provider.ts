// Anything that implements this can be the cache (redis, in-memory, ...)
export interface CacheProvider {
  get(key: string): Promise<string | null>;
  smembers(key: string): Promise<string[]>;
  set(key: string, value: string, ttlSeconds: number): Promise<void>;
  sadd(key: string, member: string, ttlSeconds: number): Promise<void>;
  del(key: string): Promise<void>;
  srem(key: string, member: string): Promise<void>;
  incr(key: string, ttlSeconds: number): Promise<number>;
}
