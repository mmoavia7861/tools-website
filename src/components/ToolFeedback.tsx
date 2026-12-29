import React, { useCallback, useEffect, useState } from 'react';
import { MessageSquareHeart, Star, ThumbsDown, ThumbsUp } from 'lucide-react';
import { TurnstileBox } from '../invitation/TurnstileBox';

interface PublicReview {
  id: string;
  name: string;
  rating: number;
  text: string;
  createdAt: string;
}

interface FeedbackData {
  reviews: PublicReview[];
  reviewCount: number;
  averageRating: number | null;
  feedback: { up: number; down: number };
}

/**
 * Real feedback + reviews for one tool. Counts and reviews come from the
 * Worker and only ever show approved reviews; with none approved the
 * empty state says so plainly. Nothing here is seeded or invented.
 */
export const ToolFeedback: React.FC<{ toolId: string; toolTitle: string }> = ({ toolId, toolTitle }) => {
  const [data, setData] = useState<FeedbackData | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [choice, setChoice] = useState<boolean | null>(null);
  const [feedbackToken, setFeedbackToken] = useState('');
  const [feedbackState, setFeedbackState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [feedbackKey, setFeedbackKey] = useState(0);

  const [formOpen, setFormOpen] = useState(false);
  const [name, setName] = useState('');
  const [rating, setRating] = useState(0);
  const [text, setText] = useState('');
  const [reviewToken, setReviewToken] = useState('');
  const [reviewState, setReviewState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [reviewMessage, setReviewMessage] = useState('');
  const [reviewKey, setReviewKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/reviews?toolId=${encodeURIComponent(toolId)}`)
      .then(res => res.json())
      .then(payload => {
        if (cancelled) return;
        if (payload?.success) {
          setData({
            reviews: Array.isArray(payload.reviews) ? payload.reviews : [],
            reviewCount: Number(payload.reviewCount) || 0,
            averageRating: typeof payload.averageRating === 'number' ? payload.averageRating : null,
            feedback: {
              up: Number(payload.feedback?.up) || 0,
              down: Number(payload.feedback?.down) || 0,
            },
          });
        } else {
          setLoadFailed(true);
        }
      })
      .catch(() => { if (!cancelled) setLoadFailed(true); });
    return () => { cancelled = true; };
  }, [toolId]);

  const onFeedbackToken = useCallback((token: string) => setFeedbackToken(token), []);
  const onReviewToken = useCallback((token: string) => setReviewToken(token), []);

  const sendFeedback = async () => {
    if (choice === null || !feedbackToken || feedbackState === 'sending') return;
    setFeedbackState('sending');
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ toolId, helpful: choice, token: feedbackToken }),
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok || !payload?.success) throw new Error(payload?.error || 'Feedback could not be sent.');
      setFeedbackState('sent');
      setFeedbackMessage('Thanks for the feedback!');
      if (payload.feedback) {
        setData(prev => prev ? { ...prev, feedback: payload.feedback } : prev);
      }
    } catch (e) {
      setFeedbackState('error');
      setFeedbackMessage(e instanceof Error ? e.message : 'Feedback could not be sent.');
      setFeedbackToken('');
      setFeedbackKey(key => key + 1);
    }
  };

  const sendReview = async () => {
    if (reviewState === 'sending') return;
    if (name.trim().length < 2 || rating < 1 || text.trim().length < 3) {
      setReviewState('error');
      setReviewMessage('Add your name, pick a star rating, and write a short review.');
      return;
    }
    if (!reviewToken) {
      setReviewState('error');
      setReviewMessage('Please complete the verification first.');
      return;
    }
    setReviewState('sending');
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ toolId, name: name.trim(), rating, text: text.trim(), token: reviewToken }),
      });
      const payload = await res.json().catch(() => null);
      if (!res.ok || !payload?.success) throw new Error(payload?.error || 'Your review could not be sent.');
      setReviewState('sent');
      setReviewMessage(payload.message || 'Thanks! Your review was received and will appear after a quick check.');
      setName('');
      setRating(0);
      setText('');
    } catch (e) {
      setReviewState('error');
      setReviewMessage(e instanceof Error ? e.message : 'Your review could not be sent.');
      setReviewToken('');
      setReviewKey(key => key + 1);
    }
  };

  const totalFeedback = data ? data.feedback.up + data.feedback.down : 0;

  return (
    <section aria-label={`Feedback and reviews for ${toolTitle}`} className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 pb-16">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <MessageSquareHeart className="h-5 w-5 text-blue-600" />
              Was this tool helpful?
            </h2>
            {data && totalFeedback > 0 ? (
              <p className="mt-1 text-xs text-slate-500">
                {data.feedback.up} of {totalFeedback} people said yes so far.
              </p>
            ) : (
              <p className="mt-1 text-xs text-slate-500">Your answer helps improve this tool. No account needed.</p>
            )}
          </div>
          {feedbackState !== 'sent' ? (
            <div className="flex gap-2">
              <button
                type="button"
                aria-pressed={choice === true}
                onClick={() => setChoice(true)}
                className={`flex items-center gap-1.5 rounded-xl border px-4 py-2 text-sm font-semibold transition ${choice === true ? 'border-emerald-600 bg-emerald-50 text-emerald-700' : 'border-slate-300 text-slate-700 hover:border-emerald-500'}`}
              >
                <ThumbsUp className="h-4 w-4" /> Yes
              </button>
              <button
                type="button"
                aria-pressed={choice === false}
                onClick={() => setChoice(false)}
                className={`flex items-center gap-1.5 rounded-xl border px-4 py-2 text-sm font-semibold transition ${choice === false ? 'border-red-500 bg-red-50 text-red-700' : 'border-slate-300 text-slate-700 hover:border-red-400'}`}
              >
                <ThumbsDown className="h-4 w-4" /> No
              </button>
            </div>
          ) : (
            <p className="text-sm font-semibold text-emerald-700" role="status">{feedbackMessage}</p>
          )}
        </div>

        {choice !== null && feedbackState !== 'sent' && (
          <div className="space-y-3">
            <TurnstileBox key={feedbackKey} onToken={onFeedbackToken} />
            <button
              type="button"
              disabled={!feedbackToken || feedbackState === 'sending'}
              onClick={() => void sendFeedback()}
              className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 transition"
            >
              {feedbackState === 'sending' ? 'Sending…' : 'Send feedback'}
            </button>
            {feedbackState === 'error' && <p className="text-xs text-red-700" role="alert">{feedbackMessage}</p>}
          </div>
        )}

        <div className="border-t border-slate-100 pt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-base font-bold text-slate-900">
              Reviews
              {data && data.reviewCount > 0 && data.averageRating !== null && (
                <span className="ml-2 text-sm font-semibold text-slate-600">
                  {data.averageRating.toFixed(1)} / 5 from {data.reviewCount} approved {data.reviewCount === 1 ? 'review' : 'reviews'}
                </span>
              )}
            </h3>
            {!formOpen && reviewState !== 'sent' && (
              <button
                type="button"
                onClick={() => setFormOpen(true)}
                className="rounded-xl border border-blue-600 px-4 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50 transition"
              >
                Write a review
              </button>
            )}
          </div>

          {loadFailed ? (
            <p className="mt-3 text-sm text-slate-500">Reviews could not be loaded right now.</p>
          ) : !data ? (
            <p className="mt-3 text-sm text-slate-500">Loading reviews…</p>
          ) : data.reviews.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">
              No approved reviews yet for {toolTitle}. Reviews appear here only after a quick
              check, so what you read is from real users — be the first to share how it worked for you.
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {data.reviews.map(review => (
                <li key={review.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="flex" aria-label={`${review.rating} out of 5 stars`}>
                      {[1, 2, 3, 4, 5].map(star => (
                        <Star
                          key={star}
                          className={`h-4 w-4 ${star <= review.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`}
                        />
                      ))}
                    </span>
                    <span className="text-sm font-bold text-slate-900">{review.name}</span>
                    <span className="text-xs text-slate-400">
                      {new Date(review.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm text-slate-700">{review.text}</p>
                </li>
              ))}
            </ul>
          )}

          {reviewState === 'sent' ? (
            <p className="mt-4 text-sm font-semibold text-emerald-700" role="status">{reviewMessage}</p>
          ) : formOpen && (
            <div className="mt-5 space-y-4 rounded-xl border border-slate-200 p-5">
              <div>
                <span className="block text-sm font-bold text-slate-900">Your rating</span>
                <div className="mt-1 flex gap-1" role="radiogroup" aria-label="Star rating">
                  {[1, 2, 3, 4, 5].map(star => (
                    <button
                      key={star}
                      type="button"
                      role="radio"
                      aria-checked={rating === star}
                      aria-label={`${star} star${star > 1 ? 's' : ''}`}
                      onClick={() => setRating(star)}
                      className="p-0.5"
                    >
                      <Star className={`h-7 w-7 ${star <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300 hover:text-amber-300'}`} />
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label htmlFor={`review-name-${toolId}`} className="block text-sm font-bold text-slate-900">Your name</label>
                <input
                  id={`review-name-${toolId}`}
                  type="text"
                  value={name}
                  maxLength={40}
                  onChange={e => setName(e.target.value)}
                  placeholder="Name shown with your review"
                  className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor={`review-text-${toolId}`} className="block text-sm font-bold text-slate-900">Your review</label>
                <textarea
                  id={`review-text-${toolId}`}
                  value={text}
                  maxLength={500}
                  rows={3}
                  onChange={e => setText(e.target.value)}
                  placeholder={`How did ${toolTitle} work for you?`}
                  className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm focus:border-blue-600 focus:outline-none"
                />
                <p className="mt-1 text-xs text-slate-500">
                  Reviews are checked before they appear. Please do not include links or private details.
                </p>
              </div>
              <TurnstileBox key={reviewKey} onToken={onReviewToken} />
              <button
                type="button"
                disabled={reviewState === 'sending'}
                onClick={() => void sendReview()}
                className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 transition"
              >
                {reviewState === 'sending' ? 'Sending…' : 'Submit review'}
              </button>
              {reviewState === 'error' && <p className="text-xs text-red-700" role="alert">{reviewMessage}</p>}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
