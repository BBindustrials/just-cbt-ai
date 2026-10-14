/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  chargeIdCardCredits,
  compressHeadshot,
  generateQrDataUrl,
  loadImageFromDataUrl,
  loadImageFromFile,
  logIdCardGeneration,
  uploadStudentPhoto,
} from '../../services/idcards/idCardService';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

// ============================================
// THEMES
// ============================================
type ThemeKey =
  | 'deep-blue' | 'midnight' | 'emerald'
  | 'ivory' | 'cloud' | 'warm-sand';

interface Theme {
  key: ThemeKey;
  label: string;
  bgFrom: string;
  bgTo: string;
  text: string;
  textMuted: string;
  accent: string;
  headerBg: string;
  footerBg: string;
  watermark: string;
  qrBoxBg: string;
  photoBorder: string;
  isDark: boolean;
}

const THEMES: Record<ThemeKey, Theme> = {
  'deep-blue': {
    key: 'deep-blue', label: 'Deep Blue',
    bgFrom: '#1e3a8a', bgTo: '#1e40af',
    text: '#ffffff', textMuted: 'rgba(255,255,255,0.85)',
    accent: 'rgba(255,255,255,0.22)', headerBg: 'rgba(255,255,255,0.08)',
    footerBg: 'rgba(0,0,0,0.28)', watermark: 'rgba(255,255,255,0.10)',
    qrBoxBg: '#ffffff', photoBorder: 'rgba(255,255,255,0.9)', isDark: true,
  },
  midnight: {
    key: 'midnight', label: 'Midnight',
    bgFrom: '#0f172a', bgTo: '#1e293b',
    text: '#ffffff', textMuted: 'rgba(255,255,255,0.80)',
    accent: 'rgba(56,189,248,0.35)', headerBg: 'rgba(255,255,255,0.05)',
    footerBg: 'rgba(0,0,0,0.35)', watermark: 'rgba(255,255,255,0.09)',
    qrBoxBg: '#ffffff', photoBorder: 'rgba(56,189,248,0.9)', isDark: true,
  },
  emerald: {
    key: 'emerald', label: 'Emerald',
    bgFrom: '#064e3b', bgTo: '#065f46',
    text: '#ffffff', textMuted: 'rgba(255,255,255,0.85)',
    accent: 'rgba(167,243,208,0.35)', headerBg: 'rgba(255,255,255,0.07)',
    footerBg: 'rgba(0,0,0,0.30)', watermark: 'rgba(255,255,255,0.10)',
    qrBoxBg: '#ffffff', photoBorder: 'rgba(167,243,208,0.9)', isDark: true,
  },
  ivory: {
    key: 'ivory', label: 'Ivory',
    bgFrom: '#fffdf5', bgTo: '#fef3c7',
    text: '#172554', textMuted: 'rgba(23,37,84,0.78)',
    accent: 'rgba(30,58,138,0.22)', headerBg: 'rgba(30,58,138,0.08)',
    footerBg: 'rgba(30,58,138,0.14)', watermark: 'rgba(30,58,138,0.11)',
    qrBoxBg: '#ffffff', photoBorder: 'rgba(30,58,138,0.4)', isDark: false,
  },
  cloud: {
    key: 'cloud', label: 'Cloud',
    bgFrom: '#ffffff', bgTo: '#eff6ff',
    text: '#0f172a', textMuted: 'rgba(15,23,42,0.75)',
    accent: 'rgba(30,58,138,0.20)', headerBg: 'rgba(30,58,138,0.06)',
    footerBg: 'rgba(30,58,138,0.10)', watermark: 'rgba(30,58,138,0.09)',
    qrBoxBg: '#ffffff', photoBorder: 'rgba(30,58,138,0.35)', isDark: false,
  },
  'warm-sand': {
    key: 'warm-sand', label: 'Warm Sand',
    bgFrom: '#fef3c7', bgTo: '#fde68a',
    text: '#3b1f06', textMuted: 'rgba(59,31,6,0.78)',
    accent: 'rgba(120,53,15,0.22)', headerBg: 'rgba(120,53,15,0.08)',
    footerBg: 'rgba(120,53,15,0.14)', watermark: 'rgba(120,53,15,0.11)',
    qrBoxBg: '#ffffff', photoBorder: 'rgba(120,53,15,0.4)', isDark: false,
  },
};

// ============================================
// PROPS
// ============================================
interface StudentLite {
  id: string;
  student_id: string;
  first_name: string;
  last_name: string;
  email: string;
  class_id: string | null;
  class_name?: string;
  department_name?: string;
  level_name?: string;
  photo_url?: string | null;
}

interface Props {
  institutionId: string;
  institutionName: string;
  institutionAbbreviation?: string;
  motto?: string;
  address?: string;
  phone?: string;
  email?: string;
  logoUrl?: string | null;
  students: StudentLite[];
  creditBalance: number;
  sessionId: string | null;
  initialTheme?: ThemeKey;
  onToast: (type: 'success' | 'error' | 'info' | 'warning', msg: string) => void;
  onCreditsChanged: () => Promise<void> | void;
  onThemeChanged?: (theme: ThemeKey) => void;
}

const CREDITS_PER_CARD = 5;
const SNAPSHOT_SCALE = 2.5;

// ============================================
// COMPONENT
// ============================================
export function StudentIdCards({
  institutionId,
  institutionName,
  institutionAbbreviation,
  motto,
  address,
  phone,
  email,
  logoUrl,
  students,
  creditBalance,
  sessionId,
  initialTheme,
  onToast,
  onCreditsChanged,
  onThemeChanged,
}: Props) {
  const [search, setSearch] = useState('');
  const [filterClass, setFilterClass] = useState<string>('all');
  const [onlyMissingPhoto, setOnlyMissingPhoto] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const [themeKey, setThemeKey] = useState<ThemeKey>(initialTheme || 'deep-blue');
  const [includeBack, setIncludeBack] = useState(true);

  const [captureStudentId, setCaptureStudentId] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [progressLabel, setProgressLabel] = useState('');

  // QR cache (student_id → data URL)
  const [qrCache, setQrCache] = useState<Record<string, string>>({});
  // Rendered card image cache (key = `${studentId}|${themeKey}|f|b` → data URL)
  const renderCacheRef = useRef<Map<string, string>>(new Map());

  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const theme = THEMES[themeKey];

  // ----- Sync theme from parent -----
  useEffect(() => {
    if (initialTheme && initialTheme !== themeKey) {
      setThemeKey(initialTheme);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTheme]);

  // ----- Load theme on mount if parent didn't pass it -----
  useEffect(() => {
    if (initialTheme) return; // parent already gave it to us
    (async () => {
      try {
        const { supabase } = await import('../../services/supabase/supabaseClient');
        const { data, error } = await supabase
          .from('school_settings')
          .select('id_card_theme')
          .eq('institution_id', institutionId)
          .maybeSingle();
        if (!error && data?.id_card_theme) {
          setThemeKey(data.id_card_theme as ThemeKey);
        }
      } catch {
        /* ignore */
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [institutionId]);

  const watermarkText = useMemo(() => {
    const abbr = (institutionAbbreviation || '').trim();
    if (abbr) return abbr.toUpperCase();
    const first = (institutionName || 'SCHOOL').split(/\s+/)[0] || 'SCHOOL';
    return first.toUpperCase();
  }, [institutionAbbreviation, institutionName]);

  const classes = useMemo(() => {
    const map = new Map<string, string>();
    students.forEach((s) => {
      if (s.class_id && s.class_name) map.set(s.class_id, s.class_name);
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [students]);

  const filtered = useMemo(() => {
    let list = students.slice();
    if (filterClass !== 'all') list = list.filter((s) => s.class_id === filterClass);
    if (onlyMissingPhoto) list = list.filter((s) => !s.photo_url);
    if (search.trim()) {
      const t = search.toLowerCase();
      list = list.filter(
        (s) =>
          s.first_name.toLowerCase().includes(t) ||
          s.last_name.toLowerCase().includes(t) ||
          s.student_id.toLowerCase().includes(t)
      );
    }
    return list;
  }, [students, filterClass, onlyMissingPhoto, search]);

  const totalCost = selected.size * CREDITS_PER_CARD;
  const canAfford = creditBalance >= totalCost;

  // ----- Preload QR (parallel, chunked) -----
  useEffect(() => {
    let cancelled = false;

    const ensureQr = async (studentIds: string[]) => {
      const missing = studentIds.filter((id) => !qrCache[id]);
      if (missing.length === 0) return;

      const CONCURRENCY = 5;
      for (let i = 0; i < missing.length; i += CONCURRENCY) {
        if (cancelled) return;
        const chunk = missing.slice(i, i + CONCURRENCY);
        const results = await Promise.all(
          chunk.map(async (id) => ({ id, dataUrl: await generateQrDataUrl(id) }))
        );
        if (cancelled) return;
        setQrCache((prev) => {
          const next = { ...prev };
          results.forEach((r) => { next[r.id] = r.dataUrl; });
          return next;
        });
      }
    };

    const prioritized = [
      ...Array.from(selected),
      ...filtered.slice(0, 40).map((s) => s.id),
    ];
    const unique = Array.from(new Set(prioritized)).slice(0, 60);
    ensureQr(unique);

    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtered.length, selected.size]);

  // ----- Selection -----
  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };
  const toggleSelectAllFiltered = () => {
    const allSelected = filtered.every((s) => selected.has(s.id));
    setSelected((prev) => {
      const next = new Set(prev);
      if (allSelected) filtered.forEach((s) => next.delete(s.id));
      else filtered.forEach((s) => next.add(s.id));
      return next;
    });
  };
  const clearSelection = () => setSelected(new Set());

  // ----- Camera -----
  const openCamera = async (studentId: string) => {
    setCaptureStudentId(studentId);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 640 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
    } catch (e: any) {
      onToast('error', e.message || 'Could not access camera');
      closeCamera();
    }
  };

  const closeCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCaptureStudentId(null);
  };

  const invalidateStudentCache = (studentId: string) => {
    Array.from(renderCacheRef.current.keys()).forEach((k) => {
      if (k.startsWith(`${studentId}|`)) renderCacheRef.current.delete(k);
    });
  };

  const takeSnapshot = async () => {
    if (!videoRef.current || !captureStudentId) return;
    setProcessing(true);
    try {
      const video = videoRef.current;
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      canvas.getContext('2d')!.drawImage(video, 0, 0);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.95);
      const img = await loadImageFromDataUrl(dataUrl);
      const { blob } = await compressHeadshot(img);
      await uploadStudentPhoto({ institutionId, studentId: captureStudentId, blob });
      invalidateStudentCache(captureStudentId);
      onToast('success', '✅ Photo saved');
      closeCamera();
      await onCreditsChanged();
    } catch (e: any) {
      onToast('error', e.message || 'Failed to save photo');
    } finally {
      setProcessing(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !captureStudentId) return;
    if (!file.type.startsWith('image/')) { onToast('error', 'Please choose an image'); return; }
    setProcessing(true);
    try {
      const img = await loadImageFromFile(file);
      const { blob } = await compressHeadshot(img);
      await uploadStudentPhoto({ institutionId, studentId: captureStudentId, blob });
      invalidateStudentCache(captureStudentId);
      onToast('success', '✅ Photo saved');
      closeCamera();
      await onCreditsChanged();
    } catch (err: any) {
      onToast('error', err.message || 'Failed to process image');
    } finally {
      setProcessing(false);
    }
  };

  // ----- Theme change (non-blocking, always persists) -----
  const handleThemeChange = async (key: ThemeKey) => {
    setThemeKey(key);
    onThemeChanged?.(key);

    try {
      const { supabase } = await import('../../services/supabase/supabaseClient');
      const { error } = await supabase
        .from('school_settings')
        .update({ id_card_theme: key })
        .eq('institution_id', institutionId);

      if (error) {
        console.warn('Theme save failed:', error.message);
      }
    } catch (err) {
      console.warn('Theme save error:', err);
    }
  };

  // ----- Generate -----
  const handleGenerateSelected = async () => {
    if (selected.size === 0) { onToast('info', 'Select at least one student'); return; }

    const missingPhoto = Array.from(selected)
      .map((id) => students.find((s) => s.id === id))
      .filter((s): s is StudentLite => !!s && !s.photo_url);

    if (missingPhoto.length > 0) {
      const proceed = confirm(
        `${missingPhoto.length} of the selected student(s) have no photo yet. ` +
        `Their cards will be generated with a placeholder. Continue?`
      );
      if (!proceed) return;
    }

    const cost = selected.size * CREDITS_PER_CARD;
    if (creditBalance < cost) {
      onToast('error', `You need ${cost - creditBalance} more credits to generate these ID cards.`);
      return;
    }

    const ok = confirm(
      `This will use ${cost} credits for ${selected.size} student(s).\n\n` +
      `Current balance: ${creditBalance} credits.\n` +
      `New balance will be: ${creditBalance - cost} credits.\n` +
      `${includeBack ? '\nBack of card will also be included.' : ''}\nContinue?`
    );
    if (!ok) return;

    setGenerating(true);
    setProgressLabel('Charging credits…');

    try {
      await chargeIdCardCredits({ institutionId, count: selected.size });
      await logIdCardGeneration({
        institutionId,
        studentIds: Array.from(selected),
        sessionId,
      });
      setProgressLabel('Rendering cards…');
      await buildAndDownloadPdf(Array.from(selected));
      onToast('success', `✅ Generated ${selected.size} ID card(s)`);
      clearSelection();
      await onCreditsChanged();
    } catch (e: any) {
      onToast('error', e.message || 'Failed to generate ID cards');
    } finally {
      setGenerating(false);
      setProgressLabel('');
    }
  };

  // ----- Snapshot with caching -----
  const snapshotCard = async (el: HTMLDivElement, cacheKey: string): Promise<string> => {
    const cached = renderCacheRef.current.get(cacheKey);
    if (cached) return cached;

    const host = document.createElement('div');
    host.style.position = 'fixed';
    host.style.left = '-10000px';
    host.style.top = '0';
    host.style.width = '800px';
    host.style.background = 'transparent';
    document.body.appendChild(host);
    host.appendChild(el);

    try {
      const canvas = await html2canvas(el, {
        backgroundColor: null,
        scale: SNAPSHOT_SCALE,
        useCORS: true,
        logging: false,
        imageTimeout: 0,
      });
      const dataUrl = canvas.toDataURL('image/png');
      renderCacheRef.current.set(cacheKey, dataUrl);
      return dataUrl;
    } finally {
      document.body.removeChild(host);
    }
  };

  // ----- PDF -----
  const buildAndDownloadPdf = async (studentIds: string[]) => {
    const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
    const cardW = 85;
    const cardH = 54;
    const gapX = 8;
    const gapY = 8;
    const marginX = (210 - cardW * 2 - gapX) / 2;
    const marginY = 15;
    const slotsPerPage = 6;
    let slot = 0;

    const pushToPdf = (dataUrl: string) => {
      if (slot > 0 && slot % slotsPerPage === 0) pdf.addPage();
      const col = slot % 2;
      const row = Math.floor((slot % slotsPerPage) / 2);
      const x = marginX + col * (cardW + gapX);
      const y = marginY + row * (cardH + gapY);
      pdf.addImage(dataUrl, 'PNG', x, y, cardW, cardH, undefined, 'FAST');
      slot++;
    };

    const totalSnapshots = studentIds.length * (includeBack ? 2 : 1);
    let done = 0;

    for (const sid of studentIds) {
      const s = students.find((x) => x.id === sid);
      if (!s) continue;

      // FRONT
      const frontKey = `${s.id}|${themeKey}|f|${includeBack ? 'b' : 'f'}`;
      let frontUrl = renderCacheRef.current.get(frontKey);
      if (!frontUrl) {
        const frontEl = await renderFrontCard(s);
        frontUrl = await snapshotCard(frontEl, frontKey);
      }
      pushToPdf(frontUrl);
      done++;
      setProgressLabel(`Rendering cards… (${done}/${totalSnapshots})`);

      // BACK
      if (includeBack) {
        const backKey = `${s.id}|${themeKey}|b|${includeBack ? 'b' : 'f'}`;
        let backUrl = renderCacheRef.current.get(backKey);
        if (!backUrl) {
          const backEl = await renderBackCard(s);
          backUrl = await snapshotCard(backEl, backKey);
        }
        pushToPdf(backUrl);
        done++;
        setProgressLabel(`Rendering cards… (${done}/${totalSnapshots})`);
      }
    }

    let filename: string;
    if (studentIds.length === 1) {
      const s = students.find((x) => x.id === studentIds[0])!;
      const cls = (s.class_name || s.department_name || s.level_name || 'Card').replace(/\s+/g, '');
      filename = `${s.first_name}_${s.last_name}_${cls}_${s.student_id}.pdf`;
    } else {
      const clsName = filterClass !== 'all'
        ? classes.find((c) => c.id === filterClass)?.name || 'Batch'
        : 'Batch';
      filename = `ID_Cards_${clsName.replace(/\s+/g, '')}_${new Date().toISOString().slice(0, 10)}.pdf`;
    }

    pdf.save(filename);
  };

  // ----- FRONT CARD -----
  const renderFrontCard = async (s: StudentLite): Promise<HTMLDivElement> => {
    const qr = qrCache[s.id] || (await generateQrDataUrl(s.student_id));
    if (!qrCache[s.id]) setQrCache((prev) => ({ ...prev, [s.id]: qr }));

    const el = document.createElement('div');
    el.style.width = '638px';
    el.style.height = '405px';
    el.style.borderRadius = '18px';
    el.style.overflow = 'hidden';
    el.style.position = 'relative';
    el.style.fontFamily =
      "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    el.style.background = `linear-gradient(135deg, ${theme.bgFrom} 0%, ${theme.bgTo} 100%)`;
    el.style.color = theme.text;

    el.innerHTML = `
      <div style="
        position:absolute; inset:0;
        display:flex; align-items:center; justify-content:center;
        font-size:130px; font-weight:900; letter-spacing:10px;
        color:${theme.watermark};
        text-transform:uppercase;
        transform:rotate(-12deg);
        pointer-events:none; user-select:none;
        white-space:nowrap; line-height:1;
      ">${escapeHtml(watermarkText)}</div>

      <div style="position:relative; z-index:1; height:100%; display:flex; flex-direction:column;">

        <div style="
          display:flex; align-items:center; gap:12px;
          padding:14px 22px 12px;
          background:${theme.headerBg};
          border-bottom: 1px solid ${theme.accent};
        ">
          ${
            logoUrl
              ? `<img src="${logoUrl}" style="width:46px; height:46px; border-radius:9px; object-fit:cover; background:#fff; padding:3px; border:2px solid ${theme.photoBorder}; flex-shrink:0;" crossorigin="anonymous"/>`
              : `<div style="width:46px;height:46px;border-radius:9px;background:#fff;color:${theme.bgFrom};font-size:22px;display:flex;align-items:center;justify-content:center;border:2px solid ${theme.photoBorder}; flex-shrink:0;">🏫</div>`
          }
          <div style="flex:1; min-width:0;">
            <div style="
              font-size:19px; font-weight:900; letter-spacing:0.3px;
              text-transform:uppercase; color:${theme.text}; line-height:1.15;
              word-break:break-word;
            ">${escapeHtml(institutionName)}</div>
            ${motto ? `<div style="font-size:11.5px; font-style:italic; color:${theme.textMuted}; margin-top:2px;">${escapeHtml(motto)}</div>` : ''}
            ${address ? `<div style="font-size:10.5px; color:${theme.textMuted}; margin-top:2px;">${escapeHtml(address)}</div>` : ''}
          </div>
        </div>

        <div style="display:flex; gap:16px; padding:14px 22px; flex:1; align-items:center; min-height:0;">
          <div style="
            width:122px; height:122px; border-radius:12px;
            background:#ffffff; padding:4px; flex-shrink:0;
            box-shadow: 0 8px 22px rgba(0,0,0,0.25);
            border: 2px solid ${theme.photoBorder};
          ">
            ${
              s.photo_url
                ? `<img src="${s.photo_url}" style="width:100%; height:100%; object-fit:cover; border-radius:8px;" crossorigin="anonymous"/>`
                : `<div style="width:100%;height:100%;border-radius:8px;background:${theme.isDark ? '#1e293b' : '#eff6ff'};color:${theme.isDark ? '#94a3b8' : '#1e3a8a'};display:flex;align-items:center;justify-content:center;font-size:38px;">👤</div>`
            }
          </div>

          <div style="flex:1; min-width:0;">
            <div style="
              font-size:28px; font-weight:900; line-height:1.05;
              color:${theme.text};
              word-break:break-word;
              margin-bottom:12px;
            ">${escapeHtml(s.first_name)} ${escapeHtml(s.last_name)}</div>

            <div style="display:flex; flex-direction:column; gap:8px;">
              <div style="display:flex; align-items:baseline; gap:10px; flex-wrap:wrap;">
                <span style="font-size:10.5px; font-weight:800; letter-spacing:1.6px; color:${theme.textMuted};">STUDENT ID</span>
                <span style="font-size:15px; font-weight:800; letter-spacing:0.5px; color:${theme.text};">${escapeHtml(s.student_id)}</span>
              </div>
              <div style="display:flex; align-items:baseline; gap:10px; flex-wrap:wrap;">
                <span style="font-size:10.5px; font-weight:800; letter-spacing:1.6px; color:${theme.textMuted};">CLASS</span>
                <span style="font-size:14px; font-weight:700; color:${theme.text};">${escapeHtml(s.class_name || s.department_name || s.level_name || '—')}</span>
              </div>
              <div style="display:flex; flex-direction:column; gap:2px; min-width:0;">
                <span style="font-size:10.5px; font-weight:800; letter-spacing:1.6px; color:${theme.textMuted};">EMAIL</span>
                <span style="font-size:12px; font-weight:600; color:${theme.text}; word-break:break-all; line-height:1.35;">${escapeHtml(s.email)}</span>
              </div>
            </div>
          </div>

          <div style="
            width:104px; height:104px; border-radius:10px;
            background:${theme.qrBoxBg}; padding:6px; flex-shrink:0;
            display:flex; align-items:center; justify-content:center;
            box-shadow: 0 8px 22px rgba(0,0,0,0.25);
            border: 2px solid ${theme.photoBorder};
          ">
            <img src="${qr}" style="width:100%; height:100%;" crossorigin="anonymous"/>
          </div>
        </div>

        <div style="
          background:${theme.footerBg};
          font-size:10px; padding:8px 22px;
          color:${theme.textMuted};
          display:flex; justify-content:space-between;
          letter-spacing:0.7px; font-weight:700;
        ">
          <span>STUDENT IDENTIFICATION CARD</span>
          <span>Valid for the current academic session</span>
        </div>
      </div>
    `;
    return el;
  };

  // ----- BACK CARD -----
  const renderBackCard = async (s: StudentLite): Promise<HTMLDivElement> => {
    const qr = qrCache[s.id] || (await generateQrDataUrl(s.student_id));
    const el = document.createElement('div');
    el.style.width = '638px';
    el.style.height = '405px';
    el.style.borderRadius = '18px';
    el.style.overflow = 'hidden';
    el.style.position = 'relative';
    el.style.fontFamily =
      "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
    el.style.background = `linear-gradient(135deg, ${theme.bgFrom} 0%, ${theme.bgTo} 100%)`;
    el.style.color = theme.text;

    el.innerHTML = `
      <div style="
        position:absolute; inset:0;
        display:flex; align-items:center; justify-content:center;
        font-size:130px; font-weight:900; letter-spacing:10px;
        color:${theme.watermark};
        text-transform:uppercase;
        transform:rotate(-12deg);
        pointer-events:none; user-select:none;
        white-space:nowrap; line-height:1;
      ">${escapeHtml(watermarkText)}</div>

      <div style="position:relative; z-index:1; height:100%; display:flex; flex-direction:column;">

        <div style="
          padding:14px 22px 10px;
          background:${theme.headerBg};
          border-bottom: 1px solid ${theme.accent};
        ">
          <div style="font-size:11px; font-weight:800; letter-spacing:1.6px; color:${theme.textMuted};">TERMS &amp; CONDITIONS</div>
          <div style="font-size:19px; font-weight:900; color:${theme.text}; margin-top:2px;">How to use this card</div>
        </div>

        <div style="flex:1; padding:14px 22px; display:flex; gap:18px; min-height:0;">
          <div style="flex:1; font-size:12px; line-height:1.8; color:${theme.text};">
            <div style="display:flex; gap:9px; margin-bottom:6px;">
              <span style="color:${theme.textMuted}; font-weight:800; min-width:14px;">1.</span>
              <span>This card is the property of <strong>${escapeHtml(institutionName)}</strong> and must be carried at all times on school premises.</span>
            </div>
            <div style="display:flex; gap:9px; margin-bottom:6px;">
              <span style="color:${theme.textMuted}; font-weight:800; min-width:14px;">2.</span>
              <span>The card is not transferable. Misuse will attract disciplinary action.</span>
            </div>
            <div style="display:flex; gap:9px; margin-bottom:6px;">
              <span style="color:${theme.textMuted}; font-weight:800; min-width:14px;">3.</span>
              <span>If found, please return to the address below. A reward may be offered.</span>
            </div>
            <div style="display:flex; gap:9px; margin-bottom:6px;">
              <span style="color:${theme.textMuted}; font-weight:800; min-width:14px;">4.</span>
              <span>Report loss or damage to the school office immediately for replacement.</span>
            </div>
            <div style="display:flex; gap:9px;">
              <span style="color:${theme.textMuted}; font-weight:800; min-width:14px;">5.</span>
              <span>This card must be returned on withdrawal or completion of studies.</span>
            </div>
          </div>

          <div style="
            width:126px; height:126px; border-radius:12px;
            background:${theme.qrBoxBg}; padding:8px; flex-shrink:0;
            display:flex; align-items:center; justify-content:center;
            box-shadow: 0 8px 22px rgba(0,0,0,0.25);
            border: 2px solid ${theme.photoBorder};
            align-self:flex-start;
          ">
            <img src="${qr}" style="width:100%; height:100%;" crossorigin="anonymous"/>
          </div>
        </div>

        <div style="
          background:${theme.footerBg};
          padding:12px 22px;
          display:flex; flex-direction:column; gap:5px;
          font-size:11.5px; color:${theme.text};
        ">
          <div style="display:flex; gap:22px; flex-wrap:wrap;">
            ${address ? `<span><strong style="color:${theme.textMuted}; letter-spacing:1px; font-size:10px;">ADDRESS</strong> ${escapeHtml(address)}</span>` : ''}
            ${phone ? `<span><strong style="color:${theme.textMuted}; letter-spacing:1px; font-size:10px;">PHONE</strong> ${escapeHtml(phone)}</span>` : ''}
            ${email ? `<span><strong style="color:${theme.textMuted}; letter-spacing:1px; font-size:10px;">EMAIL</strong> ${escapeHtml(email)}</span>` : ''}
          </div>
          <div style="font-size:9.5px; color:${theme.textMuted}; letter-spacing:0.6px; margin-top:2px;">
            IF FOUND, PLEASE RETURN TO THE SCHOOL OFFICE · ${escapeHtml(institutionName).toUpperCase()}
          </div>
        </div>
      </div>
    `;
    return el;
  };

  // ----- Preview -----
  const previewCard = (s: StudentLite) => {
    const isSelected = selected.has(s.id);
    return (
      <div
        key={s.id}
        className={`idc-preview ${isSelected ? 'selected' : ''}`}
        onClick={() => toggleSelect(s.id)}
      >
        <div className="idc-preview-check">
          <input
            type="checkbox"
            checked={isSelected}
            onChange={() => toggleSelect(s.id)}
            onClick={(e) => e.stopPropagation()}
          />
        </div>
        <div className="idc-preview-photo">
          {s.photo_url ? (
            <img src={s.photo_url} alt={`${s.first_name} ${s.last_name}`} />
          ) : (
            <div className="idc-photo-placeholder">👤</div>
          )}
          <button
            type="button"
            className="idc-photo-btn"
            onClick={(e) => { e.stopPropagation(); openCamera(s.id); }}
          >
            📷 {s.photo_url ? 'Retake' : 'Add photo'}
          </button>
        </div>
        <div className="idc-preview-info">
          <div className="idc-preview-name">{s.first_name} {s.last_name}</div>
          <div className="idc-preview-id">{s.student_id}</div>
          <div className="idc-preview-class">{s.class_name || s.department_name || s.level_name || '—'}</div>
          <div className="idc-preview-email">{s.email}</div>
        </div>
      </div>
    );
  };

  // ----- Render -----
  return (
    <div className="idc-root">
      <div className="idc-controls">
        <div className="idc-controls-left">
          <select className="filter-select" value={filterClass} onChange={(e) => setFilterClass(e.target.value)}>
            <option value="all">All Classes</option>
            {classes.map((c) => (<option key={c.id} value={c.id}>{c.name}</option>))}
          </select>
          <input
            type="text"
            className="search-input"
            placeholder="🔍 Search name or student ID…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <label className="idc-checkbox-inline">
            <input type="checkbox" checked={onlyMissingPhoto} onChange={(e) => setOnlyMissingPhoto(e.target.checked)} />
            <span>Missing photo only</span>
          </label>
        </div>
        <div className="idc-controls-right">
          <button className="btn-secondary" onClick={toggleSelectAllFiltered}>
            {filtered.every((s) => selected.has(s.id)) ? 'Unselect all' : 'Select all'} visible
          </button>
          {selected.size > 0 && (
            <button className="btn-secondary" onClick={clearSelection}>Clear ({selected.size})</button>
          )}
        </div>
      </div>

      <div className="idc-controls">
        <div className="idc-controls-left">
          <span className="idc-control-label">Card theme</span>
          <div className="idc-theme-strip">
            {Object.values(THEMES).map((t) => (
              <button
                key={t.key}
                className={`idc-theme-chip ${themeKey === t.key ? 'active' : ''}`}
                onClick={() => handleThemeChange(t.key)}
                title={t.label}
              >
                <span
                  className="idc-theme-swatch"
                  style={{ background: `linear-gradient(135deg, ${t.bgFrom}, ${t.bgTo})` }}
                />
                <span className="idc-theme-name">{t.label}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="idc-controls-right">
          <label className="idc-checkbox-inline">
            <input type="checkbox" checked={includeBack} onChange={(e) => setIncludeBack(e.target.checked)} />
            <span>Include back of card (free)</span>
          </label>
        </div>
      </div>

      <div className="idc-meta">
        <div className="idc-meta-card">
          <div className="idc-meta-label">Credits Balance</div>
          <div className="idc-meta-value">{creditBalance}</div>
        </div>
        <div className="idc-meta-card">
          <div className="idc-meta-label">Selected</div>
          <div className="idc-meta-value">{selected.size}</div>
        </div>
        <div className="idc-meta-card">
          <div className="idc-meta-label">Cost</div>
          <div className={`idc-meta-value ${!canAfford && selected.size > 0 ? 'idc-value-danger' : ''}`}>
            {totalCost} <span className="idc-meta-unit">credits</span>
          </div>
          <div className="idc-meta-note">5 credits per card</div>
        </div>
        <div className="idc-meta-card">
          <div className="idc-meta-label">After Charge</div>
          <div className="idc-meta-value">{Math.max(0, creditBalance - totalCost)}</div>
        </div>
      </div>

      {!canAfford && selected.size > 0 && (
        <div className="alert alert-error">
          <span>You need <strong>{totalCost - creditBalance}</strong> more credits to generate these ID cards.</span>
          <a className="btn-copy-link" href="/institution-admin/credits">💳 Purchase Credits</a>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">🪪</div>
          <p>No students match your filters.</p>
        </div>
      ) : (
        <div className="idc-grid">
          {filtered.map((s) => previewCard(s))}
        </div>
      )}

      <div className="idc-action-bar">
        <div className="idc-action-left">
          {selected.size > 0
            ? `${selected.size} student(s) selected · ${totalCost} credits${includeBack ? ' · back included' : ''}`
            : 'Select students to generate ID cards'}
        </div>
        <div className="idc-action-right">
          <button className="btn-secondary" onClick={clearSelection} disabled={selected.size === 0 || generating}>Clear</button>
          <button
            className="btn-primary"
            onClick={handleGenerateSelected}
            disabled={selected.size === 0 || generating || !canAfford}
          >
            {generating ? progressLabel || 'Generating…' : `🪪 Generate ID Cards (${totalCost} credits)`}
          </button>
        </div>
      </div>

      {captureStudentId && (
        <div className="idc-modal-overlay" onClick={closeCamera}>
          <div className="idc-modal" onClick={(e) => e.stopPropagation()}>
            <div className="idc-modal-header">
              <h3>📷 Take Headshot</h3>
              <button className="modal-close" onClick={closeCamera}>✕</button>
            </div>
            <div className="idc-camera-frame">
              <video ref={videoRef} playsInline muted className="idc-video" />
            </div>
            <p className="idc-modal-hint">
              Center the student's head in the frame. Photo will be cropped to a square and compressed automatically.
            </p>
            <div className="idc-modal-footer">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={handleFileUpload}
              />
              <button className="btn-secondary" onClick={() => fileInputRef.current?.click()} disabled={processing}>
                📁 Upload
              </button>
              <button className="btn-primary" onClick={takeSnapshot} disabled={processing}>
                {processing ? 'Processing…' : '📸 Capture'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------- Helpers ----------
function escapeHtml(s: string): string {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export default StudentIdCards;