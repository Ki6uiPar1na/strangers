import { Shield, Eye, Lock, Fingerprint } from 'lucide-react';

const features = [
  {
    icon: Eye,
    title: 'Anonymous to Other Users',
    description: 'Other students never see your name, roll or any detail about you. You chat under a Nazrul-inspired nickname.',
  },
  {
    icon: Lock,
    title: 'Encrypted Chats',
    description: 'All messages are transmitted securely. Your conversations remain private.',
  },
  {
    icon: Fingerprint,
    title: 'Temporary Identity',
    description: 'Your anonymous nickname changes if you clear your session. Nothing is permanent.',
  },
  {
    icon: Shield,
    title: 'Safety Records',
    description: 'To keep everyone safe, admins can link a chat to a verified student if it is reported. This information is never shown to other users.',
  },
];

export function PrivacySection() {
  return (
    <section className="relative py-24 px-4">
      <div className="absolute inset-0 bg-gradient-radial from-neon-blue/5 via-transparent to-transparent opacity-40" />
      <div className="max-w-5xl mx-auto relative">
        <h2 className="text-3xl sm:text-4xl font-bold text-center mb-4">
          Privacy <span className="text-gradient">First</span>
        </h2>
        <p className="text-dark-300 text-center mb-16 max-w-xl mx-auto">
          Other students can never identify you. For safety, admins can identify a student when a chat is reported.
        </p>
        <div className="grid sm:grid-cols-2 gap-6">
          {features.map(({ icon: Icon, title, description }) => (
            <div key={title} className="glass rounded-xl p-6 flex gap-4 items-start hover:border-neon-purple/30 transition-all">
              <div className="w-10 h-10 glass rounded-lg flex items-center justify-center flex-shrink-0">
                <Icon className="w-5 h-5 text-neon-purple" />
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
