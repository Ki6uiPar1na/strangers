import { useState } from 'react';
import { ChevronLeft, ChevronRight, MessageCircle, X } from 'lucide-react';
import { Badge } from '../common/Badge';
import { Button } from '../common/Button';
import { Spinner } from '../common/Spinner';

export function AdminMessages({ conversations, total, page, totalPages, onPageChange, loading }) {
  const [viewing, setViewing] = useState(null);

  return (
    <div className="space-y-4">
      <span className="text-xs text-dark-400">{total} conversations</span>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {loading ? (
          <Spinner className="py-8 col-span-full" />
        ) : conversations.length === 0 ? (
          <div className="text-center py-8 text-dark-400 text-sm col-span-full">No conversations yet</div>
        ) : (
          conversations.map((c) => (
            <div key={c.id} className="glass rounded-xl p-4 hover:bg-white/[0.03] cursor-pointer transition-all" onClick={() => setViewing(c)}>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2 text-sm min-w-0">
                  <span className="text-neon-blue font-medium truncate">{c.user1?.nickname || '?'}</span>
                  <span className="text-dark-500 text-xs">vs</span>
                  <span className="text-red-400 font-medium truncate">{c.user2?.nickname || '?'}</span>
                </div>
                <Badge variant={c.status === 'active' ? 'success' : 'default'}>{c.status}</Badge>
              </div>
              <div className="text-[10px] text-dark-500 space-y-0.5">
                <div className="flex gap-2">
                  <span className="text-neon-blue font-mono">Roll {c.user1?.roll || '?'} / Reg {c.user1?.reg || '?'} · {c.user1?.deviceInfo || 'Unknown device'}</span>
                </div>
                <div className="flex gap-2">
                  <span>U1: {c.user1?.deviceId?.slice(0,12) || '?'} ({c.user1?.ipAddress || '?'})</span>
                </div>
                <div className="flex gap-2">
                  <span className="text-red-400 font-mono">Roll {c.user2?.roll || '?'} / Reg {c.user2?.reg || '?'} · {c.user2?.deviceInfo || 'Unknown device'}</span>
                </div>
                <div className="flex gap-2">
                  <span>U2: {c.user2?.deviceId?.slice(0,12) || '?'} ({c.user2?.ipAddress || '?'})</span>
                </div>
                <span>{c.messages.length} msgs | {new Date(c.createdAt).toLocaleDateString()}</span>
              </div>
              {c.messages.length > 0 && (
                <p className="text-xs text-dark-400 mt-2 truncate">
                  &ldquo;{c.messages[c.messages.length - 1].content}&rdquo;
                </p>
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

      {viewing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4" onClick={() => setViewing(null)}>
          <div className="glass rounded-xl w-full max-w-2xl max-h-[85vh] flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 py-4 border-b border-white/5">
              <div className="flex items-center gap-2 text-sm">
                <MessageCircle size={16} className="text-neon-blue" />
                <span className="text-neon-blue font-medium">{viewing.user1?.nickname || '?'}</span>
                <span className="text-dark-500">vs</span>
                <span className="text-red-400 font-medium">{viewing.user2?.nickname || '?'}</span>
                <Badge variant={viewing.status === 'active' ? 'success' : 'default'} className="ml-2">{viewing.status}</Badge>
              </div>
              <button onClick={() => setViewing(null)} className="text-dark-400 hover:text-white">
                <X size={18} />
              </button>
            </div>
            <div className="px-3 py-2 border-b border-white/5 text-[10px] text-dark-500 flex gap-4">
              <span className="font-mono text-neon-blue">Roll {viewing.user1?.roll || '?'} / Reg {viewing.user1?.reg || '?'} · {viewing.user1?.deviceInfo || 'Unknown device'}</span>
              <span>Victim device: {viewing.user1?.deviceId || '?'} ({viewing.user1?.ipAddress || '?'})</span>
              <span className="font-mono text-red-400">Roll {viewing.user2?.roll || '?'} / Reg {viewing.user2?.reg || '?'} · {viewing.user2?.deviceInfo || 'Unknown device'}</span>
              <span>Harasser device: {viewing.user2?.deviceId || '?'} ({viewing.user2?.ipAddress || '?'})</span>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {viewing.icebreaker && (
                <div className="text-center text-xs text-dark-400 italic mb-4">
                  &ldquo;{viewing.icebreaker}&rdquo;
                </div>
              )}
              {viewing.messages.map((m) => {
                const isUser1 = m.senderId === viewing.user1?.id;
                return (
                  <div key={m.id} className={`flex flex-col ${isUser1 ? 'items-start' : 'items-end'}`}>
                    <span className={`text-[10px] px-1 ${isUser1 ? 'text-neon-blue' : 'text-red-400'}`}>
                      {m.senderNickname}
                    </span>
                    <span className={`text-sm px-3 py-2 rounded-xl max-w-[80%] break-words ${
                      isUser1
                        ? 'bg-neon-blue/20 text-neon-blue rounded-tl-none'
                        : 'bg-red-500/20 text-red-300 rounded-tr-none'
                    }`}>
                      {m.content}
                    </span>
                    <span className="text-[9px] text-dark-500 px-1 mt-0.5">{new Date(m.sentAt).toLocaleTimeString()}</span>
                  </div>
                );
              })}
              {viewing.messages.length === 0 && (
                <p className="text-center text-dark-400 text-sm py-8">No messages in this conversation</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}