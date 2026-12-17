import { useState } from 'react';
import { Button } from '../common/Button';
import { GraduationCap, Phone, ArrowLeft } from 'lucide-react';

const inputCls = 'w-full px-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white placeholder-dark-300 focus:outline-none focus:border-neon-blue/60';

export function VerifyStudent({ onVerifyStudent, onVerifyPhone, onBack }) {
  const [step, setStep] = useState('student');
  const [roll, setRoll] = useState('');
  const [reg, setReg] = useState('');
  const [phone, setPhone] = useState('');
  const [masked, setMasked] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const submitStudent = async (e) => {
    e.preventDefault();
    if (!roll.trim() || !reg.trim()) {
      setError('Enter both roll and registration number');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await onVerifyStudent(roll.trim(), reg.trim());
      setMasked(res.maskedPhone);
      setStep('phone');
    } catch (err) {
      setError(err.message || 'Verification failed');
    } finally {
      setLoading(false);
    }
  };

  const submitPhone = async (e) => {
    e.preventDefault();
    if (!phone.trim()) {
      setError('Enter your phone number');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await onVerifyPhone(phone.trim());
    } catch (err) {
      const msg = err.message || 'Verification failed';
      setError(msg);
      if (/start again/i.test(msg)) {
        setStep('student');
        setPhone('');
      }
      setLoading(false);
    }
  };

  const back = () => {
    if (step === 'phone') {
      setStep('student');
      setPhone('');
      setError(null);
    } else {
      onBack();
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[80dvh] px-4 animate-fade-in">
      <form onSubmit={step === 'student' ? submitStudent : submitPhone}
        className="glass rounded-2xl p-6 sm:p-10 text-center max-w-md w-full space-y-6">
        <div className="w-20 h-20 glass rounded-2xl flex items-center justify-center mx-auto">
          {step === 'student'
            ? <GraduationCap className="w-8 h-8 text-neon-blue" />
            : <Phone className="w-8 h-8 text-neon-blue" />}
        </div>

        {step === 'student' ? (
          <>
            <div>
              <h2 className="text-2xl font-bold text-white">JKKNIU students only</h2>
              <p className="text-dark-200 text-sm mt-2">Step 1 of 2: enter your roll and registration number.</p>
            </div>
            <input className={inputCls} inputMode="numeric" placeholder="Roll number" value={roll}
              onChange={(e) => setRoll(e.target.value)} autoComplete="off" />
            <input className={inputCls} inputMode="numeric" placeholder="Registration number" value={reg}
              onChange={(e) => setReg(e.target.value)} autoComplete="off" />
          </>
        ) : (
          <>
            <div>
              <h2 className="text-2xl font-bold text-white">Confirm your phone</h2>
              <p className="text-dark-200 text-sm mt-2">Step 2 of 2: type the full phone number that matches.</p>
              <p className="text-neon-blue text-2xl font-mono tracking-widest mt-4">{masked}</p>
            </div>
            <input className={inputCls} inputMode="tel" placeholder="Full phone number" value={phone}
              onChange={(e) => setPhone(e.target.value)} autoComplete="off" autoFocus />
          </>
        )}

        {error && <p className="text-red-400 text-sm">{error}</p>}
        <Button type="submit" size="lg" className="w-full" loading={loading} disabled={loading}>
          {step === 'student' ? 'Continue' : 'Verify & start chat'}
        </Button>
        <button type="button" onClick={back} className="text-dark-200 hover:text-white text-sm inline-flex items-center gap-1">
          <ArrowLeft className="w-4 h-4" /> Back
        </button>
      </form>
    </div>
  );
}
