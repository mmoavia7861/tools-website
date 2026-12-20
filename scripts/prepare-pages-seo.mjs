/**
 * Prepare static, indexable HTML entrypoints for GitHub Pages.
 * A React SPA's 404 fallback returns HTTP 404 to crawlers for deep URLs.
 * These generated directories return HTTP 200 and expose meaningful page
 * titles, descriptions and crawlable links even before React loads.
 */
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, existsSync } from 'node:fs';
import { routeFaqs } from './route-faqs.mjs';
import { routeCopy } from './route-copy.mjs';
import { blogArticles } from './blog-articles.mjs';
import { join } from 'node:path';

// The publishing workflow sets these only after the Pages custom domain is configured.
const origin = process.env.TOOLCRESTA_SITE_ORIGIN || 'https://mmoavia7861.github.io';
const base = process.env.TOOLCRESTA_PAGES_BASE || '/tools-website/';
if (!/^https:\/\/[a-z0-9.-]+$/i.test(origin) || !/^\/(?:[a-zA-Z0-9-]+\/)?$/.test(base)) {
  throw new Error('Invalid Pages origin or base path.');
}
const root = 'dist';
const homeHtml = readFileSync(join(root, 'index.html'), 'utf8');
const routes = [
  ['/', 'Free Online Tools – PDF, QR, Image & Video Tools | ToolsCresta', 'Free online tools for PDF, QR codes, images, video and cards: edit PDFs, convert PDF to Word, generate QR codes and remove backgrounds. No sign up.', 'Free online tools for PDF, QR codes, images, video and cards, ready in your browser.', 'Free Online Tools for PDF, QR Codes, Images and Video'],
  ['/qr-code-generator/', 'Free QR Code Generator Online – WhatsApp, Wi-Fi & Logo | ToolsCresta', 'Free QR code generator online: create WhatsApp, Wi-Fi, URL and vCard QR codes with a logo and frame. Download PNG, JPG or SVG — no sign-up.', 'Create a free QR code online for a link, WhatsApp chat, Wi-Fi network or contact, then download it.', 'Free QR Code Generator Online'],
  ['/compress-pdf/', 'Compress PDF Online Free – Reduce PDF File Size | ToolsCresta', 'Compress PDF online free to reduce PDF file size in your browser. Real measured before-and-after sizes, text stays selectable, and already-optimized files are returned unchanged.', 'Reduce PDF file size online free with real measured results; some already-optimized files will not shrink.', 'Compress PDF Online Free'],
  ['/image-to-pdf/', 'JPG to PDF Converter Online Free – Image to PDF | ToolsCresta', 'JPG to PDF converter online free: convert JPG, PNG and WebP images to PDF, combine images into one PDF, and choose page size, rotation and order in your browser.', 'Convert JPG, PNG and WebP images to PDF online free, then download one combined PDF.', 'JPG to PDF Converter Online Free'],
  ['/edit-pdf/', 'Edit PDF Online Free – PDF Editor, Sign & Fill Forms | ToolsCresta', 'Edit PDF online free with this PDF editor: add or replace text, sign PDF online, fill PDF forms, highlight, stamp, reorder pages and export as PDF or Word. No sign up.', 'Edit PDF online free: add text, sign, fill forms, organize pages and download the edited document.', 'Edit PDF Online Free'],
  ['/background-remover/', 'Remove Background From Image Online Free – AI Background Remover | ToolsCresta', 'Remove background from image online free with an AI background remover in your browser. Transparent PNG/WebP or solid JPG. First use downloads the model (~54MB).', 'Remove the background from a photo online free and download a transparent PNG or WebP.', 'Remove Background From Image Online Free'],
  ['/visiting-card-generator/', 'Visiting Card Maker Online Free – Business Card Design | ToolsCresta', 'Visiting card maker online free: design front and back business cards with 18 themes, a QR vCard and 300 DPI print-ready PNG, JPG or two-page PDF export.', 'Design a visiting card online free and download a print-ready business card.', 'Visiting Card Maker Online Free'],
  ['/ai-card-generator/', 'AI Card Generator Online Free – Greeting Card Maker | ToolsCresta', 'AI card generator online free: design visiting, wedding, birthday and greeting cards with 18 designs per type and free templates. Download PNG, JPG or PDF.', 'Create a card online free from guided prompts and download a print-ready design.', 'AI Card Generator Online Free'],
  ['/wedding-card-maker/', 'Wedding Card Maker Online Free – Invitation Templates | ToolsCresta', 'Wedding card maker online free: 18 invitation templates with photo, names, date and venue. Download print or WhatsApp cards, or a free animated invitation link.', 'Choose a design, add your photo and details, then download a print or WhatsApp wedding card.', 'Wedding Card Maker Online Free'],
  ['/birthday-card-maker/', 'Birthday Card Maker Online Free – Name & Photo | ToolsCresta', 'Birthday card maker online free: 18 designs with name, age and photo. Download print or WhatsApp cards, or create a free animated birthday invitation link.', 'Choose a design, add the age, photo and party details, then download a print or WhatsApp birthday card.', 'Birthday Card Maker Online Free'],
  ['/pdf-to-word/', 'PDF to Word Converter Online Free – Editable DOCX | ToolsCresta', 'PDF to Word converter online free: convert PDF to Word (DOCX) in your browser and keep text position, size, bold, colour and images in place. Scanned PDFs need OCR.', 'Convert PDF to Word online free into an editable DOCX that keeps the original layout.', 'PDF to Word Converter Online Free'],
  ['/word-to-pdf/', 'Word to PDF Converter Online Free – DOCX to PDF | ToolsCresta', 'Word to PDF converter online free: convert Word to PDF (DOCX to PDF) in your browser keeping headings, colour, tables, images, lists and headers/footers. Urdu and Arabic supported.', 'Convert a Word document to PDF online free without uploading your file.', 'Word to PDF Converter Online Free'],
  ['/compress-video/', 'Compress Video Online Free – Reduce Video File Size | ToolsCresta', 'Compress video online free to reduce video file size in your browser. Compress MP4 and other supported videos with the output format and real resulting size shown before you save.', 'Reduce video file size online free and verify the real output size before saving.', 'Compress Video Online Free'],
  ['/blog/', 'ToolsCresta Guides and Tutorials', 'Read guides explaining QR codes, PDF optimization, transparent images and private online tools.', 'Browse educational articles on QR codes, documents and image formats.'],
  ['/blog/how-qr-codes-work-and-when-to-use-them/', 'How QR Codes Work and When to Use Them | ToolsCresta', 'An introduction to QR codes, their uses and how to create a safe static code.', 'Learn the basics of static QR codes and everyday use cases.'],
  ['/blog/how-to-reduce-pdf-file-size-without-ruining-readability/', 'How to Reduce PDF File Size Without Ruining Readability | ToolsCresta', 'Learn why PDFs can be difficult to compress and how to preserve readable document quality.', 'Understand PDF file structure and sensible compression tradeoffs.'],
  ['/blog/transparent-png-vs-jpeg-which-format-should-you-use/', 'Transparent PNG vs JPEG: Which Should You Use? | ToolsCresta', 'Compare PNG transparency and JPEG compression for images and background removal.', 'Understand the advantages and limitations of PNG and JPEG.'],
  ['/about/', 'About ToolsCresta | Online Tools', 'Learn about ToolsCresta, our online utility tools, local browser processing and clear limitations.', 'Learn about our tools, browser-first design and our approach to privacy.'],
  ['/contact/', 'Contact ToolsCresta | Support and Privacy Requests', 'Contact ToolsCresta about tool issues, copyright questions, privacy requests or website feedback.', 'Send a support inquiry using our contact form. Messages are saved to Firebase when submission succeeds.'],
  ['/privacy-policy/', 'Privacy Policy | ToolsCresta', 'Read how ToolsCresta processes tool files, contact messages, cookies, Firebase data and optional AI services.', 'Our policy describes local versus cloud processing, contact data, optional advertising and your choices.'],
  ['/terms/', 'Terms of Service | ToolsCresta', 'Understand the terms governing ToolsCresta online tools, user responsibilities and service limitations.', 'Review the conditions and limitations for using ToolsCresta tools.'],
  ['/acceptable-use/', 'Acceptable Use Policy | ToolsCresta', 'Read guidelines against malware, phishing, unauthorized exploitation and other misuse of ToolsCresta.', 'Review acceptable use requirements that apply to this website.'],
  ['/copyright-dmca/', 'Copyright and DMCA Information | ToolsCresta', 'Learn how to report a suspected copyright issue involving ToolsCresta website content.', 'Learn how to report concerns about copyrighted content on this site.']
];

const escapeText = str => str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// The primary indexable domain is toolscresta.com (not its GitHub mirror).
const canonicalOrigin = 'https://toolscresta.com';
const absoluteUrl = route => canonicalOrigin + '/' + route.replace(/^\/|\/$/g, '') + (route === '/' ? '' : '/');
// Honest, route-specific plain text for visitors who have JavaScript disabled.
// These details explain functions and limitations, not fictional performance claims.
const routeGuidance = {
  '/qr-code-generator/': ['Choose URL, Wi-Fi, plain text or contact details and preview a static QR code.', 'Adjust its colors and size, then download PNG or SVG. Test printed codes before using them publicly.'],
  '/compress-pdf/': ['Select a PDF and review its original byte size before processing.', 'The resulting size is measured, not estimated. Some already optimized files cannot be compressed further.'],
  '/image-to-pdf/': ['Add JPG, PNG or WebP images, select a page layout and choose their order.', 'Preview the PDF before downloading it; very large source images can exhaust memory on older devices.'],
  '/edit-pdf/': ['Upload a PDF to arrange pages, add text and signature annotations, and preview edits.', 'Download the resulting PDF and check changes in a PDF reader.'],
  '/background-remover/': ['Select a photo and allow the browser to process its background; first-time AI model downloads may be large.', 'Refine difficult edges manually if necessary. PNG supports transparency, while JPEG does not.'],
  '/visiting-card-generator/': ['Enter business contact details and select a layout, typography and card size.', 'Check QR codes, spelling and print dimensions before exporting the design.'],
  '/ai-card-generator/': ['Use editable card templates for visiting, wedding and birthday designs.', 'Optional AI assistance needs an available provider and is not required for free templates.'],
  '/wedding-card-maker/': ['Choose a wedding invitation design, enter names, date and venue, then preview the result.', 'Verify event details and print dimensions before sharing.'],
  '/birthday-card-maker/': ['Select a birthday invitation layout and customize the event details.', 'Export a card after checking the date, location and message.'],
  '/pdf-to-word/': ['Convert text-based PDFs to editable DOCX files; the source PDF should contain selectable text.', 'Scanned documents need OCR and intricate page layouts may change during extraction.'],
  '/word-to-pdf/': ['Convert a DOCX document into a downloadable PDF with headings, colour, tables, images and headers/footers preserved.', 'Exact Word fonts, floating text boxes, shapes and footnotes may differ from the source.'],
  '/compress-video/': ['Choose a supported video and set the available size or quality options.', 'Compression depends on browser codecs and device memory. Verify playback and actual output size.'],
};
// Descriptive internal links: each tool page points to its closest related
// tools with keyword-rich anchor text instead of a flat all-pages list.
const relatedTools = {
  '/': ['/edit-pdf/', '/pdf-to-word/', '/qr-code-generator/', '/background-remover/', '/compress-pdf/', '/wedding-card-maker/'],
  '/qr-code-generator/': ['/visiting-card-generator/', '/background-remover/', '/wedding-card-maker/', '/birthday-card-maker/'],
  '/compress-pdf/': ['/edit-pdf/', '/pdf-to-word/', '/image-to-pdf/', '/word-to-pdf/'],
  '/image-to-pdf/': ['/compress-pdf/', '/edit-pdf/', '/background-remover/', '/pdf-to-word/'],
  '/edit-pdf/': ['/pdf-to-word/', '/compress-pdf/', '/word-to-pdf/', '/image-to-pdf/'],
  '/background-remover/': ['/image-to-pdf/', '/qr-code-generator/', '/visiting-card-generator/', '/ai-card-generator/'],
  '/visiting-card-generator/': ['/qr-code-generator/', '/ai-card-generator/', '/wedding-card-maker/', '/birthday-card-maker/'],
  '/ai-card-generator/': ['/visiting-card-generator/', '/wedding-card-maker/', '/birthday-card-maker/', '/background-remover/'],
  '/wedding-card-maker/': ['/birthday-card-maker/', '/ai-card-generator/', '/visiting-card-generator/', '/qr-code-generator/'],
  '/birthday-card-maker/': ['/wedding-card-maker/', '/ai-card-generator/', '/visiting-card-generator/', '/qr-code-generator/'],
  '/pdf-to-word/': ['/word-to-pdf/', '/edit-pdf/', '/compress-pdf/', '/image-to-pdf/'],
  '/word-to-pdf/': ['/pdf-to-word/', '/edit-pdf/', '/compress-pdf/', '/image-to-pdf/'],
  '/compress-video/': ['/compress-pdf/', '/background-remover/', '/image-to-pdf/', '/qr-code-generator/']
};
const routeByPath = Object.fromEntries(routes.map(route => [route[0], route]));
const relatedNav = route => {
  const paths = relatedTools[route] || routes.filter(([path]) => !path.startsWith('/blog/') && path !== route).map(([path]) => path);
  const items = paths.map(path => {
    const target = routeByPath[path];
    const label = target[4] || target[1].split(' | ')[0];
    return '<li><a href="' + escapeText(absoluteUrl(path)) + '">' + escapeText(label) + '</a></li>';
  }).join('\n');
  return '<nav aria-label="Related ToolsCresta tools"><h2>Related free tools</h2><ul>' + items + '</ul></nav>';
};

for (const [route, title, description, introduction, heading] of routes) {
  const loc = absoluteUrl(route);
  const help = routeGuidance[route] || [];
  const usefulText = help.length
    ? '<section><h2>How this works</h2>' + help.map(paragraph => '<p>' + escapeText(paragraph) + '</p>').join('') + '</section>' : '';
  const faqs = routeFaqs[route] || [];
  // Batch 2: keyword-rich copy (intro + steps + uses) rendered right after the
  // intro paragraph, before "How this works". Only homepage + tool pages have
  // an entry in routeCopy; blog, about and policy pages render nothing here.
  const copy = routeCopy[route] || null;
  const copyHtml = copy
    ? '<section><p>' + escapeText(copy.intro) + '</p></section>' +
      '<section><h2>How to use</h2><ol>' + copy.steps.map(step => '<li>' + escapeText(step) + '</li>').join('') + '</ol></section>' +
      '<section><h2>What you can use it for</h2><ul>' + copy.uses.map(use => '<li>' + escapeText(use) + '</li>').join('') + '</ul></section>' +
      (copy.details ? '<section><h2>' + escapeText(copy.detailsHeading || 'Good to know') + '</h2>' +
        copy.details.map(paragraph => '<p>' + escapeText(paragraph) + '</p>').join('') + '</section>' : '')
    : '';
  const faqHtml = faqs.length
    ? '<section><h2>Frequently asked questions</h2>' + faqs.map(({ q, a }) =>
      '<h3>' + escapeText(q) + '</h3><p>' + escapeText(a) + '</p>').join('') + '</section>' : '';
  const article = blogArticles[route];
  const articleHtml = article ? '<article>' + article.html + '</article>' : '';
  const fallback = '<div id="root"><main><h1>' + escapeText(heading || title.split(' | ')[0]) +
    '</h1><p>' + escapeText(introduction) + '</p>' + copyHtml + usefulText + articleHtml + faqHtml +
    relatedNav(route) + '</main></div>';
  // The schema mirrors visible page content. No review counts or fictitious ratings.
  const webPageSchema = {
    '@context': 'https://schema.org', '@type': 'WebPage',
    name: title, description, url: loc,
    isPartOf: { '@type': 'WebSite', name: 'ToolsCresta', url: canonicalOrigin + '/' }
  };
  const crumbs = route.startsWith('/blog/') && route !== '/blog/'
    ? [['/', 'Home'], ['/blog/', 'Guides'], [route, title.split(' | ')[0]]]
    : [['/', 'Home'], ...(route === '/' ? [] : [[route, title.split(' | ')[0]]])];
  const crumbSchema = route === '/' ? '' : '<script type="application/ld+json">' +
    JSON.stringify({ '@context': 'https://schema.org', '@type': 'BreadcrumbList',
      itemListElement: crumbs.map(([path, name], i) => ({
        '@type': 'ListItem', position: i + 1, name, item: absoluteUrl(path)
      }))
    }).replace(/</g, '\\u003c') + '</script>';
  const faqSchema = faqs.length ? '<script type="application/ld+json">' +
    JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage',
      mainEntity: faqs.map(({ q, a }) => ({ '@type': 'Question', name: q,
        acceptedAnswer: { '@type': 'Answer', text: a } }))
    }).replace(/</g, '\\u003c') + '</script>' : '';
  const articleSchema = article ? '<script type="application/ld+json">' +
    JSON.stringify({ '@context': 'https://schema.org', '@type': 'Article',
      headline: article.title, author: { '@type': 'Organization', name: article.author },
      datePublished: article.datePublished, dateModified: article.dateModified, url: loc,
      isPartOf: { '@type': 'WebSite', name: 'ToolsCresta', url: canonicalOrigin + '/' }
    }).replace(/</g, '\\u003c') + '</script>' : '';
  // og:image is added only when a 1200x630 branded image exists at public/assets/assets/og-image.jpg
  // (copied to dist by the build). Until then, no image tag is emitted — never a broken one.
  const hasOgImage = existsSync(join(root, 'assets', 'og-image.jpg'));
  const ogImageTags = hasOgImage ? [
    '<meta property="og:image" content="' + canonicalOrigin + '/assets/og-image.jpg" />',
    '<meta property="og:image:width" content="1200" />',
    '<meta property="og:image:height" content="630" />',
    '<meta property="og:image:alt" content="ToolsCresta — free online QR, PDF, image and video tools" />',
    '<meta name="twitter:image" content="' + canonicalOrigin + '/assets/og-image.jpg" />'
  ] : [];
  const tags = [
    '<link rel="canonical" href="' + escapeText(loc) + '" />',
    '<meta property="og:title" content="' + escapeText(title) + '" />',
    '<meta property="og:description" content="' + escapeText(description) + '" />',
    '<meta property="og:url" content="' + escapeText(loc) + '" />',
    '<meta property="og:site_name" content="ToolsCresta" />',
    '<meta property="og:type" content="' + (route.startsWith('/blog/') && route !== '/blog/' ? 'article' : 'website') + '" />',
    '<meta name="twitter:card" content="' + (hasOgImage ? 'summary_large_image' : 'summary') + '" />',
    '<meta name="twitter:title" content="' + escapeText(title) + '" />',
    '<meta name="twitter:description" content="' + escapeText(description) + '" />',
    ...ogImageTags,
    '<script type="application/ld+json">' + JSON.stringify(webPageSchema).replace(/</g, '\\u003c') + '</script>',
    crumbSchema,
    faqSchema,
    articleSchema
  ].join('\n');
  const htmlWithoutOldSocialTags = homeHtml
    .replace(/<meta property="og:(?:title|description|type)"[^>]*>\s*/gi, '')
    .replace(/<meta name="twitter:card"[^>]*>\s*/gi, '');
  let html = htmlWithoutOldSocialTags
    .replace(/<title>[\s\S]*?<\/title>/i, '<title>' + escapeText(title) + '</title>')
    .replace(/<meta name="description" content="[^"]*"\s*\/?>/i, '<meta name="description" content="' + escapeText(description) + '" />')
    .replace('<div id="root"></div>', fallback)
    .replace('</head>', tags + '\n</head>');

  if (route === '/') {
    writeFileSync(join(root, 'index.html'), html);
  } else {
    const relative = route.replace(/^\/|\/$/g, '');
    const dir = join(root, relative);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'index.html'), html);
  }
}
// The private admin route needs a real 200 entrypoint on GitHub Pages.
// It is deliberately omitted from the public sitemap and navigation.
const adminHtml = homeHtml
  .replace(/<title>[\s\S]*?<\/title>/i, '<title>ToolsCresta Admin Sign-in</title>')
  .replace('<div id="root"></div>', '<div id="root"><main><h1>ToolsCresta Admin Portal</h1><p>Authorized Google account sign-in required.</p></main></div>')
  .replace('</head>', '<meta name="robots" content="noindex, nofollow" />\n  </head>');
mkdirSync(join(root, 'admin'), { recursive: true });
writeFileSync(join(root, 'admin', 'index.html'), adminHtml);

// Animated invitations carry personal details inside the link hash, which
// never reaches a server. The entrypoint is a real 200 so shared links open
// on GitHub Pages, but it is noindex and stays out of the sitemap.
const inviteHtml = homeHtml
  .replace(/<title>[\s\S]*?<\/title>/i, '<title>Invitation | ToolsCresta</title>')
  .replace('<div id="root"></div>', '<div id="root"><main><h1>ToolsCresta Invitation</h1><p>Open the complete invitation link you were sent to see the animated invitation.</p></main></div>')
  .replace('</head>', '<meta name="robots" content="noindex, nofollow" />\n</head>');
mkdirSync(join(root, 'invite'), { recursive: true });
writeFileSync(join(root, 'invite', 'index.html'), inviteHtml);

// A real 404 must not look like an indexable copy of the homepage.
const notFoundHtml = homeHtml
  .replace(/<title>[\s\S]*?<\/title>/i, '<title>Page not found | ToolsCresta</title>')
  .replace('<div id="root"></div>', '<div id="root"><main><h1>Page not found</h1><p>This page is unavailable.</p><a href="' + canonicalOrigin + '/">ToolsCresta home</a></main></div>')
  .replace('</head>', '<meta name="robots" content="noindex, follow" />\n</head>');
writeFileSync(join(root, '404.html'), notFoundHtml);

const xml = '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  routes.map(([route]) => '  <url><loc>' + escapeText(absoluteUrl(route)) + '</loc>' +
    (blogArticles[route] ? '<lastmod>' + blogArticles[route].dateModified + '</lastmod>' : '') + '</url>').join('\n') +
  '\n</urlset>\n';
writeFileSync(join(root, 'sitemap.xml'), xml);
// Allow crawlers to read the admin page's noindex header; do not index API routes.
writeFileSync(join(root, 'robots.txt'), 'User-agent: *\nAllow: ' + base + '\nDisallow: ' + base + 'api/\n\nSitemap: ' + canonicalOrigin + '/sitemap.xml\n');
console.log('Prepared', routes.length, 'crawlable route entrypoints, sitemap.xml and robots.txt for GitHub Pages.');
