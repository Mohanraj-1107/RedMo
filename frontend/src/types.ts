export type ConnectionStatus = 'UP' | 'DOWN' | 'ISSUE';

export interface Connection {
  connectionId: number;
  connectionName: string;
  host: string;
  port: number;
  redisUserName?: string | null;
  connectionStatus: ConnectionStatus;
  createdOn?: number | null;
  modifiedOn?: number | null;
  lastConnectedOn?: number | null;
}

export interface ConnectionInput {
  connectionName: string;
  host: string;
  port: number;
  redisUserName?: string;
  redisPassword?: string;
}

export type RedisType = 'string' | 'list' | 'set' | 'hash' | 'zset';

/** A key name + its data type, as returned by the key list. */
export interface KeyEntry {
  name: string;
  type: string;
}

export interface ScoredMember {
  member: string;
  score: number;
}

export type KeyValue = string | Record<string, string> | string[] | ScoredMember[];

export interface KeyInfo {
  type: string;
  value: KeyValue;
  ttl: number;
  size: number;
}

export interface RedisStats {
  totalKeys: number;
  usedMemoryBytes: number | null;
  maxMemoryBytes: number | null;
  sampledKeys: number;
  sampleLimit: number;
  scanComplete: boolean;
  memoryUsageAvailable: boolean;
  largestKeys: { name: string; type: string; memoryBytes: number }[];
}

export interface TestResult {
  status: string;
  reachable: boolean;
  message?: string;
  ping?: string;
}

/** Payload for creating a key of any type. */
export interface KeyCreateInput {
  key: string;
  type: RedisType;
  stringValue?: string;
  listValues?: string[];
  hashFields?: Record<string, string>;
  zsetMembers?: ScoredMember[];
  ttl?: number;
}

export type KeyOp =
  | 'set'
  | 'lpush'
  | 'rpush'
  | 'lrem'
  | 'sadd'
  | 'srem'
  | 'hset'
  | 'hdel'
  | 'zadd'
  | 'zrem'
  | 'rename'
  | 'copy'
  | 'expire'
  | 'persist'
  | 'incr'
  | 'decr';

/** Payload for a single type-specific mutation. */
export interface KeyMutationInput {
  key: string;
  op: KeyOp;
  value?: string;
  values?: string[];
  field?: string;
  member?: string;
  score?: number;
  ttl?: number;
  hashFields?: Record<string, string>;
  zsetMembers?: ScoredMember[];
  newKey?: string;
  amount?: number;
}
