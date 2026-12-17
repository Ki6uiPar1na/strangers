export function TypingIndicator() {
  return (
    <div className="flex items-end gap-2 px-1 animate-fade-in">
      <div className="bg-[#2c1a20] rounded-[18px] rounded-bl-md px-4 py-3 shadow-sm">
        <div className="flex items-center gap-1">
          <span className="typing-dot w-2 h-2 bg-white/60 rounded-full inline-block" />
          <span className="typing-dot w-2 h-2 bg-white/60 rounded-full inline-block" />
          <span className="typing-dot w-2 h-2 bg-white/60 rounded-full inline-block" />
        </div>
      </div>
      <span className="text-xs text-white/60 pb-1">typing...</span>
    </div>
  );
}
