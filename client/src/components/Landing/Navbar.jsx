import { MessageCircle } from 'lucide-react';
import { Button } from '../common/Button';

export function Navbar({ onStartChat }) {
  return (
    <nav className="fixed top-0 left-0 right-0 z-40 glass border-b border-white/5">
      <div className="max-w-6xl mx-auto safe-x h-16 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <MessageCircle className="w-6 h-6 text-neon-blue" />
          <span className="text-xl font-bold text-gradient">AnonChat JKKNIU</span>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" onClick={onStartChat}>Start Chat</Button>
        </div>
      </div>
    </nav>
  );
}
