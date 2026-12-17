import { useState } from 'react';
import { Ban, CheckCircle, ChevronLeft, ChevronRight, MessageSquare, ShieldOff } from 'lucide-react';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { Spinner } from '../common/Spinner';

export function AdminReports({ reports, total, page, totalPages, onPageChange, onResolve, onBanDevice, onBanIp, onBanStudent, loading }) {
  const [filter, setFilter] = useState('');
  const [expanded, setExpanded] = useState({});

  const toggleMessages = (id) => {
    setExpanded(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const filtered = filter
    ? reports.filter((r) => r.status === filter)
    : reports;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <div className="flex gap-2">
          {['', 'pending', 'resolved'].map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                filter === f
                  ? 'bg-neon-blue/20 text-neon-blue border border-neon-blue/30'
                  : 'glass text-dark-300 hover:text-white border border-transparent'
              }`}
            >
              {f || 'All'}
            </button>
          ))}
        </div>
        <span className="text-xs text-dark-400">{total} total</span>
      </div>

      <div className="space-y-3">
        {loading ? (
          <Spinner className="py-8" />
        ) : filtered.length === 0 ? (
          <div className="text-center py-8 text-dark-400 text-sm">No reports found</div>
        ) : (
          filtered.map((r) => (
            <div key={r.id} className="glass rounded-xl p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1 flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium">{r.reporter?.nickname || 'Unknown'}</span>
                    <span className="text-dark-500 text-xs">reported</span>
                    <span className="text-sm font-medium text-red-400">{r.reported?.nickname || 'Unknown'}</span>
                    <Badge variant={r.status === 'pending' ? 'warning' : 'success'}>{r.status}</Badge>
                  </div>
                  <div className="flex flex-col gap-0.5 text-xs font-mono">
                    <span className="text-neon-blue">Victim: roll {r.reporter?.roll || 'N/A'} · reg {r.reporter?.reg || 'N/A'}</span>
                    <span className="text-neon-blue/80 font-sans">📱 {r.reporter?.deviceInfo || 'Unknown device'}</span>
                    <span className="text-red-400">Harasser: roll {r.reported?.roll || 'N/A'} · reg {r.reported?.reg || 'N/A'}</span>
                    <span className="text-red-400/80 font-sans">📱 {r.reported?.deviceInfo || 'Unknown device'}</span>
                  </div>
                  <div className="flex flex-col gap-0.5 text-[10px] text-dark-500">
                    <span className="text-neon-blue">Victim → device: {r.reporterDeviceId || r.reporter?.deviceId || 'N/A'} | IP: {r.reporterIp || 'N/A'}</span>
                    <span className="text-red-400">Harasser → device: {r.reportedDeviceId || r.reported?.deviceId || 'N/A'} | IP: {r.reportedIp || 'N/A'}</span>
                  </div>
                  <p className="text-xs text-dark-400">
                    Reason: <span className="text-dark-200">{r.reason}</span>
                  </p>
                  {r.details && (
                    <p className="text-xs text-dark-400 mt-1 italic">&ldquo;{r.details}&rdquo;</p>
                  )}
                  <p className="text-[10px] text-dark-500">
                    {new Date(r.createdAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-start gap-2 flex-shrink-0">
                  {r.messages?.length > 0 && (
                    <button
                      onClick={() => toggleMessages(r.id)}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-neon-blue/10 text-neon-blue hover:bg-neon-blue/20 text-xs transition-all"
                    >
                      <MessageSquare size={14} />
                      {expanded[r.id] ? 'Hide' : `${r.messages.length} msgs`}
                    </button>
                  )}
                  {r.status === 'pending' && (
                    <>
                      <button
                        onClick={() => onResolve(r.id)}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-green-500/10 text-green-400 hover:bg-green-500/20 text-xs transition-all"
                      >
                        <CheckCircle size={14} />
                        Resolve
                      </button>
                      {r.reported?._id && (
                        <button
                          onClick={() => onBanStudent(r.reported._id, r.reported.roll, r.reason)}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-500/20 text-red-300 hover:bg-red-500/30 text-xs transition-all"
                        >
                          <Ban size={14} />
                          Ban Student
                        </button>
                      )}
                      {(r.reportedDeviceId || r.reported?.deviceId) && (
                        <button
                          onClick={() => onBanDevice(r.reportedDeviceId || r.reported?.deviceId, r.reason)}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 text-xs transition-all"
                        >
                          <Ban size={14} />
                          Ban Device
                        </button>
                      )}
                      {(r.reportedIp) && (
                        <button
                          onClick={() => onBanIp(r.reportedIp, r.reason)}
                          className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-orange-500/10 text-orange-400 hover:bg-orange-500/20 text-xs transition-all"
                        >
                          <ShieldOff size={14} />
                          Ban IP
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
              {expanded[r.id] && r.messages?.length > 0 && (
                <div className="border border-dark-600/50 rounded-lg max-h-60 overflow-y-auto space-y-1 p-2 bg-black/20">
                  <div className="text-[10px] text-dark-500 px-1 pb-1 border-b border-dark-600/50 mb-2 flex gap-4">
                    <span className="text-neon-blue">Victim: roll {r.reporter?.roll || '?'} · {r.reporterDeviceId || r.reporter?.deviceId || '?'} ({r.reporterIp || r.reporter?.ipAddress || '?'})</span>
                    <span className="text-red-400">Harasser: roll {r.reported?.roll || '?'} · {r.reportedDeviceId || r.reported?.deviceId || '?'} ({r.reportedIp || '?'})</span>
                  </div>
                  {r.messages.map((m, i) => (
                    <div key={i} className={`flex flex-col ${m.sender === 'reporter' ? 'items-end' : 'items-start'}`}>
                      <span className={`text-[10px] px-1 ${
                        m.sender === 'reporter' ? 'text-neon-blue' : 'text-red-400'
                      }`}>
                        {m.sender === 'reporter'
                          ? (r.reporterDeviceId || r.reporter?.deviceId || '?') + ' (' + (r.reporterIp || r.reporter?.ipAddress || '?') + ')'
                          : (r.reportedDeviceId || r.reported?.deviceId || '?') + ' (' + (r.reportedIp || '?') + ')'
                        }
                      </span>
                      <span className={`text-xs px-2.5 py-1.5 rounded-lg max-w-[80%] break-words ${
                        m.sender === 'reporter'
                          ? 'bg-neon-blue/20 text-neon-blue'
                          : 'bg-red-500/20 text-red-300'
                      }`}>
                        {m.content}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <span className="text-xs text-dark-400">Page {page} of {totalPages}</span>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
              <ChevronLeft size={16} />
            </Button>
            <Button variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>
              <ChevronRight size={16} />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
