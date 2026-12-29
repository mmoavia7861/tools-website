import React, { useEffect, useState } from 'react';
import { Check, RefreshCw, Star, Trash2, X } from 'lucide-react';
import { auth } from '../services/firebase';
import { INSTALLED_TOOLS } from '../data/toolCatalog';

interface AdminReview {
  id: string;
  toolId: string;
  name: string;
  rating: number;
  text: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

/**
 * Review moderation. A review is public only after Approve here; the
 * Worker verifies the OTP-verified owner session on every request.
 */
export const AdminReviewsManager: React.FC = () => {
  const [reviews, setReviews] = useState<AdminReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [filter, setFilter] = useState<'pending' | 'approved' | 'rejected' | 'all'>('pending');

  const token = async () => {
    const user = auth.currentUser;
    if (!user) throw new Error('Sign in again to moderate reviews.');
    return user.getIdToken();
  };

  const reload = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/admin/reviews', {
        headers: { Authorization: `Bearer ${await token()}` },
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok || !payload?.success) throw new Error(payload?.error || 'Reviews could not be loaded.');
      setReviews(Array.isArray(payload.reviews) ? payload.reviews : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Reviews could not be loaded.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void reload(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const moderate = async (id: string, action: 'approve' | 'reject' | 'delete') => {
    setBusyId(id);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/admin/reviews/moderate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${await token()}`,
        },
        body: JSON.stringify({ id, action }),
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok || !payload?.success) throw new Error(payload?.error || 'That review could not be updated.');
      setNotice(action === 'approve'
        ? 'Review approved — it is now public on the tool page.'
        : action === 'reject'
          ? 'Review rejected — it stays hidden.'
          : 'Review deleted.');
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'That review could not be updated.');
    } finally {
      setBusyId('');
    }
  };

  const toolTitle = (toolId: string) =>
    INSTALLED_TOOLS.find(tool => tool.id === toolId)?.title || toolId;
  const visible = reviews.filter(review => filter === 'all' || review.status === filter);
  const pendingCount = reviews.filter(review => review.status === 'pending').length;

  return (
    <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-5">
      <div className="flex flex-wrap gap-3 items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-slate-900">Review Moderation</h2>
          <p className="mt-1 text-xs text-slate-500">
            Reviews stay hidden until you approve them. {pendingCount} waiting for a decision.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void reload()}
          disabled={loading}
          className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 disabled:opacity-50"
        >
          <RefreshCw className="inline h-4 w-4 mr-1" /> {loading ? 'Loading…' : 'Refresh'}
        </button>
      </div>

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Review status filter">
        {(['pending', 'approved', 'rejected', 'all'] as const).map(value => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={filter === value}
            onClick={() => setFilter(value)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize ${filter === value ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
          >
            {value} ({value === 'all' ? reviews.length : reviews.filter(r => r.status === value).length})
          </button>
        ))}
      </div>

      {notice && <p className="text-sm font-semibold text-emerald-700" role="status">{notice}</p>}
      {error && <p className="text-sm font-semibold text-red-700" role="alert">{error}</p>}

      {!loading && visible.length === 0 ? (
        <p className="text-sm text-slate-500">
          {filter === 'pending'
            ? 'No reviews are waiting. New reviews from tool pages will appear here for approval.'
            : `No ${filter} reviews.`}
        </p>
      ) : (
        <ul className="space-y-3">
          {visible.map(review => (
            <li key={review.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="flex" aria-label={`${review.rating} out of 5 stars`}>
                  {[1, 2, 3, 4, 5].map(star => (
                    <Star key={star} className={`h-4 w-4 ${star <= review.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />
                  ))}
                </span>
                <span className="text-sm font-bold text-slate-900">{review.name}</span>
                <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">{toolTitle(review.toolId)}</span>
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${
                  review.status === 'approved' ? 'bg-emerald-50 text-emerald-700'
                    : review.status === 'rejected' ? 'bg-red-50 text-red-700'
                      : 'bg-amber-50 text-amber-700'}`}
                >
                  {review.status}
                </span>
                <span className="text-xs text-slate-400">
                  {new Date(review.createdAt).toLocaleString()}
                </span>
              </div>
              <p className="text-sm text-slate-700">{review.text}</p>
              <div className="flex flex-wrap gap-2 pt-1">
                {review.status !== 'approved' && (
                  <button
                    type="button"
                    disabled={busyId === review.id}
                    onClick={() => void moderate(review.id, 'approve')}
                    className="flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <Check className="h-3.5 w-3.5" /> Approve
                  </button>
                )}
                {review.status !== 'rejected' && (
                  <button
                    type="button"
                    disabled={busyId === review.id}
                    onClick={() => void moderate(review.id, 'reject')}
                    className="flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-red-400 disabled:opacity-50"
                  >
                    <X className="h-3.5 w-3.5" /> Reject
                  </button>
                )}
                <button
                  type="button"
                  disabled={busyId === review.id}
                  onClick={() => void moderate(review.id, 'delete')}
                  className="flex items-center gap-1 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
