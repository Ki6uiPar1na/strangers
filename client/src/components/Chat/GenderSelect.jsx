import { useState } from 'react';
import { Button } from '../common/Button';
import { Users, User, HelpCircle, ArrowRight } from 'lucide-react';

const genders = [
  { value: 'male', label: 'Male', icon: User, color: 'text-neon-blue border-neon-blue/30 hover:border-neon-blue' },
  { value: 'female', label: 'Female', icon: Users, color: 'text-neon-pink border-neon-pink/30 hover:border-neon-pink' },
  { value: 'other', label: 'Other', icon: HelpCircle, color: 'text-neon-purple border-neon-purple/30 hover:border-neon-purple' },
];

const preferences = [
  { value: 'male', label: 'Male', icon: User, color: 'text-neon-blue border-neon-blue/30 hover:border-neon-blue' },
  { value: 'female', label: 'Female', icon: Users, color: 'text-neon-pink border-neon-pink/30 hover:border-neon-pink' },
  { value: 'other', label: 'Other', icon: HelpCircle, color: 'text-neon-purple border-neon-purple/30 hover:border-neon-purple' },
  { value: 'any', label: 'Any', icon: Users, color: 'text-green-400 border-green-400/30 hover:border-green-400' },
];

export function GenderSelect({ onSelect, onBack, initialGender }) {
  const [step, setStep] = useState(initialGender ? 'preferredGender' : 'myGender');
  const [myGender, setMyGender] = useState(initialGender || null);
  const [preferredGender, setPreferredGender] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleMyGenderConfirm = () => {
    if (!myGender) return;
    setStep('preferredGender');
  };

  const handleConfirm = async () => {
    if (!myGender || !preferredGender) return;
    setLoading(true);
    await onSelect(myGender, preferredGender);
  };

  if (step === 'myGender') {
    return (
      <div className="flex flex-col items-center justify-center min-h-[80dvh] px-4 animate-fade-in">
        <div className="glass rounded-2xl p-6 sm:p-10 text-center max-w-md w-full space-y-8">
          <div className="w-20 h-20 glass rounded-2xl flex items-center justify-center mx-auto">
            <User className="w-8 h-8 text-neon-blue" />
          </div>
          <div>
            <h3 className="text-xl font-semibold mb-2">I am</h3>
            <p className="text-dark-300 text-sm">
              Select your gender to find compatible matches.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3">
            {genders.map(({ value, label, icon: Icon, color }) => (
              <button
                key={value}
                onClick={() => setMyGender(value)}
                className={`
                  flex flex-col items-center gap-2 p-4 rounded-xl border transition-all
                  ${myGender === value
                    ? `${color} bg-white/5 scale-105`
                    : 'border-white/5 hover:border-white/20 text-dark-300 hover:text-dark-200'
                  }
                `}
              >
                <Icon size={24} className={myGender === value ? color.split(' ')[0] : ''} />
                <span className="text-xs font-medium">{label}</span>
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-3">
            <Button size="lg" onClick={handleMyGenderConfirm} disabled={!myGender} className="w-full">
              Next <ArrowRight size={16} />
            </Button>
            <Button variant="secondary" size="md" onClick={onBack} className="w-full">
              Back
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center min-h-[80dvh] px-4 animate-fade-in">
      <div className="glass rounded-2xl p-6 sm:p-10 text-center max-w-md w-full space-y-8">
        <div className="w-20 h-20 glass rounded-2xl flex items-center justify-center mx-auto">
          <Users className="w-8 h-8 text-neon-blue" />
        </div>
        <div>
          <h3 className="text-xl font-semibold mb-2">Looking for</h3>
          <p className="text-dark-300 text-sm">
            Who would you like to match with?
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {preferences.map(({ value, label, icon: Icon, color }) => (
            <button
              key={value}
              onClick={() => setPreferredGender(value)}
              className={`
                flex flex-col items-center gap-2 p-4 rounded-xl border transition-all
                ${preferredGender === value
                  ? `${color} bg-white/5 scale-105`
                  : 'border-white/5 hover:border-white/20 text-dark-300 hover:text-dark-200'
                }
              `}
            >
              <Icon size={24} className={preferredGender === value ? color.split(' ')[0] : ''} />
              <span className="text-xs font-medium">{label}</span>
            </button>
          ))}
        </div>

        <p className="text-xs text-dark-400">
          You selected: <span className="text-white font-medium">{genders.find(g => g.value === myGender)?.label}</span>
        </p>

        <div className="flex flex-col gap-3">
          <Button
            size="lg"
            onClick={handleConfirm}
            disabled={!preferredGender || loading}
            className="w-full"
          >
            {loading ? 'Finding Match...' : 'Find Match'}
          </Button>
          <Button variant="secondary" size="md" onClick={() => initialGender ? onBack?.() : setStep('myGender')} className="w-full">
            Back
          </Button>
        </div>
      </div>
    </div>
  );
}
