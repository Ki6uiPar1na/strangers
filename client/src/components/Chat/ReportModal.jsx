import { useState } from 'react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { AlertTriangle } from 'lucide-react';

const reasons = [
  { value: 'Spam or scam', label: 'Spam or scam', hint: 'Ads, selling, links, bots' },
  { value: 'Abuse or harassment', label: 'Abuse or harassment', hint: 'Threats, insults, sexual or hateful messages' },
  { value: 'Underage or unsafe', label: 'Underage or unsafe', hint: 'Seems under 18, or someone may be in danger' },
  { value: 'Other', label: 'Other', hint: 'Something else' },
];

export function ReportModal({ open, onClose, onSubmit }) {
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!reason) return;
    setSubmitting(true);
    try {
      await onSubmit(reason, details);
      onClose();
    } catch {
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Report and next">
      <div className="space-y-4">
        <div className="flex items-start gap-3 p-3 bg-red-500/10 rounded-xl border border-red-500/20">
          <AlertTriangle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-red-300">
            Pick a reason. The chat ends, the recent messages are sent to the admins for review, and you get a new match.
          </p>
        </div>

        <div className="space-y-2">
          <label className="text-sm text-dark-300">Reason</label>
          <div className="grid grid-cols-1 gap-2">
            {reasons.map((r) => (
              <button
                key={r.value}
                type="button"
                onClick={() => setReason(r.value)}
                className={`px-3 py-3 rounded-lg text-left border transition-all ${
                  reason === r.value
                    ? 'border-red-500 bg-red-500/10 text-red-300'
                    : 'border-white/5 glass text-dark-200 hover:border-white/10'
                }`}
              >
                <span className="block text-sm font-medium">{r.label}</span>
                <span className="block text-xs text-dark-400 mt-0.5">{r.hint}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-sm text-dark-300">Details (optional)</label>
          <textarea
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            placeholder="Provide more context..."
            rows={3}
            maxLength={500}
            className="w-full bg-dark-800 border border-white/5 rounded-lg px-3 py-2 text-sm text-white placeholder-dark-400 focus:outline-none focus:border-neon-blue/50 resize-none"
          />
        </div>

        <div className="flex gap-3 pt-2">
          <Button variant="secondary" onClick={onClose} className="flex-1">
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={handleSubmit}
            disabled={!reason}
            loading={submitting}
            className="flex-1"
          >
            Report and next
          </Button>
        </div>
      </div>
    </Modal>
  );
}
