import { MessageCircle, Shield, Zap, Sparkles } from 'lucide-react';
import { Button } from '../common/Button';

export function Hero({ onStartChat, activeUsers }) {
  return (
    <section className="relative min-h-[100dvh] flex items-center justify-center px-4 pt-16 overflow-hidden">
      <div className="absolute inset-0 bg-gradient-radial from-neon-purple/5 via-transparent to-transparent opacity-60" />
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-neon-blue/5 rounded-full blur-3xl" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-neon-purple/5 rounded-full blur-3xl" />
      <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9InJnYmEoMTY4LCA4NSwgMjQ3LCAwLjAzKSIgZmlsbC1ydWxlPSJldmVub2RkIj48Y2lyY2xlIGN4PSIzMCIgY3k9IjMwIiByPSIxIi8+PC9nPjwvZz48L3N2Zz4=')] opacity-40" />

      <div className="relative max-w-4xl mx-auto text-center space-y-8">
        <div className="inline-flex items-center gap-2 px-4 py-2 glass rounded-full text-sm text-neon-blue">
          <Sparkles size={16} />
          <span>Anonymous to Others &bull; JKKNIU Only &bull; Free</span>
        </div>

        <h1 className="text-4xl min-[400px]:text-5xl sm:text-6xl md:text-7xl font-bold leading-tight">
          <span className="text-white">Connect with</span>
          <br />
          <span className="text-gradient">Fellow Students Anonymously</span>
        </h1>

        <p className="text-lg sm:text-xl text-dark-200 max-w-2xl mx-auto leading-relaxed">
          Other students never see who you are. Just real conversations with fellow JKKNIU students. 
          Start a text chat instantly and meet someone new.
        </p>
        <p className="text-base sm:text-lg text-dark-300 max-w-2xl mx-auto" lang="bn">
          একজন অচেনা মানুষের সাথে কথা বলুন। বাংলা বা ইংরেজি, যেকোনো ভাষায় লিখুন।
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <Button size="lg" onClick={onStartChat} className="text-base animate-pulse-neon">
            <MessageCircle size={20} />
            Start Chatting Now
          </Button>
        </div>

        <div className="grid grid-cols-3 gap-6 max-w-lg mx-auto pt-8">
          {[
            { icon: Zap, label: 'Instant Match' },
            { icon: Shield, label: 'Anonymous to Others' },
            { icon: MessageCircle, label: 'Text Only' },
          ].map(({ icon: Icon, label }) => (
            <div key={label} className="flex flex-col items-center gap-2">
              <div className="w-12 h-12 glass rounded-xl flex items-center justify-center">
                <Icon className="w-5 h-5 text-neon-blue" />
              </div>
              <span className="text-xs text-dark-300">{label}</span>
            </div>
          ))}
        </div>

        {activeUsers !== undefined && (
          <p className="text-sm text-dark-400 mt-6 flex items-center justify-center gap-2">
            <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse" />
            <span className="font-semibold text-white">{activeUsers}</span>&nbsp;student{activeUsers !== 1 ? 's' : ''} online now · এখন অনলাইনে
          </p>
        )}
      </div>
    </section>
  );
}
