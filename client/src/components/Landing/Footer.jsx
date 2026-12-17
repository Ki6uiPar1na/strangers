import { MessageCircle, Github } from 'lucide-react';

export function Footer() {
  return (
    <footer className="border-t border-white/5 py-8 px-4">
      <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <MessageCircle className="w-5 h-5 text-neon-blue" />
          <span className="font-semibold text-gradient">AnonChat JKKNIU</span>
        </div>
        <p className="text-dark-400 text-sm text-center">
          &copy; {new Date().getFullYear()} AnonChat JKKNIU. All rights reserved. Anonymous to other users.
        </p>
      </div>
    </footer>
  );
}
