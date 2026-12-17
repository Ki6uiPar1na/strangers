import { AlertTriangle, Ban, Flag, ShieldHalf } from 'lucide-react';

const tips = [
  {
    icon: ShieldHalf,
    title: 'Stay Anonymous',
    description: 'Never share personal information like your name, address, or contact details.',
  },
  {
    icon: Flag,
    title: 'Report Abuse',
    description: 'Use the report feature if someone makes you uncomfortable. We review all reports.',
  },
  {
    icon: Ban,
    title: 'Block & Skip',
    description: 'Skip to a new chat anytime. You control who you talk to.',
  },
  {
    icon: AlertTriangle,
    title: 'Trust Your Instincts',
    description: 'If a conversation feels wrong, skip to the next chat immediately.',
  },
];

export function SafetySection() {
  return (
    <section className="relative py-24 px-4">
      <div className="max-w-5xl mx-auto">
        <h2 className="text-3xl sm:text-4xl font-bold text-center mb-4">
          Stay <span className="text-gradient">Safe</span>
        </h2>
        <p className="text-dark-300 text-center mb-16 max-w-xl mx-auto">
          Follow these guidelines for a safe and positive experience
        </p>
        <div className="grid sm:grid-cols-2 gap-6">
          {tips.map(({ icon: Icon, title, description }) => (
            <div key={title} className="glass rounded-xl p-6 flex gap-4 items-start hover:border-neon-blue/30 transition-all">
              <div className="w-10 h-10 glass rounded-lg flex items-center justify-center flex-shrink-0">
                <Icon className="w-5 h-5 text-neon-blue" />
              </div>
              <div>
                <h3 className="font-semibold mb-1">{title}</h3>
                <p className="text-sm text-dark-300 leading-relaxed">{description}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
