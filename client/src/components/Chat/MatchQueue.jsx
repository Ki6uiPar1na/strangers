import { Spinner } from '../common/Spinner';
import { Search } from 'lucide-react';

export function MatchQueue() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60dvh] px-4 animate-fade-in">
      <div className="glass rounded-2xl p-6 sm:p-12 text-center max-w-md w-full space-y-6">
        <div className="relative inline-flex">
          <div className="w-20 h-20 glass rounded-2xl flex items-center justify-center">
            <Search className="w-8 h-8 text-neon-blue" />
          </div>
          <div className="absolute -top-1 -right-1">
            <span className="relative flex h-4 w-4">
              <span className="animate-ping absolute inset-0 rounded-full bg-neon-blue opacity-75" />
              <span className="relative rounded-full h-4 w-4 bg-neon-blue" />
            </span>
          </div>
        </div>

        <div>
          <h3 className="text-xl font-semibold mb-2">Finding your match</h3>
          <p className="text-dark-300 text-sm">
            Looking for someone to chat with...
          </p>
        </div>

        <Spinner size="lg" className="mx-auto" />

        <p className="text-xs text-dark-400">
          You will be matched with a random student automatically
        </p>
      </div>
    </div>
  );
}
