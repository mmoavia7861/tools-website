import React from 'react';
import { Cake, CreditCard, Heart, Sparkles } from 'lucide-react';
import { SEOHead } from '../components/SEOHead';
import { VisitingCardView } from './VisitingCardView';
import { AICardGeneratorView } from './AICardGeneratorView';

export type CardMakerTab = 'visiting' | 'wedding' | 'birthday' | 'ai';

const TABS: {
  tab: CardMakerTab;
  label: string;
  path: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { tab: 'visiting', label: 'Visiting Card', path: '/visiting-card-generator', icon: CreditCard },
  { tab: 'wedding', label: 'Wedding Card', path: '/wedding-card-maker', icon: Heart },
  { tab: 'birthday', label: 'Birthday Card', path: '/birthday-card-maker', icon: Cake },
  { tab: 'ai', label: 'AI Design', path: '/ai-card-generator', icon: Sparkles }
];

const PAGE: Record<CardMakerTab, { h1: string; title: string; description: string; intro: string; canonicalPath: string }> = {
  visiting: {
    h1: 'Visiting Card Maker Online Free',
    title: 'Visiting Card Maker Online Free | ToolsCresta',
    description: 'Design professional visiting cards with 48 templates, live scannable QR codes, instant vCard export, and 300 DPI print-ready PNG, JPG and PDF downloads.',
    intro: 'Create professional business cards with front and back designs, QR vCard integration, custom branding and print-perfect 300 DPI exports. Switch tabs above for wedding, birthday or AI-designed cards — it is one Card Maker.',
    canonicalPath: '/visiting-card-generator'
  },
  wedding: {
    h1: 'Wedding Card Maker Online Free',
    title: 'Wedding Card Maker Online Free | ToolsCresta',
    description: 'Make a wedding invitation card online free with 18 ready designs, your photo, editable names, date and venue, and download PNG, JPG or PDF — including a WhatsApp 1080x1920 size.',
    intro: 'Pick from 18 wedding designs, add your photo and details, and download a print invitation or a WhatsApp-size card. Your typed details are never overwritten by a template.',
    canonicalPath: '/wedding-card-maker'
  },
  birthday: {
    h1: 'Birthday Card Maker Online Free',
    title: 'Birthday Card Maker Online Free | ToolsCresta',
    description: 'Make a birthday invitation card online free with 18 ready designs, age and photo fields, editable party details, and download PNG, JPG or PDF — including a WhatsApp 1080x1920 size.',
    intro: 'Pick from 18 birthday designs, add the age and a photo, and download a print invitation or a WhatsApp-size card. Your typed details are never overwritten by a template.',
    canonicalPath: '/birthday-card-maker'
  },
  ai: {
    h1: 'AI Card Generator Online Free',
    title: 'AI Card Generator Online Free | ToolsCresta',
    description: 'Design visiting, wedding and birthday cards from a prompt with free editable templates and 18 ready designs per card type. Optional Gemini design and Cloudflare AI backgrounds are rate-limited; export PNG, JPG and PDF.',
    intro: 'Describe your card and start from a free template, or use optional AI design and AI backgrounds when available. Every name, date and contact stays editable before you download.',
    canonicalPath: '/ai-card-generator'
  }
};

/**
 * One unified Card Maker. Each SEO route renders this page with its own tab
 * preselected, title and canonical — no URL is closed or redirected.
 */
export const CardMakerView: React.FC<{
  initialTab: CardMakerTab;
  navigate: (path: string) => void;
}> = ({ initialTab, navigate }) => {
  const page = PAGE[initialTab];
  return (
    <div className="bg-slate-50 min-h-screen pb-32">
      <SEOHead
        title={page.title}
        description={page.description}
        canonicalPath={page.canonicalPath}
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'SoftwareApplication',
          name: 'ToolsCresta ' + page.h1,
          applicationCategory: 'DesignApplication',
          operatingSystem: 'Any',
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }
        }}
      />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10">
        <div className="flex items-center gap-2 text-blue-700 text-xs font-bold tracking-wide uppercase">
          <Sparkles className="w-4 h-4" /> ToolsCresta Card Maker
        </div>
        <h1 className="mt-3 text-3xl sm:text-4xl font-extrabold text-slate-900">{page.h1}</h1>
        <p className="mt-3 max-w-3xl text-slate-600 leading-relaxed">{page.intro}</p>

        <div className="mt-7 grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3" role="tablist" aria-label="Card maker">
          {TABS.map(({ tab, label, path, icon: Icon }) => (
            <button
              type="button"
              key={tab}
              role="tab"
              aria-selected={initialTab === tab}
              onClick={() => { if (initialTab !== tab) navigate(path); }}
              className={`flex items-center justify-center sm:justify-start gap-2 rounded-2xl border px-3 py-3.5 text-sm font-bold shadow-sm transition ${initialTab === tab ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300'}`}
            >
              <Icon className="w-5 h-5 shrink-0" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {(initialTab === 'wedding' || initialTab === 'birthday' || initialTab === 'ai') && (
          <a href="/invitation-maker/" className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-5 py-4 shadow-sm hover:bg-amber-100">
            <span>
              <strong className="block text-base text-amber-900">✨ Animated Invitation Maker</strong>
              <span className="text-sm text-amber-800">Prefer a shareable invitation link with music, scratch-to-reveal date &amp; venue, countdown and RSVP?</span>
            </span>
            <span className="rounded-full bg-amber-600 px-5 py-2.5 text-sm font-bold text-white">Open Invitation Maker →</span>
          </a>
        )}

        <div className="mt-6">
          {initialTab === 'visiting' && <VisitingCardView embedded />}
          {initialTab === 'wedding' && <AICardGeneratorView key="wedding" initialKind="wedding" embedded />}
          {initialTab === 'birthday' && <AICardGeneratorView key="birthday" initialKind="birthday" embedded />}
          {initialTab === 'ai' && <AICardGeneratorView key="ai" initialKind="visiting" embedded aiMode />}
        </div>
      </div>
    </div>
  );
};
