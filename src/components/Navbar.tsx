import React, { useEffect, useRef, useState } from 'react';
import { INSTALLED_TOOLS } from '../data/toolCatalog';
import type { ToolEntry } from '../data/toolCatalog';
import {
  Menu, X, QrCode, FileText, Sparkles, CreditCard, Video, ArrowRight,
  ArrowRightLeft, ChevronDown, Files, Scissors, RotateCw, FileImage,
  Lock, LockOpen, ImagePlus, ScanLine, FileOutput, Heart, Cake, Wand2, LayoutGrid, Table2, PenLine, ScanText, Presentation, Images, Droplets, Hash, Crop, Code2, Wrench, GitCompareArrows, EyeOff, ImageDown, Scaling, RefreshCcw, PartyPopper,
} from 'lucide-react';

interface NavbarProps {
  currentPath: string;
  navigate: (path: string) => void;
  tools: ToolEntry[];
}

type NavItem = { label: string; path: string; icon?: React.ComponentType<{ className?: string }> };

export const Navbar: React.FC<NavbarProps> = ({ currentPath, navigate, tools }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const navRef = useRef<HTMLElement>(null);

  const available = new Map(tools.map(tool => [tool.path, tool]));
  const visible = (items: NavItem[]) =>
    items.filter(item => !INSTALLED_TOOLS.some(tool => tool.path === item.path) || available.has(item.path));

  // Grouped menus keep the desktop bar to one clean row as tools grow:
  // PDF tools and card makers live in dropdowns, the rest stay as links.
  // PDF tools grouped for the desktop mega-menu: three short columns
  // instead of one long list that ran past the bottom of the screen.
  const pdfGroups: { heading: string; items: NavItem[] }[] = [
    {
      // Plan 3B: Scan to PDF at the top of the PDF menu.
      heading: 'Scan & Organize',
      items: visible([
        { label: 'Scan to PDF', path: '/scan-to-pdf', icon: ScanLine },
        { label: 'PDF Editor', path: '/edit-pdf', icon: FileText },
        { label: 'Merge PDF', path: '/merge-pdf', icon: Files },
        { label: 'Split PDF', path: '/split-pdf', icon: Scissors },
        { label: 'Rotate PDF', path: '/rotate-pdf', icon: RotateCw },
        { label: 'Organize PDF', path: '/organize-pdf', icon: LayoutGrid },
        { label: 'Compress PDF', path: '/compress-pdf', icon: FileOutput },
        { label: 'Crop PDF', path: '/crop-pdf', icon: Crop },
        { label: 'Add Page Numbers', path: '/add-page-numbers', icon: Hash },
        { label: 'Watermark PDF', path: '/watermark-pdf', icon: Droplets },
      ]),
    },
    {
      heading: 'Convert',
      items: visible([
        { label: 'PDF to Word', path: '/pdf-to-word', icon: ArrowRightLeft },
        { label: 'Word to PDF', path: '/word-to-pdf', icon: ArrowRightLeft },
        { label: 'Image to PDF', path: '/image-to-pdf', icon: ImagePlus },
        { label: 'PDF to Excel', path: '/pdf-to-excel', icon: Table2 },
        { label: 'Excel to PDF', path: '/excel-to-pdf', icon: Table2 },
        { label: 'PDF to PowerPoint', path: '/pdf-to-powerpoint', icon: Presentation },
        { label: 'PowerPoint to PDF', path: '/powerpoint-to-pdf', icon: Presentation },
        { label: 'PDF to JPG', path: '/pdf-to-jpg', icon: FileImage },
        { label: 'Extract Images', path: '/extract-images-from-pdf', icon: Images },
        { label: 'HTML to PDF', path: '/html-to-pdf', icon: Code2 },
        { label: 'OCR PDF', path: '/ocr-pdf', icon: ScanText },
        { label: 'AI Summarizer', path: '/ai-summarizer', icon: Sparkles },
        { label: 'Chat with PDF', path: '/chat-with-pdf', icon: Sparkles },
        { label: 'PDF to Text', path: '/pdf-to-text', icon: FileText },
      ]),
    },
    {
      heading: 'Security & More',
      items: visible([
        { label: 'Sign PDF', path: '/sign-pdf', icon: PenLine },
        { label: 'Fill PDF Form', path: '/fill-pdf-form', icon: PenLine },
        { label: 'Protect PDF', path: '/protect-pdf', icon: Lock },
        { label: 'Unlock PDF', path: '/unlock-pdf', icon: LockOpen },
        { label: 'Redact PDF', path: '/redact-pdf', icon: EyeOff },
        { label: 'Compare PDF', path: '/compare-pdf', icon: GitCompareArrows },
        { label: 'Repair PDF', path: '/repair-pdf', icon: Wrench },
      ]),
    },
  ].filter(group => group.items.length > 0);
  const pdfItems = pdfGroups.flatMap(group => group.items);
  const cardItems = visible([
    { label: 'Visiting Card Maker', path: '/visiting-card-generator', icon: CreditCard },
    { label: 'Wedding Card Maker', path: '/wedding-card-maker', icon: Heart },
    { label: 'Birthday Card Maker', path: '/birthday-card-maker', icon: Cake },
    { label: 'AI Card Generator', path: '/ai-card-generator', icon: Wand2 },
    { label: 'Animated Invitation Maker', path: '/invitation-maker', icon: PartyPopper },
  ]);
  const imageItems = visible([
    { label: 'Background Remover', path: '/background-remover', icon: Sparkles },
    { label: 'Image Compressor', path: '/image-compressor', icon: ImageDown },
    { label: 'Image Resizer', path: '/image-resizer', icon: Scaling },
    { label: 'JPG PNG WebP Converter', path: '/image-converter', icon: RefreshCcw },
    { label: 'HEIC to JPG Converter', path: '/heic-to-jpg', icon: FileImage },
  ]);
  // Plan 3B categories: AI Tools and Video Tools get their own menus;
  // an AI tool also stays in its home category (PDF/Image/Card) above.
  const aiItems = visible([
    { label: 'AI Summarizer', path: '/ai-summarizer', icon: Sparkles },
    { label: 'Chat with PDF', path: '/chat-with-pdf', icon: Sparkles },
    { label: 'AI Card Generator', path: '/ai-card-generator', icon: Wand2 },
    { label: 'Background Remover', path: '/background-remover', icon: Sparkles },
  ]);
  const videoItems = visible([
    { label: 'Video Compressor', path: '/compress-video', icon: Video },
  ]);
  const linkItems = visible([
    { label: 'QR Generator', path: '/qr-code-generator', icon: QrCode },
    { label: 'Blog', path: '/blog' },
    { label: 'About', path: '/about' },
  ]);

  const handleNav = (path: string) => {
    navigate(path);
    setMobileMenuOpen(false);
    setOpenMenu(null);
  };

  useEffect(() => {
    if (!openMenu) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpenMenu(null); };
    const onClick = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) setOpenMenu(null);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClick);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClick);
    };
  }, [openMenu]);

  const linkClass = (active: boolean) =>
    `flex items-center gap-1 whitespace-nowrap px-3 py-2 rounded-lg text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
      active ? 'text-blue-600 bg-blue-50/80 font-semibold' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/70'
    }`;

  const dropdown = (id: string, label: string, items: NavItem[]) => {
    const groupActive = items.some(item => item.path === currentPath);
    const open = openMenu === id;
    return (
      <div
        key={id}
        className="relative"
        onMouseEnter={() => setOpenMenu(id)}
        onMouseLeave={() => setOpenMenu(current => (current === id ? null : current))}
      >
        <button
          type="button"
          aria-haspopup="true"
          aria-expanded={open}
          onClick={() => setOpenMenu(id)}
          className={linkClass(groupActive)}
        >
          {label}
          <ChevronDown className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>
        {open && (
          <div className="absolute left-0 top-full z-50 w-60 pt-1" role="menu" aria-label={label}>
            <div className="rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
              {items.map(item => {
                const Icon = item.icon;
                const active = currentPath === item.path;
                return (
                  <button
                    key={item.path}
                    type="button"
                    role="menuitem"
                    onClick={() => handleNav(item.path)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                      active ? 'text-blue-600 bg-blue-50 font-semibold' : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {Icon && <Icon className="h-4 w-4 shrink-0 text-blue-600" />}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  };

  const menuItem = (item: NavItem) => {
    const Icon = item.icon;
    const active = currentPath === item.path;
    return (
      <button
        key={item.path}
        type="button"
        role="menuitem"
        onClick={() => handleNav(item.path)}
        className={`w-full flex items-center gap-2.5 px-2.5 py-[7px] rounded-lg text-left text-[13px] leading-tight font-medium whitespace-nowrap transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
          active ? 'text-blue-600 bg-blue-50 font-semibold' : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
        }`}
      >
        {Icon && <Icon className="h-4 w-4 shrink-0 text-blue-600" />}
        <span>{item.label}</span>
      </button>
    );
  };

  // Wide three-column panel so every PDF tool is visible at once,
  // with no scrolling and nothing running off the screen.
  const megaMenu = () => {
    const groupActive = pdfItems.some(item => item.path === currentPath);
    const open = openMenu === 'pdf';
    return (
      <div
        className="relative"
        onMouseEnter={() => setOpenMenu('pdf')}
        onMouseLeave={() => setOpenMenu(current => (current === 'pdf' ? null : current))}
      >
        <button
          type="button"
          aria-haspopup="true"
          aria-expanded={open}
          onClick={() => setOpenMenu('pdf')}
          className={linkClass(groupActive)}
        >
          PDF Tools
          <ChevronDown className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>
        {open && (
          <div
            className="absolute left-0 top-full z-50 w-[44rem] max-w-[calc(100vw-2rem)] pt-1"
            role="menu"
            aria-label="PDF Tools"
          >
            <div className="grid grid-cols-3 gap-x-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl shadow-slate-900/5">
              {pdfGroups.map(group => (
                <div key={group.heading} className="min-w-0">
                  <div className="px-2.5 pb-1.5 pt-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    {group.heading}
                  </div>
                  {group.items.map(menuItem)}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  const mobileSection = (heading: string, items: NavItem[]) => (
    <div key={heading}>
      <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 px-3 pt-3 pb-1">
        {heading}
      </div>
      {items.map(item => {
        const Icon = item.icon;
        const active = currentPath === item.path;
        return (
          <button
            key={item.path}
            type="button"
            onClick={() => handleNav(item.path)}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left text-sm font-medium ${
              active ? 'text-blue-600 bg-blue-50 font-semibold' : 'text-slate-700 hover:bg-slate-50'
            }`}
          >
            {Icon && <Icon className="h-4 w-4 text-blue-600" />}
            <span>{item.label}</span>
          </button>
        );
      })}
    </div>
  );

  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8 h-16">
        {/* Brand Logo */}
        <button
          type="button"
          onClick={() => handleNav('/')}
          className="group flex shrink-0 items-center gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-lg p-1"
          aria-label="ToolsCresta Home"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm shadow-blue-500/20 group-hover:bg-blue-700 transition">
            <svg
              className="h-5 w-5 fill-current"
              viewBox="0 0 24 24"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z" />
            </svg>
          </div>
          <span className="text-xl font-bold tracking-tight text-[#0F172A] font-sans">
            Tools<span className="text-blue-600">Cresta</span>
          </span>
        </button>

        {/* Desktop Navigation: grouped dropdowns, one clean row */}
        <nav ref={navRef} className="hidden xl:flex items-center gap-1" aria-label="Main Navigation">
          {megaMenu()}
          {dropdown('images', 'Image Tools', imageItems)}
          {dropdown('video', 'Video Tools', videoItems)}
          {dropdown('ai', 'AI Tools', aiItems)}
          {linkItems.slice(0, 1).map(item => (
            <button
              key={item.path}
              type="button"
              onClick={() => handleNav(item.path)}
              className={linkClass(currentPath === item.path)}
            >
              {item.label}
            </button>
          ))}
          {dropdown('cards', 'Card Maker', cardItems)}
          {linkItems.slice(1).map(item => (
            <button
              key={item.path}
              type="button"
              onClick={() => handleNav(item.path)}
              className={linkClass(currentPath === item.path)}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Public action controls */}
        <div className="hidden xl:flex shrink-0 items-center gap-3">
          <button
            type="button"
            onClick={() => handleNav('/')}
            className="flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-blue-700 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <span>Free Tools</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {/* Mobile menu button */}
        <div className="flex xl:hidden items-center gap-2">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            aria-expanded={mobileMenuOpen}
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </div>

      {/* Mobile menu: grouped sections, scrollable */}
      {mobileMenuOpen && (
        <div className="xl:hidden max-h-[calc(100vh-4rem)] overflow-y-auto border-b border-slate-200 bg-white px-4 pt-2 pb-6 shadow-lg">
          {pdfGroups.map(group => mobileSection(`PDF Tools — ${group.heading}`, group.items))}
          {mobileSection('Image Tools', imageItems)}
          {mobileSection('Video Tools', videoItems)}
          {mobileSection('AI Tools', aiItems)}
          {mobileSection('More Tools', linkItems.slice(0, 1))}
          {mobileSection('Card Maker', cardItems)}
          {mobileSection('Explore', linkItems.slice(1))}
        </div>
      )}
    </header>
  );
};
