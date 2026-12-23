import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  QrCode, Link as LinkIcon, Type, Wifi, Contact, Download, Copy, Check,
  RotateCcw, ShieldCheck, Palette, MessageCircle, Mail, Phone, MessageSquare,
  MapPin, CalendarPlus, Eye, EyeOff, ImagePlus, X, TriangleAlert
} from 'lucide-react';
import { SEOHead } from '../components/SEOHead';
import { AdSlot } from '../components/AdSlot';
import {
  buildWifiPayload, buildVCardPayload, validateUrl, validatePhone, validateEmail,
  buildWhatsAppPayload, buildEmailPayload, buildPhonePayload, buildSmsPayload,
  buildGeoPayload, parseCoordinates, buildEventPayload, formatICalendarDateTime,
  QR_BYTE_CAPACITY, payloadByteLength,
  type WifiPayload, type VCardPayload
} from '../utils/qr';
import {
  createQrMatrix, drawStyledQr, buildStyledQrSvg,
  type QrModuleShape, type QrEyeShape, type QrFrameStyle, type QrStyleOptions
} from '../utils/qrRender';

type QRContentType = 'url' | 'whatsapp' | 'wifi' | 'vcard' | 'email' | 'phone' | 'sms' | 'location' | 'event' | 'text';

const TYPE_TABS: Array<{ id: QRContentType; label: string; icon: React.ReactNode }> = [
  { id: 'url', label: 'Website URL', icon: <LinkIcon className="h-3.5 w-3.5" /> },
  { id: 'whatsapp', label: 'WhatsApp', icon: <MessageCircle className="h-3.5 w-3.5" /> },
  { id: 'wifi', label: 'Wi-Fi', icon: <Wifi className="h-3.5 w-3.5" /> },
  { id: 'vcard', label: 'vCard', icon: <Contact className="h-3.5 w-3.5" /> },
  { id: 'email', label: 'Email', icon: <Mail className="h-3.5 w-3.5" /> },
  { id: 'phone', label: 'Phone', icon: <Phone className="h-3.5 w-3.5" /> },
  { id: 'sms', label: 'SMS', icon: <MessageSquare className="h-3.5 w-3.5" /> },
  { id: 'location', label: 'Location', icon: <MapPin className="h-3.5 w-3.5" /> },
  { id: 'event', label: 'Event', icon: <CalendarPlus className="h-3.5 w-3.5" /> },
  { id: 'text', label: 'Text', icon: <Type className="h-3.5 w-3.5" /> }
];

const PALETTES: Array<{ name: string; fg: string; bg: string }> = [
  { name: 'Ink', fg: '#0F172A', bg: '#FFFFFF' },
  { name: 'ToolsCresta Blue', fg: '#1D4ED8', bg: '#FFFFFF' },
  { name: 'Forest', fg: '#14532D', bg: '#F0FDF4' },
  { name: 'Burgundy', fg: '#7F1D1D', bg: '#FFF7ED' },
  { name: 'Plum', fg: '#581C87', bg: '#FAF5FF' },
  { name: 'Charcoal on Cream', fg: '#292524', bg: '#FFFBEB' },
  { name: 'White on Ink', fg: '#FFFFFF', bg: '#0F172A' }
];

const inputCls = 'w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-1 focus:ring-blue-600';
const labelCls = 'block text-xs font-medium text-slate-700 mb-1';

function luminance(hex: string): number | null {
  const match = hex.trim().match(/^#?([0-9a-f]{6})$/i);
  if (!match) return null;
  const value = parseInt(match[1], 16);
  const [r, g, b] = [(value >> 16) & 255, (value >> 8) & 255, value & 255].map((channel) => {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export const QRGeneratorView: React.FC = () => {
  const [contentType, setContentType] = useState<QRContentType>('url');

  const [urlInput, setUrlInput] = useState('');
  const [textInput, setTextInput] = useState('');
  const [whatsapp, setWhatsapp] = useState({ phone: '', message: '' });
  const [emailData, setEmailData] = useState({ address: '', subject: '', body: '' });
  const [phoneInput, setPhoneInput] = useState('');
  const [smsData, setSmsData] = useState({ phone: '', message: '' });
  const [locationData, setLocationData] = useState({ coords: '', label: '' });
  const [eventData, setEventData] = useState({ title: '', start: '', end: '', location: '', description: '' });
  const [wifiData, setWifiData] = useState<WifiPayload>({ ssid: '', password: '', encryption: 'WPA', hidden: false });
  const [showWifiPassword, setShowWifiPassword] = useState(false);
  const [vcardData, setVcardData] = useState<VCardPayload>({
    firstName: '', lastName: '', organization: '', title: '', phone: '', email: '', website: ''
  });

  const [errorCorrection, setErrorCorrection] = useState<'L' | 'M' | 'Q' | 'H'>('M');
  const [fgColor, setFgColor] = useState('#0F172A');
  const [bgColor, setBgColor] = useState('#FFFFFF');
  const [margin, setMargin] = useState(2);
  const [moduleShape, setModuleShape] = useState<QrModuleShape>('square');
  const [eyeShape, setEyeShape] = useState<QrEyeShape>('square');
  const [frame, setFrame] = useState<QrFrameStyle>('none');
  const [frameText, setFrameText] = useState('SCAN ME');
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(null);
  const [logoName, setLogoName] = useState('');
  const [downloadSize, setDownloadSize] = useState<number>(1024);

  const [copied, setCopied] = useState(false);
  const [encodeError, setEncodeError] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const logoImgRef = useRef<HTMLImageElement | null>(null);
  const [logoReady, setLogoReady] = useState(0);

  // A centre logo covers modules, so force the strongest error correction.
  const effectiveEcc = logoDataUrl ? 'H' : errorCorrection;

  const { payload, validationError } = useMemo((): { payload: string; validationError: string | null } => {
    switch (contentType) {
      case 'url': {
        if (!urlInput.trim()) return { payload: '', validationError: 'Enter a website URL to create your QR code.' };
        const validated = validateUrl(urlInput);
        return validated.valid
          ? { payload: validated.formatted, validationError: null }
          : { payload: '', validationError: validated.error || 'That URL does not look valid.' };
      }
      case 'text':
        return textInput.trim()
          ? { payload: textInput.trim(), validationError: null }
          : { payload: '', validationError: 'Type some text to create your QR code.' };
      case 'whatsapp': {
        const check = validatePhone(whatsapp.phone);
        return check.valid
          ? { payload: buildWhatsAppPayload(whatsapp.phone, whatsapp.message), validationError: null }
          : { payload: '', validationError: check.error || 'Enter a valid WhatsApp number.' };
      }
      case 'email': {
        const check = validateEmail(emailData.address);
        return check.valid
          ? { payload: buildEmailPayload(emailData.address, emailData.subject, emailData.body), validationError: null }
          : { payload: '', validationError: check.error || 'Enter a valid email address.' };
      }
      case 'phone': {
        const check = validatePhone(phoneInput);
        return check.valid
          ? { payload: buildPhonePayload(phoneInput), validationError: null }
          : { payload: '', validationError: check.error || 'Enter a valid phone number.' };
      }
      case 'sms': {
        const check = validatePhone(smsData.phone);
        return check.valid
          ? { payload: buildSmsPayload(smsData.phone, smsData.message), validationError: null }
          : { payload: '', validationError: check.error || 'Enter a valid phone number.' };
      }
      case 'location': {
        if (!locationData.coords.trim()) {
          return { payload: '', validationError: 'Enter coordinates (latitude, longitude) or paste a Google Maps link.' };
        }
        const parsed = parseCoordinates(locationData.coords);
        if (!parsed) {
          return { payload: '', validationError: 'Could not read coordinates from that — use a form like 33.7294, 73.0931 or a Maps link containing @lat,lng.' };
        }
        return { payload: buildGeoPayload(String(parsed.lat), String(parsed.lng), locationData.label), validationError: null };
      }
      case 'event': {
        if (!eventData.title.trim()) return { payload: '', validationError: 'Give your event a title.' };
        if (!formatICalendarDateTime(eventData.start)) return { payload: '', validationError: 'Pick the event start date and time.' };
        if (eventData.end && eventData.end < eventData.start) {
          return { payload: '', validationError: 'The event end is before its start — check the dates.' };
        }
        return { payload: buildEventPayload(eventData), validationError: null };
      }
      case 'wifi': {
        if (!wifiData.ssid.trim()) return { payload: '', validationError: 'Enter the Wi-Fi network name (SSID).' };
        if (wifiData.encryption !== 'nopass' && !wifiData.password) {
          return { payload: '', validationError: 'Enter the Wi-Fi password, or choose "None (Open Network)".' };
        }
        return { payload: buildWifiPayload(wifiData), validationError: null };
      }
      case 'vcard': {
        if (!vcardData.firstName.trim() && !vcardData.lastName?.trim()) {
          return { payload: '', validationError: 'Enter at least a first or last name for the contact card.' };
        }
        if (vcardData.email?.trim() && !validateEmail(vcardData.email).valid) {
          return { payload: '', validationError: 'That contact email address does not look valid.' };
        }
        return { payload: buildVCardPayload(vcardData), validationError: null };
      }
      default:
        return { payload: '', validationError: null };
    }
  }, [contentType, urlInput, textInput, whatsapp, emailData, phoneInput, smsData, locationData, eventData, wifiData, vcardData]);

  const style: QrStyleOptions = useMemo(() => ({
    fgColor, bgColor, margin, moduleShape, eyeShape, frame, frameText,
    errorCorrectionLevel: effectiveEcc
  }), [fgColor, bgColor, margin, moduleShape, eyeShape, frame, frameText, effectiveEcc]);

  const byteLength = payload ? payloadByteLength(payload) : 0;
  const capacity = QR_BYTE_CAPACITY[effectiveEcc];
  const capacityWarning = payload && byteLength > capacity * 0.75
    ? `This content is ${byteLength} bytes — close to the ${capacity}-byte limit at error correction ${effectiveEcc}. The code will be dense; shorten the content or lower the error correction level for easier scanning.`
    : null;

  const contrastWarning = useMemo(() => {
    const fg = luminance(fgColor);
    const bg = luminance(bgColor);
    if (fg === null || bg === null) return null;
    const ratio = (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
    return ratio < 3
      ? 'These colours have low contrast — many scanners will struggle. Pick a much darker pattern colour than the background.'
      : null;
  }, [fgColor, bgColor]);

  const isValid = Boolean(payload) && !encodeError;

  useEffect(() => {
    if (!logoDataUrl) { logoImgRef.current = null; return; }
    const img = new Image();
    img.onload = () => { logoImgRef.current = img; setLogoReady((n) => n + 1); };
    img.src = logoDataUrl;
  }, [logoDataUrl]);

  useEffect(() => {
    setEncodeError(null);
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!payload) {
      const ctx = canvas.getContext('2d');
      if (ctx) { ctx.clearRect(0, 0, canvas.width, canvas.height); }
      return;
    }
    try {
      const matrix = createQrMatrix(payload, effectiveEcc);
      drawStyledQr(canvas, matrix, style, 320, logoImgRef.current);
    } catch {
      setEncodeError('This content is too large for a QR code at the selected error correction level. Shorten it or choose a lower level.');
    }
  }, [payload, style, effectiveEcc, logoReady]);

  const handleLogoUpload = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setLogoDataUrl(String(reader.result));
      setLogoName(file.name);
    };
    reader.readAsDataURL(file);
  };

  const downloadBlob = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadRaster = (format: 'png' | 'jpg') => {
    if (!isValid) return;
    try {
      const matrix = createQrMatrix(payload, effectiveEcc);
      const offscreen = document.createElement('canvas');
      drawStyledQr(offscreen, matrix, style, downloadSize, logoImgRef.current);
      offscreen.toBlob((blob) => {
        if (blob) downloadBlob(blob, `toolscresta-qr-${contentType}-${downloadSize}px.${format}`);
      }, format === 'png' ? 'image/png' : 'image/jpeg', 0.95);
    } catch {
      setEncodeError('This content is too large for a QR code at the selected error correction level.');
    }
  };

  const handleDownloadSvg = () => {
    if (!isValid) return;
    try {
      const matrix = createQrMatrix(payload, effectiveEcc);
      const svg = buildStyledQrSvg(matrix, style, logoDataUrl);
      downloadBlob(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }), `toolscresta-qr-${contentType}.svg`);
    } catch {
      setEncodeError('This content is too large for a QR code at the selected error correction level.');
    }
  };

  const handleCopyPayload = async () => {
    if (!payload) return;
    try {
      await navigator.clipboard.writeText(payload);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable; the payload is visible in the preview area hint.
    }
  };

  const handleReset = () => {
    setUrlInput(''); setTextInput('');
    setWhatsapp({ phone: '', message: '' });
    setEmailData({ address: '', subject: '', body: '' });
    setPhoneInput(''); setSmsData({ phone: '', message: '' });
    setLocationData({ coords: '', label: '' });
    setEventData({ title: '', start: '', end: '', location: '', description: '' });
    setWifiData({ ssid: '', password: '', encryption: 'WPA', hidden: false });
    setVcardData({ firstName: '', lastName: '', organization: '', title: '', phone: '', email: '', website: '' });
    setErrorCorrection('M'); setFgColor('#0F172A'); setBgColor('#FFFFFF');
    setMargin(2); setModuleShape('square'); setEyeShape('square');
    setFrame('none'); setFrameText('SCAN ME');
    setLogoDataUrl(null); setLogoName(''); setDownloadSize(1024);
  };

  const phoneHint = 'Include the country code, e.g. +92 315 1234567 or +1 555 000 1234.';

  return (
    <>
      <SEOHead
        title="Free QR Code Generator Online – WhatsApp, Wi-Fi & Logo | ToolsCresta"
        description="Free QR code generator for URLs, WhatsApp, Wi-Fi, vCards, email, phone, SMS, locations and events. Add a logo and frame, then download PNG, JPG or SVG — no sign-up."
        canonicalPath="/qr-code-generator"
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'SoftwareApplication',
          name: 'ToolsCresta Free QR Code Generator Online',
          applicationCategory: 'UtilityApplication',
          operatingSystem: 'Any',
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }
        }}
      />

      <div className="py-10 bg-[#F8FAFC]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 border border-blue-200/80 mb-3">
              <QrCode className="h-3.5 w-3.5" />
              <span>Client-Side Generation • No Server Transmission</span>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Free QR Code Generator Online
            </h1>
            <p className="mt-3 text-sm sm:text-base text-slate-600">
              Create QR codes for websites, WhatsApp chats, Wi-Fi, contact cards, email, calls,
              SMS, locations and calendar events. Style them with colours, shapes, a frame and
              your logo, then download PNG, JPG or vector SVG — free, with no sign-up.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/90 shadow-xs p-6 sm:p-8 space-y-6">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                  Select Data Type
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                  {TYPE_TABS.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setContentType(tab.id)}
                      className={`flex items-center justify-center gap-1.5 rounded-xl py-2.5 px-2 text-xs font-semibold transition ${
                        contentType === tab.id
                          ? 'bg-blue-600 text-white shadow-xs'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {tab.icon}
                      <span>{tab.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-4 pt-2">
                {contentType === 'url' && (
                  <div>
                    <label htmlFor="url-input" className={labelCls}>Target Website URL</label>
                    <input id="url-input" type="url" value={urlInput}
                      onChange={(e) => setUrlInput(e.target.value)}
                      placeholder="https://example.com" className={inputCls} />
                    <p className="mt-1.5 text-xs text-slate-500">
                      The URL is encoded locally in your browser. Our servers never connect to or crawl this address.
                    </p>
                  </div>
                )}

                {contentType === 'whatsapp' && (
                  <div className="space-y-3">
                    <div>
                      <label htmlFor="wa-phone" className={labelCls}>WhatsApp Number</label>
                      <input id="wa-phone" type="tel" value={whatsapp.phone}
                        onChange={(e) => setWhatsapp({ ...whatsapp, phone: e.target.value })}
                        placeholder="+92 315 1234567" className={inputCls} />
                      <p className="mt-1.5 text-xs text-slate-500">{phoneHint} Scanning opens a chat with this number.</p>
                    </div>
                    <div>
                      <label htmlFor="wa-message" className={labelCls}>Prefilled Message (optional)</label>
                      <textarea id="wa-message" rows={3} value={whatsapp.message}
                        onChange={(e) => setWhatsapp({ ...whatsapp, message: e.target.value })}
                        placeholder="Hello! I saw your QR code and would like to know more."
                        className={inputCls} />
                    </div>
                  </div>
                )}

                {contentType === 'email' && (
                  <div className="space-y-3">
                    <div>
                      <label htmlFor="email-address" className={labelCls}>Email Address</label>
                      <input id="email-address" type="email" value={emailData.address}
                        onChange={(e) => setEmailData({ ...emailData, address: e.target.value })}
                        placeholder="name@example.com" className={inputCls} />
                    </div>
                    <div>
                      <label htmlFor="email-subject" className={labelCls}>Subject (optional)</label>
                      <input id="email-subject" type="text" value={emailData.subject}
                        onChange={(e) => setEmailData({ ...emailData, subject: e.target.value })}
                        placeholder="Enquiry from your QR code" className={inputCls} />
                    </div>
                    <div>
                      <label htmlFor="email-body" className={labelCls}>Message (optional)</label>
                      <textarea id="email-body" rows={3} value={emailData.body}
                        onChange={(e) => setEmailData({ ...emailData, body: e.target.value })}
                        placeholder="Write the message that should be prefilled…"
                        className={inputCls} />
                    </div>
                  </div>
                )}

                {contentType === 'phone' && (
                  <div>
                    <label htmlFor="phone-input" className={labelCls}>Phone Number</label>
                    <input id="phone-input" type="tel" value={phoneInput}
                      onChange={(e) => setPhoneInput(e.target.value)}
                      placeholder="+1 555 000 1234" className={inputCls} />
                    <p className="mt-1.5 text-xs text-slate-500">{phoneHint} Scanning offers to call this number.</p>
                  </div>
                )}

                {contentType === 'sms' && (
                  <div className="space-y-3">
                    <div>
                      <label htmlFor="sms-phone" className={labelCls}>Phone Number</label>
                      <input id="sms-phone" type="tel" value={smsData.phone}
                        onChange={(e) => setSmsData({ ...smsData, phone: e.target.value })}
                        placeholder="+1 555 000 1234" className={inputCls} />
                      <p className="mt-1.5 text-xs text-slate-500">{phoneHint}</p>
                    </div>
                    <div>
                      <label htmlFor="sms-message" className={labelCls}>Message (optional)</label>
                      <textarea id="sms-message" rows={3} value={smsData.message}
                        onChange={(e) => setSmsData({ ...smsData, message: e.target.value })}
                        placeholder="Text that should be prefilled in the SMS…"
                        className={inputCls} />
                    </div>
                  </div>
                )}

                {contentType === 'location' && (
                  <div className="space-y-3">
                    <div>
                      <label htmlFor="location-coords" className={labelCls}>Coordinates or Google Maps Link</label>
                      <input id="location-coords" type="text" value={locationData.coords}
                        onChange={(e) => setLocationData({ ...locationData, coords: e.target.value })}
                        placeholder="33.7294, 73.0931 — or paste a Maps link"
                        className={inputCls} />
                      <p className="mt-1.5 text-xs text-slate-500">
                        Paste latitude, longitude, or a Google Maps link that contains @latitude,longitude.
                        Scanning opens the place in the phone's maps app.
                      </p>
                    </div>
                    <div>
                      <label htmlFor="location-label" className={labelCls}>Place Name (optional)</label>
                      <input id="location-label" type="text" value={locationData.label}
                        onChange={(e) => setLocationData({ ...locationData, label: e.target.value })}
                        placeholder="Our Shop" className={inputCls} />
                    </div>
                  </div>
                )}

                {contentType === 'event' && (
                  <div className="space-y-3">
                    <div>
                      <label htmlFor="event-title" className={labelCls}>Event Title</label>
                      <input id="event-title" type="text" value={eventData.title}
                        onChange={(e) => setEventData({ ...eventData, title: e.target.value })}
                        placeholder="Product Launch" className={inputCls} />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="event-start" className={labelCls}>Starts</label>
                        <input id="event-start" type="datetime-local" value={eventData.start}
                          onChange={(e) => setEventData({ ...eventData, start: e.target.value })}
                          className={inputCls} />
                      </div>
                      <div>
                        <label htmlFor="event-end" className={labelCls}>Ends (optional)</label>
                        <input id="event-end" type="datetime-local" value={eventData.end}
                          onChange={(e) => setEventData({ ...eventData, end: e.target.value })}
                          className={inputCls} />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="event-location" className={labelCls}>Location (optional)</label>
                      <input id="event-location" type="text" value={eventData.location}
                        onChange={(e) => setEventData({ ...eventData, location: e.target.value })}
                        placeholder="Venue or address" className={inputCls} />
                    </div>
                    <div>
                      <label htmlFor="event-description" className={labelCls}>Description (optional)</label>
                      <textarea id="event-description" rows={2} value={eventData.description}
                        onChange={(e) => setEventData({ ...eventData, description: e.target.value })}
                        placeholder="Anything guests should know…"
                        className={inputCls} />
                    </div>
                    <p className="text-xs text-slate-500">Scanning offers to add the event to the phone calendar.</p>
                  </div>
                )}

                {contentType === 'text' && (
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label htmlFor="text-input" className="block text-xs font-medium text-slate-700">Plain Text Message</label>
                      <span className="text-[11px] text-slate-400">{textInput.length} characters</span>
                    </div>
                    <textarea id="text-input" rows={4} value={textInput}
                      onChange={(e) => setTextInput(e.target.value)}
                      placeholder="Type or paste any text, notes, or instructions..."
                      className={inputCls} />
                  </div>
                )}

                {contentType === 'wifi' && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="wifi-ssid" className={labelCls}>Network Name (SSID)</label>
                        <input id="wifi-ssid" type="text" value={wifiData.ssid}
                          onChange={(e) => setWifiData({ ...wifiData, ssid: e.target.value })}
                          placeholder="e.g. Office_Guest" className={inputCls} />
                      </div>
                      <div>
                        <label htmlFor="wifi-enc" className={labelCls}>Security Type</label>
                        <select id="wifi-enc" value={wifiData.encryption}
                          onChange={(e) => setWifiData({ ...wifiData, encryption: e.target.value as WifiPayload['encryption'] })}
                          className={inputCls}>
                          <option value="WPA">WPA / WPA2 / WPA3</option>
                          <option value="WEP">WEP</option>
                          <option value="nopass">None (Open Network)</option>
                        </select>
                      </div>
                    </div>
                    {wifiData.encryption !== 'nopass' && (
                      <div>
                        <label htmlFor="wifi-pass" className={labelCls}>Wi-Fi Password</label>
                        <div className="relative">
                          <input id="wifi-pass" type={showWifiPassword ? 'text' : 'password'}
                            value={wifiData.password}
                            onChange={(e) => setWifiData({ ...wifiData, password: e.target.value })}
                            placeholder="Network Password" autoComplete="off"
                            className={`${inputCls} pr-11`} />
                          <button type="button" onClick={() => setShowWifiPassword((v) => !v)}
                            aria-label={showWifiPassword ? 'Hide Wi-Fi password' : 'Show Wi-Fi password'}
                            className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-slate-800">
                            {showWifiPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                      </div>
                    )}
                    <p className="flex items-start gap-1.5 text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                      <TriangleAlert className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                      <span>Anyone who scans this QR code can see the Wi-Fi password. Share it only with people you trust.</span>
                    </p>
                    <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-600 mt-2">
                      <input type="checkbox" checked={wifiData.hidden}
                        onChange={(e) => setWifiData({ ...wifiData, hidden: e.target.checked })}
                        className="rounded text-blue-600 focus:ring-blue-500" />
                      <span>Hidden SSID Network</span>
                    </label>
                  </div>
                )}

                {contentType === 'vcard' && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="vc-fn" className={labelCls}>First Name</label>
                        <input id="vc-fn" type="text" value={vcardData.firstName}
                          onChange={(e) => setVcardData({ ...vcardData, firstName: e.target.value })}
                          placeholder="First Name" className={inputCls} />
                      </div>
                      <div>
                        <label htmlFor="vc-ln" className={labelCls}>Last Name</label>
                        <input id="vc-ln" type="text" value={vcardData.lastName}
                          onChange={(e) => setVcardData({ ...vcardData, lastName: e.target.value })}
                          placeholder="Last Name" className={inputCls} />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="vc-org" className={labelCls}>Organization</label>
                        <input id="vc-org" type="text" value={vcardData.organization}
                          onChange={(e) => setVcardData({ ...vcardData, organization: e.target.value })}
                          placeholder="Company or Studio" className={inputCls} />
                      </div>
                      <div>
                        <label htmlFor="vc-title" className={labelCls}>Job Title</label>
                        <input id="vc-title" type="text" value={vcardData.title}
                          onChange={(e) => setVcardData({ ...vcardData, title: e.target.value })}
                          placeholder="Title or Position" className={inputCls} />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="vc-phone" className={labelCls}>Phone Number</label>
                        <input id="vc-phone" type="tel" value={vcardData.phone}
                          onChange={(e) => setVcardData({ ...vcardData, phone: e.target.value })}
                          placeholder="+1 (555) 000-0000" className={inputCls} />
                      </div>
                      <div>
                        <label htmlFor="vc-email" className={labelCls}>Email Address</label>
                        <input id="vc-email" type="email" value={vcardData.email}
                          onChange={(e) => setVcardData({ ...vcardData, email: e.target.value })}
                          placeholder="name@example.com" className={inputCls} />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="vc-website" className={labelCls}>Website (optional)</label>
                      <p className="flex items-start gap-1.5 text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 mb-3">
                        <TriangleAlert className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                        <span>Anyone who scans this QR code can see these contact details. Share it only with people you trust.</span>
                      </p>
                      <input id="vc-website" type="url" value={vcardData.website}
                        onChange={(e) => setVcardData({ ...vcardData, website: e.target.value })}
                        placeholder="https://example.com" className={inputCls} />
                    </div>
                  </div>
                )}

                {validationError && (
                  <p role="status" className="flex items-start gap-1.5 text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                    <TriangleAlert className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                    <span>{validationError}</span>
                  </p>
                )}
              </div>

              {/* Design controls */}
              <div className="border-t border-slate-200/80 pt-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                    <Palette className="h-4 w-4 text-blue-600" />
                    <span>Design &amp; Styling</span>
                  </h2>
                  <button type="button" onClick={handleReset}
                    className="text-xs text-slate-400 hover:text-slate-600 flex items-center gap-1">
                    <RotateCcw className="h-3 w-3" />
                    <span>Reset Defaults</span>
                  </button>
                </div>

                <div>
                  <span className={labelCls}>Colour Palette</span>
                  <div className="flex flex-wrap gap-2">
                    {PALETTES.map((palette) => (
                      <button key={palette.name} type="button" title={palette.name}
                        aria-label={`Use ${palette.name} palette`}
                        onClick={() => { setFgColor(palette.fg); setBgColor(palette.bg); }}
                        className={`flex items-center gap-1 rounded-full border px-2 py-1 text-[11px] font-medium transition ${
                          fgColor === palette.fg && bgColor === palette.bg
                            ? 'border-blue-600 text-blue-700 bg-blue-50'
                            : 'border-slate-300 text-slate-600 hover:bg-slate-50'
                        }`}>
                        <span className="h-3.5 w-3.5 rounded-full border border-slate-300" style={{ backgroundColor: palette.fg }} />
                        <span className="h-3.5 w-3.5 rounded-full border border-slate-300 -ml-2" style={{ backgroundColor: palette.bg }} />
                        <span>{palette.name}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="fg-color" className={labelCls}>QR Pattern Colour</label>
                    <div className="flex items-center gap-2">
                      <input id="fg-color" type="color" value={fgColor}
                        onChange={(e) => setFgColor(e.target.value)}
                        className="h-9 w-12 rounded-lg border border-slate-300 cursor-pointer p-0.5 bg-white" />
                      <input type="text" value={fgColor} aria-label="QR pattern colour hex"
                        onChange={(e) => setFgColor(e.target.value)}
                        className="w-24 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono uppercase text-slate-800" />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="bg-color" className={labelCls}>Background Colour</label>
                    <div className="flex items-center gap-2">
                      <input id="bg-color" type="color" value={bgColor}
                        onChange={(e) => setBgColor(e.target.value)}
                        className="h-9 w-12 rounded-lg border border-slate-300 cursor-pointer p-0.5 bg-white" />
                      <input type="text" value={bgColor} aria-label="Background colour hex"
                        onChange={(e) => setBgColor(e.target.value)}
                        className="w-24 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono uppercase text-slate-800" />
                    </div>
                  </div>
                </div>
                {contrastWarning && (
                  <p role="alert" className="flex items-start gap-1.5 text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                    <TriangleAlert className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                    <span>{contrastWarning}</span>
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label htmlFor="module-shape" className={labelCls}>Module Shape</label>
                    <select id="module-shape" value={moduleShape}
                      onChange={(e) => setModuleShape(e.target.value as QrModuleShape)}
                      className={inputCls}>
                      <option value="square">Square</option>
                      <option value="rounded">Rounded</option>
                      <option value="dots">Dots</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="eye-shape" className={labelCls}>Corner (Eye) Shape</label>
                    <select id="eye-shape" value={eyeShape}
                      onChange={(e) => setEyeShape(e.target.value as QrEyeShape)}
                      className={inputCls}>
                      <option value="square">Square</option>
                      <option value="rounded">Rounded</option>
                      <option value="circle">Circle</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="frame-style" className={labelCls}>Frame</label>
                    <select id="frame-style" value={frame}
                      onChange={(e) => setFrame(e.target.value as QrFrameStyle)}
                      className={inputCls}>
                      <option value="none">No frame</option>
                      <option value="scan-me">“Scan me” label frame</option>
                      <option value="rounded-border">Rounded border</option>
                    </select>
                  </div>
                </div>

                {frame === 'scan-me' && (
                  <div>
                    <label htmlFor="frame-text" className={labelCls}>Frame Label</label>
                    <input id="frame-text" type="text" value={frameText} maxLength={24}
                      onChange={(e) => setFrameText(e.target.value)}
                      placeholder="SCAN ME" className={inputCls} />
                  </div>
                )}

                <div>
                  <span className={labelCls}>Centre Logo (optional)</span>
                  {logoDataUrl ? (
                    <div className="flex items-center gap-3 rounded-xl border border-slate-300 px-3 py-2">
                      <img src={logoDataUrl} alt="Uploaded logo preview" className="h-9 w-9 object-contain rounded" />
                      <span className="text-xs text-slate-600 truncate flex-1">{logoName || 'Logo image'}</span>
                      <button type="button" onClick={() => { setLogoDataUrl(null); setLogoName(''); }}
                        aria-label="Remove logo"
                        className="text-slate-400 hover:text-red-600">
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <label className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 px-3 py-3 text-xs font-medium text-slate-600 cursor-pointer hover:bg-slate-50">
                      <ImagePlus className="h-4 w-4 text-blue-600" />
                      <span>Upload a logo (PNG or JPG)</span>
                      <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden"
                        onChange={(e) => handleLogoUpload(e.target.files?.[0])} />
                    </label>
                  )}
                  <p className="mt-1.5 text-xs text-slate-500">
                    With a logo, error correction is automatically set to Level H (30%) so the code stays scannable.
                    The logo never leaves your device.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div>
                    <label htmlFor="ecc-select" className={labelCls}>Error Correction Level</label>
                    <select id="ecc-select" value={effectiveEcc} disabled={Boolean(logoDataUrl)}
                      onChange={(e) => setErrorCorrection(e.target.value as 'L' | 'M' | 'Q' | 'H')}
                      className={`${inputCls} disabled:bg-slate-100 disabled:text-slate-500`}>
                      <option value="L">Level L (7% recovery — most capacity)</option>
                      <option value="M">Level M (15% recovery — recommended)</option>
                      <option value="Q">Level Q (25% recovery — high reliability)</option>
                      <option value="H">Level H (30% recovery — maximum, for logos)</option>
                    </select>
                    {logoDataUrl && (
                      <p className="mt-1 text-[11px] text-slate-500">Locked to Level H while a logo is added.</p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="margin-range" className={labelCls}>Quiet Zone (Margin): {margin} modules</label>
                    <input id="margin-range" type="range" min={0} max={5} step={1} value={margin}
                      onChange={(e) => setMargin(parseInt(e.target.value, 10))}
                      className="w-full accent-blue-600 mt-2" />
                  </div>
                </div>
              </div>
            </div>

            {/* Preview & downloads. Extra bottom padding on small screens so
                the floating "Ask ToolsCresta" button never covers downloads. */}
            <div className="lg:col-span-5 space-y-6 pb-20 lg:pb-0">
              <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-6 sm:p-8 flex flex-col items-center text-center">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-4">Live Preview</span>

                <div className="relative rounded-2xl p-4 border border-slate-200 bg-slate-50/50 flex items-center justify-center min-h-[352px] w-full">
                  <canvas ref={canvasRef} width={320} height={320}
                    className={`rounded-lg w-[320px] max-w-full h-auto ${isValid ? '' : 'hidden'}`} />
                  {!isValid && (
                    <div className="flex flex-col items-center gap-2 text-slate-400 px-6">
                      <QrCode className="h-14 w-14" />
                      <p className="text-xs font-medium text-slate-500">
                        {validationError || 'Fill in the form and your QR code will appear here.'}
                      </p>
                    </div>
                  )}
                </div>

                {encodeError && <p role="alert" className="mt-3 text-xs text-red-600 font-medium">{encodeError}</p>}
                {capacityWarning && !encodeError && (
                  <p className="mt-3 flex items-start gap-1.5 text-left text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                    <TriangleAlert className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                    <span>{capacityWarning}</span>
                  </p>
                )}
                {payload && (
                  <p className="mt-3 text-[11px] text-slate-400">
                    Encoded content: {byteLength} bytes • Error correction {effectiveEcc}
                  </p>
                )}

                <div className="w-full mt-6 text-left">
                  <label htmlFor="png-res-select" className={labelCls}>Export Size (PNG / JPG width)</label>
                  <select id="png-res-select" value={downloadSize}
                    onChange={(e) => setDownloadSize(parseInt(e.target.value, 10))}
                    className={inputCls}>
                    <option value={512}>512 px (Standard Web)</option>
                    <option value={1024}>1024 px (High Resolution Print)</option>
                    <option value={2048}>2048 px (Ultra HD Banner)</option>
                  </select>
                </div>

                <div className="w-full grid grid-cols-3 gap-2 sm:gap-3 mt-4">
                  <button type="button" disabled={!isValid} onClick={() => handleDownloadRaster('png')}
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-xs hover:bg-blue-700 transition disabled:bg-slate-300 disabled:cursor-not-allowed">
                    <Download className="h-4 w-4" />
                    <span>PNG</span>
                  </button>
                  <button type="button" disabled={!isValid} onClick={() => handleDownloadRaster('jpg')}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 transition disabled:text-slate-300 disabled:cursor-not-allowed">
                    <Download className="h-4 w-4 text-slate-500" />
                    <span>JPG</span>
                  </button>
                  <button type="button" disabled={!isValid} onClick={handleDownloadSvg}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 transition disabled:text-slate-300 disabled:cursor-not-allowed">
                    <Download className="h-4 w-4 text-slate-500" />
                    <span>SVG</span>
                  </button>
                </div>
                {!isValid && (
                  <p className="mt-2 text-[11px] text-slate-400">Downloads unlock once the form is complete and valid.</p>
                )}

                <button type="button" disabled={!payload} onClick={handleCopyPayload}
                  className="mt-3 inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-800 disabled:text-slate-300 disabled:cursor-not-allowed">
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      <span className="text-emerald-600 font-medium">Copied encoded content!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy Encoded Content</span>
                    </>
                  )}
                </button>
              </div>

              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-900 flex items-start gap-3">
                <ShieldCheck className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Pure Client-Side Generation</p>
                  <p className="mt-0.5 text-emerald-800">
                    Your QR content — including Wi-Fi passwords and your logo — is processed entirely in your
                    browser. It is never logged or sent across any network.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-12">
            <AdSlot slotId="qr-page-bottom" format="horizontal" />
          </div>

          {/* SEO guide & FAQ (matches the static route copy/FAQ) */}
          <div className="mt-16 bg-white rounded-2xl border border-slate-200/90 p-8 sm:p-12 space-y-8">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">
                How to Create a QR Code for Free
              </h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                This free QR code generator creates static QR codes in your browser — no account and no sign-up.
                Choose a type above: a website URL, a WhatsApp chat with a prefilled message, Wi-Fi access,
                a vCard contact, an email, a phone call, an SMS, a map location, a calendar event or plain text.
                Style the code with colours, module and corner shapes, a “Scan me” frame and your own logo,
                then download it as PNG, JPG or vector SVG. Static codes never expire and have no scan limits,
                but the content inside cannot be changed after printing, so test the code with your phone first.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-slate-100">
              <div>
                <h3 className="font-semibold text-slate-900 text-sm">WhatsApp, Wi-Fi &amp; Contact QR Codes</h3>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  A WhatsApp QR opens a chat with your number and can prefill the first message — ideal for shop
                  counters and packaging. A Wi-Fi QR lets guests join your network without typing the password.
                  A vCard QR saves your name, phone, email and website to the scanner's contacts in one tap.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-slate-900 text-sm">Logos, Frames &amp; Error Correction</h3>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  QR codes use Reed-Solomon error correction, so part of the pattern can be covered by a logo and
                  still scan. This generator automatically switches to Level H (30% recovery) when you add a logo.
                  Keep strong contrast between the pattern and background colours, and keep the quiet-zone margin
                  so scanners can find the code edges.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-slate-900 text-sm">PNG, JPG or SVG?</h3>
                <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                  PNG is best for screens and documents, JPG gives a smaller file for sharing, and vector SVG scales
                  infinitely for posters, signage and professional print. Download at 1024 px or larger for print,
                  and always test the printed code at its final size before using it publicly.
                </p>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 space-y-4">
              <h3 className="font-semibold text-slate-900">Frequently Asked Questions</h3>
              {[
                ['Is the QR Code Generator free?', 'Yes. Every QR type, styling option and download format here is free, with no sign-up and no watermark.'],
                ['What can I put in a QR code?', 'A website URL, a WhatsApp chat, Wi-Fi details, a vCard contact, an email, a phone number, an SMS, a map location, a calendar event or plain text.'],
                ['Can I add my logo to a QR code?', 'Yes. Upload a PNG or JPG logo and it is placed in the centre on a padded plate. Error correction automatically switches to Level H so the code remains scannable.'],
                ['Does a ToolsCresta QR code expire?', 'No. The code is static — your content is encoded directly in the pattern with no redirect tracker, so it never expires and has no scan limit. A website URL inside it can still stop working if that destination goes offline.'],
                ['Should I test a QR code before printing it?', 'Yes. Scan the downloaded code with your phone, and test again at the printed size, before using it publicly.']
              ].map(([q, a]) => (
                <div key={q}>
                  <h4 className="text-sm font-semibold text-slate-800">{q}</h4>
                  <p className="mt-0.5 text-xs text-slate-500 leading-relaxed">{a}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
