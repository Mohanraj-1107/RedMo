import axios from 'axios';
import type {
  Connection,
  ConnectionInput,
  KeyCreateInput,
  KeyEntry,
  KeyInfo,
  KeyMutationInput,
  RedisStats,
  TestResult,
} from './types';

// The backend context path is /redis/api; the Vite dev server proxies /redis.
const http = axios.create({ baseURL: '/redis/api' });

export function errorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: string } | undefined;
    if (data?.message) return data.message;
    return error.message;
  }
  return String(error);
}

export async function listConnections(): Promise<Connection[]> {
  const { data } = await http.get('/connection');
  return (data.connections as Connection[]) ?? [];
}

export async function createConnection(input: ConnectionInput): Promise<Connection> {
  const { data } = await http.post('/connection', input);
  return data.connection as Connection;
}

export async function updateConnection(id: number, input: ConnectionInput): Promise<Connection> {
  const { data } = await http.put(`/connection/${id}`, input);
  return data.connection as Connection;
}

export async function deleteConnection(id: number): Promise<void> {
  await http.delete(`/connection/${id}`);
}

export async function connect(id: number): Promise<TestResult> {
  const { data } = await http.post(`/connection/connect/${id}`);
  return data as TestResult;
}

export async function testSaved(id: number): Promise<TestResult> {
  const { data } = await http.post(`/connection/test/${id}`);
  return data as TestResult;
}

export async function testUnsaved(input: ConnectionInput): Promise<TestResult> {
  const { data } = await http.post('/connection/test', input);
  return data as TestResult;
}

export async function listKeys(id: number, pattern?: string, limit = 1000): Promise<KeyEntry[]> {
  const { data } = await http.get(`/connection/${id}/keys`, {
    params: { pattern: pattern || '*', limit },
  });
  return (data.keys as KeyEntry[]) ?? [];
}

export async function getRedisStats(id: number): Promise<RedisStats> {
  const { data } = await http.get(`/connection/${id}/stats`);
  return data.stats as RedisStats;
}

export async function getKey(id: number, key: string): Promise<KeyInfo> {
  const { data } = await http.get(`/connection/${id}/key`, { params: { key } });
  return data.key as KeyInfo;
}

export async function createKey(id: number, input: KeyCreateInput): Promise<void> {
  await http.post(`/connection/${id}/key`, input);
}

export async function mutateKey(id: number, input: KeyMutationInput): Promise<void> {
  await http.post(`/connection/${id}/key/op`, input);
}

export async function removeKey(id: number, key: string): Promise<void> {
  await http.delete(`/connection/${id}/key`, { params: { key } });
}

export async function deleteKeys(id: number, keys: string[]): Promise<void> {
  await http.post(`/connection/${id}/keys/delete`, { keys });
}
