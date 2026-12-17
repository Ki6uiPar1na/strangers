import { Users, MessageCircle, MessageSquare, Flag, Ban, Activity, Laptop } from 'lucide-react';

const statCards = [
  { key: 'totalSessions', icon: Users, label: 'Total Users', color: 'text-neon-blue', bg: 'bg-neon-blue/10' },
  { key: 'activeChats', icon: MessageCircle, label: 'Active Chats', color: 'text-green-400', bg: 'bg-green-500/10' },
  { key: 'totalMessages', icon: MessageSquare, label: 'Total Messages', color: 'text-neon-purple', bg: 'bg-neon-purple/10' },
  { key: 'pendingReports', icon: Flag, label: 'Pending Reports', color: 'text-yellow-400', bg: 'bg-yellow-500/10' },
  { key: 'totalBans', icon: Ban, label: 'Total Bans', color: 'text-red-400', bg: 'bg-red-500/10' },
  { key: 'activeToday', icon: Activity, label: 'Active Today', color: 'text-cyan-400', bg: 'bg-cyan-500/10' },
  { key: 'uniqueDevices', icon: Laptop, label: 'Unique Devices', color: 'text-orange-400', bg: 'bg-orange-500/10' },
  { key: 'activeDevices', icon: Laptop, label: 'Devices Today', color: 'text-teal-400', bg: 'bg-teal-500/10' },
];

export function AdminStats({ stats, loading }) {
  if (loading) {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-4">
        {[...Array(8)].map((_, i) => (
          <div key={i} className="glass rounded-xl p-4 animate-pulse">
            <div className="h-8 bg-dark-700 rounded mb-2" />
            <div className="h-4 bg-dark-700 rounded w-2/3" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-4">
      {statCards.map(({ key, icon: Icon, label, color, bg }) => (
        <div key={key} className="glass rounded-xl p-4 hover:border-neon-blue/20 transition-all">
          <div className="flex items-center gap-3 mb-3">
            <div className={`w-9 h-9 rounded-lg ${bg} flex items-center justify-center`}>
              <Icon size={18} className={color} />
            </div>
          </div>
          <p className="text-2xl font-bold">{stats?.[key] ?? 0}</p>
          <p className="text-xs text-dark-400 mt-1">{label}</p>
        </div>
      ))}
    </div>
  );
}
