import { useCallback, useEffect, useState } from 'react';
import { getRedisStats, errorMessage } from '../api';
import type { Connection, RedisStats } from '../types';
import { RefreshIcon } from './Icons';

interface Props {
  connection: Connection;
}

function formatBytes(bytes: number | null): string {
  if (bytes === null || !Number.isFinite(bytes)) return '—';
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const unitIndex = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** unitIndex).toFixed(unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
}

function formatLastConnected(timestamp?: number | null): string {
  if (!timestamp) return 'Not yet';
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(timestamp));
}

export default function StatsPage({ connection }: Props) {
  const [stats, setStats] = useState<RedisStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const refreshStats = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setStats(await getRedisStats(connection.connectionId));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [connection.connectionId]);

  useEffect(() => {
    void refreshStats();
  }, [refreshStats]);

  const memoryPercent =
    stats?.usedMemoryBytes !== null &&
    stats?.usedMemoryBytes !== undefined &&
    stats.maxMemoryBytes !== null &&
    stats.maxMemoryBytes > 0
      ? Math.min(100, Math.round((stats.usedMemoryBytes / stats.maxMemoryBytes) * 100))
      : null;
  const largestKeyBytes = Math.max(0, ...(stats?.largestKeys.map((key) => key.memoryBytes) ?? []));
  const topKey = stats?.memoryUsageAvailable ? stats.largestKeys[0] : undefined;

  return (
    <div className="redis-stats-page" aria-busy={loading}>
      <header className="stats-topbar">
        <div className="stats-topbar-title">
          <span className="status-dot up" aria-hidden="true" />
          <h1>
            {connection.connectionName}
            <span className="stats-topbar-host mono">{connection.host}:{connection.port}</span>
          </h1>
        </div>
        <div className="stats-topbar-actions">
          <button
            type="button"
            className="btn btn-ghost stats-refresh"
            aria-label="Refresh Redis metrics"
            onClick={() => void refreshStats()}
            disabled={loading}
          >
            <RefreshIcon size={14} className={loading ? 'stats-refresh-icon is-loading' : 'stats-refresh-icon'} />
            Refresh
          </button>
        </div>
      </header>

      {error && <p className="redis-stats-error" role="alert">{error}</p>}

      {stats ? (
        <>
          <div className="metrics-overview">
            <section className="metric-tile tone-keys" aria-label="Total keys">
              <p className="metric-eyebrow">Keys in database</p>
              <strong className="metric-value">{stats.totalKeys.toLocaleString()}</strong>
              <span className="metric-caption">live key count</span>
            </section>

            <section className="metric-tile tone-memory" aria-label="Memory used">
              <p className="metric-eyebrow">Memory used</p>
              <strong className="metric-value">{formatBytes(stats.usedMemoryBytes)}</strong>
              <span className="metric-caption">
                {memoryPercent === null ? 'no maxmemory set' : `${memoryPercent}% of limit`}
              </span>
            </section>

            <section className="metric-tile tone-limit" aria-label="Memory limit">
              <p className="metric-eyebrow">Memory limit</p>
              <strong className="metric-value">{stats.maxMemoryBytes === null ? 'None' : formatBytes(stats.maxMemoryBytes)}</strong>
              <span className="metric-caption">maxmemory setting</span>
            </section>

            <section className="metric-tile tone-largest" aria-label="Largest key">
              <p className="metric-eyebrow">Largest key</p>
              <strong className="metric-value">{topKey ? formatBytes(topKey.memoryBytes) : '—'}</strong>
              <span className="metric-caption mono" title={topKey?.name}>
                {topKey ? topKey.name : 'MEMORY USAGE unavailable'}
              </span>
            </section>
          </div>

          <section className="metrics-panel" aria-label="Connection info">
            <div className="metrics-panel-head">
              <h2 className="metrics-panel-title">Connection</h2>
            </div>
            <div className="conn-facts">
              <div className="conn-fact">
                <span className="conn-fact-label">Host</span>
                <span className="conn-fact-value mono">{connection.host}</span>
              </div>
              <div className="conn-fact">
                <span className="conn-fact-label">Port</span>
                <span className="conn-fact-value mono">{connection.port}</span>
              </div>
              <div className="conn-fact">
                <span className="conn-fact-label">User</span>
                <span className="conn-fact-value">{connection.redisUserName || 'default'}</span>
              </div>
              <div className="conn-fact">
                <span className="conn-fact-label">Last connect</span>
                <span className="conn-fact-value">{formatLastConnected(connection.lastConnectedOn)}</span>
              </div>
            </div>
          </section>

          <section className="metrics-panel top-keys-panel" aria-label="Top keys by memory">
            <div className="metrics-panel-head">
              <div className="top-keys-title">
                <h2 className="metrics-panel-title">Top keys by memory</h2>
                <p className="top-keys-subtitle">Biggest keys in this database, ranked by memory footprint</p>
              </div>
              {stats.memoryUsageAvailable && (
                <span className="top-keys-badge">
                  {stats.scanComplete
                    ? `All ${stats.sampledKeys.toLocaleString()} keys scanned`
                    : `Sampled ${stats.sampledKeys.toLocaleString()} of ${stats.sampleLimit.toLocaleString()}`}
                </span>
              )}
            </div>

            {stats.memoryUsageAvailable && stats.largestKeys.length > 0 ? (
              <div className="top-keys-table-wrap">
                <table className="top-keys-table">
                  <thead>
                    <tr>
                      <th scope="col" className="col-rank">#</th>
                      <th scope="col">Key</th>
                      <th scope="col">Type</th>
                      <th scope="col" className="col-size">Memory</th>
                      <th scope="col" className="col-share">Relative size</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.largestKeys.map((key, index) => {
                      const relativeSize = largestKeyBytes > 0 ? Math.max(4, (key.memoryBytes / largestKeyBytes) * 100) : 0;
                      return (
                        <tr key={key.name}>
                          <td className="col-rank">
                            <span className="top-key-rank mono">{index + 1}</span>
                          </td>
                          <td className="top-key-name mono" title={key.name}>{key.name}</td>
                          <td>
                            <span className={`stats-key-type type-${key.type}`}>{key.type}</span>
                          </td>
                          <td className="col-size top-key-size">{formatBytes(key.memoryBytes)}</td>
                          <td className="col-share">
                            <span className="top-key-bar" aria-hidden="true">
                              <span style={{ width: `${relativeSize}%` }} />
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="top-keys-empty">
                {stats.memoryUsageAvailable
                  ? 'No keys found in this database.'
                  : 'This Redis server may not support MEMORY USAGE, or the connection lacks permission for it.'}
              </div>
            )}
          </section>
        </>
      ) : (
        <div className="stats-loading-state" role="status">
          {loading ? 'Reading metrics from Redis…' : 'Metrics are not available.'}
        </div>
      )}
    </div>
  );
}
