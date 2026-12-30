import React, { useEffect } from 'react';
import { INSTALLED_TOOLS } from '../data/toolCatalog';

export interface SEOProps {
  title: string;
  description: string;
  canonicalPath?: string;
  jsonLd?: Record<string, unknown>;
  noIndex?: boolean;
}

const PRIMARY_ORIGIN = 'https://toolscresta.com';

function upsertMeta(attribute: 'name' | 'property', key: string, content: string): void {
  let element = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attribute, key);
    document.head.appendChild(element);
  }
  element.content = content;
}

export const SEOHead: React.FC<SEOProps> = ({
  title, description, canonicalPath = '', jsonLd, noIndex = false
}) => {
  useEffect(() => {
    document.title = title;
    if (noIndex) {
      upsertMeta('name', 'robots', 'noindex, follow');
      document.head.querySelector('meta[name="robots"]')?.setAttribute('data-toolscresta-noindex', 'true');
    } else {
      document.head.querySelector('meta[name="robots"][data-toolscresta-noindex="true"]')?.remove();
    }
    const routePath = canonicalPath.startsWith('/') ? canonicalPath : `/${canonicalPath}`;
    const normalized = routePath === '/' ? '/' : `${routePath.replace(/\/+$/, '')}/`;
    // Always prefer the user-owned production domain over GitHub Pages or workers.dev mirrors.
    const canonicalUrl = PRIMARY_ORIGIN + normalized;
    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = canonicalUrl;

    upsertMeta('name', 'description', description);
    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:description', description);
    upsertMeta('property', 'og:url', canonicalUrl);
    upsertMeta('property', 'og:site_name', 'ToolsCresta');
    upsertMeta('property', 'og:type', normalized.startsWith('/blog/') ? 'article' : 'website');
    // Per-tool share image generated at build time (WhatsApp/Facebook
    // preview); homepage/blog variants, branded default elsewhere.
    const slug = normalized.replace(/^\/|\/$/g, '');
    const ogImage = normalized === '/'
      ? `${PRIMARY_ORIGIN}/assets/og/home.png`
      : normalized.startsWith('/blog/')
        ? `${PRIMARY_ORIGIN}/assets/og/blog.png`
        : INSTALLED_TOOLS.some(tool => tool.id === slug)
          ? `${PRIMARY_ORIGIN}/assets/og/${slug}.png`
          : `${PRIMARY_ORIGIN}/assets/og-image.jpg`;
    upsertMeta('property', 'og:image', ogImage);
    upsertMeta('property', 'og:image:width', '1200');
    upsertMeta('property', 'og:image:height', '630');
    upsertMeta('property', 'og:image:alt', `${title.split(' | ')[0]} — ToolsCresta`);
    upsertMeta('name', 'twitter:card', 'summary_large_image');
    upsertMeta('name', 'twitter:title', title);
    upsertMeta('name', 'twitter:description', description);
    upsertMeta('name', 'twitter:image', ogImage);
    upsertMeta('name', 'twitter:image:alt', `${title.split(' | ')[0]} — ToolsCresta`);

    // React renders plain text content; never inject user-supplied HTML as structured data.
    let scriptTag = document.getElementById('toolscresta-jsonld') as HTMLScriptElement | null;
    if (jsonLd) {
      if (!scriptTag) {
        scriptTag = document.createElement('script');
        scriptTag.id = 'toolscresta-jsonld';
        scriptTag.type = 'application/ld+json';
        document.head.appendChild(scriptTag);
      }
      scriptTag.textContent = JSON.stringify(jsonLd).replace(/</g, '\\u003c');
    } else if (scriptTag) {
      scriptTag.remove();
    }
  }, [title, description, canonicalPath, jsonLd, noIndex]);

  return null;
};
