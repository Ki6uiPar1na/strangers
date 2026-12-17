import { MessageCircle, UserX, Trash2 } from 'lucide-react';
import { Button } from '../common/Button';

// Minimal one-screen landing: brand, one line, online count, Start button, two trust points.
export function Landing({ onStartChat, activeUsers }) {
  return (
    <div className="min-h-[100dvh] flex flex-col safe-top safe-bottom">
      <header className="pt-5 pb-2 text-center">
        <span className="inline-flex items-center gap-2 text-lg font-bold text-white">
          <MessageCircle className="w-5 h-5 text-amber-400" />
          AnonChat <span className="text-gradient">JKKNIU</span>
        </span>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-6">
        <div className="w-full max-w-md text-center space-y-8 animate-fade-in">
          <div className="space-y-3">
            <h1 className="text-4xl sm:text-5xl font-bold text-white leading-tight">
              Talk to one random <span className="text-gradient">Nazrulian</span>
            </h1>
            <p className="text-dark-100 text-base sm:text-lg">
              Text only. Anonymous. Bangla or English.
            </p>
            <p className="text-dark-200 text-sm" lang="bn">একজন অচেনা নজরুলিয়ানের সাথে কথা বলুন</p>
          </div>

          <div className="space-y-3">
            <p className="text-sm text-dark-100 flex items-center justify-center gap-2">
              <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
              <span className="font-semibold text-white">{activeUsers ?? 0}</span>
              &nbsp;Nazrulian{activeUsers === 1 ? '' : 's'} online now
            </p>
            <Button size="lg" onClick={onStartChat} className="w-full text-lg">
              Start chatting
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-3 text-left">
            <div className="glass rounded-2xl p-4">
              <UserX className="w-5 h-5 text-amber-400 mb-2" />
              <p className="text-sm font-semibold text-white">Stay anonymous</p>
              <p className="text-xs text-dark-200 mt-1">No profile. Your name and photo are never shown.</p>
            </div>
            <div className="glass rounded-2xl p-4">
              <Trash2 className="w-5 h-5 text-amber-400 mb-2" />
              <p className="text-sm font-semibold text-white">Chats are temporary</p>
              <p className="text-xs text-dark-200 mt-1">Be kind. Rule breakers get reported and banned.</p>
            </div>
          </div>
        </div>
      </main>

      <footer className="text-center text-xs text-dark-300 pb-4 px-4">
        &copy; {new Date().getFullYear()} AnonChat JKKNIU · For JKKNIU students
      </footer>
    </div>
  );
}
