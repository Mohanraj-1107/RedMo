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

function formatTimestamp(timestamp?: number | null): string {
  if (!timestamp) return 'Never';
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'medium',
  }).format(new Date(timestamp));
}

export default function StatsPage({ connection }: Props) {
  const [stats, setStats] = useState<RedisStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);

  const refreshStats = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setStats(await getRedisStats(connection.connectionId));
      setUpdatedAt(Date.now());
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
      <header className="stats-header">
        <div>
          <h1 className="stats-title">
            {connection.connectionName}
            <span className="stats-title-host mono">{connection.host}:{connection.port}</span>
          </h1>
          <p className="stats-header-meta">
            Last updated {updatedAt ? formatTimestamp(updatedAt) : 'never'}
          </p>
        </div>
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
      </header>

      {error && <p className="redis-stats-error" role="alert">{error}</p>}

      {stats ? (
        <>
          <div className="stats-summary">
            <div className="stats-summary-cell">
              <span className="stats-label">Keys</span>
              <span className="stats-value">{stats.totalKeys.toLocaleString()}</span>
              <span className="stats-note">in selected database</span>
            </div>

            <div className="stats-summary-cell">
              <span className="stats-label">Memory used</span>
              <span className="stats-value">{formatBytes(stats.usedMemoryBytes)}</span>
              {memoryPercent !== null ? (
                <div
                  className="stats-bar"
                  role="progressbar"
                  aria-label="Redis memory limit used"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={memoryPercent}
                >
                  <span style={{ width: `${memoryPercent}%` }} />
                </div>
              ) : (
                <span className="stats-note">no maxmemory set</span>
              )}
            </div>

            <div className="stats-summary-cell">
              <span className="stats-label">Memory limit</span>
              {stats.maxMemoryBytes === null ? (
                <span className="stats-value is-muted">Limit not configured</span>
              ) : (
                <span className="stats-value">{formatBytes(stats.maxMemoryBytes)}</span>
              )}
              <span className="stats-note">
                {memoryPercent === null ? 'maxmemory is 0' : `${memoryPercent}% in use`}
              </span>
            </div>

            <div className="stats-summary-cell">
              <span className="stats-label">Largest key</span>
              <span className="stats-value">{topKey ? formatBytes(topKey.memoryBytes) : '—'}</span>
              <span className="stats-note mono" title={topKey?.name}>
                {topKey ? topKey.name : 'MEMORY USAGE unavailable'}
              </span>
            </div>
          </div>

          <section className="stats-section" aria-label="Connection">
            <div className="stats-section-head">
              <h2 className="stats-section-title">Connection</h2>
            </div>
            <dl className="stats-facts">
              <div className="stats-fact">
                <dt>Host</dt>
                <dd className="mono">{connection.host}</dd>
              </div>
              <div className="stats-fact">
                <dt>Port</dt>
                <dd className="mono">{connection.port}</dd>
              </div>
              <div className="stats-fact">
                <dt>User</dt>
                <dd>{connection.redisUserName || 'default'}</dd>
              </div>
              <div className="stats-fact">
                <dt>Last connected</dt>
                <dd>{formatTimestamp(connection.lastConnectedOn)}</dd>
              </div>
            </dl>
          </section>

          <section className="stats-section" aria-label="Top keys by memory">
            <div className="stats-section-head">
              <h2 className="stats-section-title">Top keys by memory</h2>
              {stats.memoryUsageAvailable && (
                <span className="stats-section-note">
                  {stats.scanComplete
                    ? `All ${stats.sampledKeys.toLocaleString()} keys scanned`
                    : `Sampled ${stats.sampledKeys.toLocaleString()} of ${stats.sampleLimit.toLocaleString()} keys`}
                </span>
              )}
            </div>

            {stats.memoryUsageAvailable && stats.largestKeys.length > 0 ? (
              <div className="stats-table-wrap">
                <table className="stats-table">
                  <thead>
                    <tr>
                      <th scope="col" className="col-rank">#</th>
                      <th scope="col">Key</th>
                      <th scope="col" className="col-type">Type</th>
                      <th scope="col" className="col-size">Memory</th>
                      <th scope="col" className="col-share">Relative</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.largestKeys.map((key, index) => {
                      const relativeSize = largestKeyBytes > 0 ? Math.max(4, (key.memoryBytes / largestKeyBytes) * 100) : 0;
                      return (
                        <tr key={key.name}>
                          <td className="col-rank">{index + 1}</td>
                          <td className="stats-key-name mono" title={key.name}>{key.name}</td>
                          <td className="col-type">
                            <span className="stats-type">{key.type}</span>
                          </td>
                          <td className="col-size">{formatBytes(key.memoryBytes)}</td>
                          <td className="col-share">
                            <div className="stats-bar" aria-hidden="true">
                              <span style={{ width: `${relativeSize}%` }} />
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="stats-empty">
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
