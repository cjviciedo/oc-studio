import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { useUserId } from '../lib/auth';

/** Lets signed-in users flag a character, board, pin or image for review. */
export default function ReportButton({ targetType, targetId }: { targetType: 'character' | 'board' | 'pin' | 'image'; targetId: string }) {
  const userId = useUserId();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');

  if (!userId) return null;
  if (status === 'sent') return <span className="muted small">Thanks, we’ll take a look.</span>;
  if (!open) return <button className="link small" onClick={() => setOpen(true)}>Report</button>;

  async function send() {
    if (!reason.trim()) return;
    setStatus('sending');
    const { error } = await supabase.from('reports').insert({ target_type: targetType, target_id: targetId, reason: reason.trim() });
    setStatus(error ? 'error' : 'sent');
  }

  return (
    <div className="report">
      <label className="field">What’s wrong?
        <textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={1000} />
      </label>
      <div className="row">
        <button className="btn small" onClick={send} disabled={status === 'sending'}>Send report</button>
        <button className="btn ghost small" onClick={() => setOpen(false)}>Cancel</button>
        {status === 'error' && <span className="error small">Couldn’t send. Try again.</span>}
      </div>
    </div>
  );
}
