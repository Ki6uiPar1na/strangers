import { UserPlus, MessageCircle, Zap } from 'lucide-react';

const steps = [
  {
    icon: UserPlus,
    title: '1. Enter Anonymously',
    description: 'No sign-up needed. You get a random nickname like "Bidrohi-5821" or "Agniveena-2047" instantly.',
    color: 'from-neon-blue to-cyan-400',
  },
  {
    icon: Zap,
    title: '2. Find a Match',
    description: 'Click "Find Match" and our system pairs you with a random student in seconds.',
    color: 'from-neon-purple to-pink-400',
  },
  {
    icon: MessageCircle,
    title: '3. Start Chatting',
    description: 'Text chat in real-time. Skip to the next person anytime with one click.',
    color: 'from-neon-blue to-neon-purple',
  },
];

export function HowItWorks() {
  return (
    <section className="relative py-24 px-4">
      <div className="max-w-5xl mx-auto">
        <h2 className="text-3xl sm:text-4xl font-bold text-center mb-4">
          How It <span className="text-gradient">Works</span>
        </h2>
        <p className="text-dark-300 text-center mb-16 max-w-xl mx-auto">
          Three simple steps to start anonymous conversations
        </p>
        <div className="grid md:grid-cols-3 gap-8">
          {steps.map(({ icon: Icon, title, description, color }) => (
            <div key={title} className="group relative">
              <div className="glass rounded-2xl p-8 h-full hover:border-neon-blue/30 transition-all duration-300 hover:shadow-neon">
                <div className={`w-14 h-14 rounded-xl bg-gradient-to-br ${color} p-3 mb-6 group-hover:scale-110 transition-transform duration-300`}>
                  <Icon className="w-full h-full text-white" />
                </div>
                <h3 className="text-xl font-semibold mb-3">{title}</h3>
                <p className="text-dark-300 leading-relaxed">{description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
