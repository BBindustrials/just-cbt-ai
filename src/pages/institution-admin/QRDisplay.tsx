/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState, useRef } from 'react';
import QRCode from 'qrcode';
import { supabase } from '../../services/supabase/supabaseClient';
import './QRDisplay.css';

interface Props {
  institutionId: string;
  schoolName: string;
  logoUrl?: string | null;
}

export const QRDisplay = ({ institutionId, schoolName, logoUrl }: Props) => {
  const [token, setToken] = useState<string | null>(null);
  const [mode, setMode] = useState<'static' | 'rotating'>('static');
  const [rotationMinutes, setRotationMinutes] = useState(15);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [regenerating, setRegenerating] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // ============================================
  // LOAD ACTIVE TOKEN
  // ============================================
  useEffect(() => {
    if (!institutionId) return;
    (async () => {
      const { data } = await supabase
        .from('attendance_qr_tokens')
        .select('token, mode, rotation_minutes')
        .eq('institution_id', institutionId)
        .eq('is_active', true)
        .maybeSingle();

      if (data) {
        setToken(data.token);
        setMode(data.mode);
        setRotationMinutes(data.rotation_minutes);
      } else {
        await regenerate('static', 15, true);
      }
    })();
  }, [institutionId]);

  // ============================================
  // RENDER QR ON CANVAS + DATA URL
  // ============================================
  useEffect(() => {
    if (!token) return;

    const payload = JSON.stringify({
      t: 'attendance',
      i: institutionId,
      k: token,
    });

    // Render onto the on-page canvas
    if (canvasRef.current) {
      const canvas = canvasRef.current;
      const SIZE = 480;

      // IMPORTANT: set BOTH width and height to the same value
      canvas.width = SIZE;
      canvas.height = SIZE;
      canvas.style.width = '100%';
      canvas.style.height = 'auto';
      canvas.style.aspectRatio = '1 / 1';

      QRCode.toCanvas(canvas, payload, {
        width: SIZE,
        margin: 1,
        color: { dark: '#082f49', light: '#ffffff' },
        errorCorrectionLevel: 'H',
      });
    }

    // Also produce a high-res data URL for the download
    QRCode.toDataURL(payload, {
      width: 1200,
      margin: 1,
      color: { dark: '#082f49', light: '#ffffff' },
      errorCorrectionLevel: 'H',
    }).then(setQrDataUrl);
  }, [token, institutionId]);

  // ============================================
  // REGENERATE
  // ============================================
  const regenerate = async (
    newMode: 'static' | 'rotating' = mode,
    newMinutes: number = rotationMinutes,
    skipConfirm = false
  ) => {
    if (!skipConfirm) {
      if (
        !confirm(
          'This will invalidate the current QR code. The printed copy will no longer work. Continue?'
        )
      )
        return;
    }
    setRegenerating(true);
    setMessage(null);
    try {
      const { data, error } = await supabase.rpc('regenerate_static_qr', {
        p_institution_id: institutionId,
        p_mode: newMode,
        p_rotation_minutes: newMinutes,
      });
      if (error) throw error;
      const newToken = (data as any)?.token;
      setToken(newToken);
      setMode(newMode);
      setRotationMinutes(newMinutes);
      setMessage('✅ New QR generated. Download or print the updated copy.');
    } catch (err: any) {
      setMessage(`❌ ${err.message}`);
    } finally {
      setRegenerating(false);
    }
  };

  // ============================================
  // BRANDED CARD CANVAS BUILDER
  // ============================================
  const buildBrandedCard = async (): Promise<string | null> => {
    if (!qrDataUrl) return null;

    const W = 900;
    const H = 1200;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    // Background gradient
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#f0f9ff');
    bg.addColorStop(1, '#ffffff');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Outer border
    ctx.strokeStyle = '#082f49';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, W - 4, H - 4);

    // Top accent bar
    ctx.fillStyle = '#082f49';
    ctx.fillRect(0, 0, W, 10);

    // Logo (optional)
    let cursorY = 70;
    if (logoUrl) {
      try {
        const logo = await loadImage(logoUrl);
        const logoSize = 130;
        const logoX = (W - logoSize) / 2;
        roundRect(ctx, logoX - 10, cursorY - 10, logoSize + 20, logoSize + 20, 16);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.strokeStyle = '#e5e7eb';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.drawImage(logo, logoX, cursorY, logoSize, logoSize);
        cursorY += logoSize + 40;
      } catch {
        // ignore
      }
    }

    // School name
    ctx.textAlign = 'center';
    ctx.fillStyle = '#082f49';
    ctx.font = 'bold 42px "Times New Roman", serif';
    wrapText(ctx, schoolName, W / 2, cursorY, W - 120, 48);
    cursorY += 60;

    // Subtitle
    ctx.fillStyle = '#475569';
    ctx.font = '22px "Times New Roman", serif';
    ctx.fillText('Teacher Attendance Check-In', W / 2, cursorY);
    cursorY += 50;

    // Divider
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 80, cursorY);
    ctx.lineTo(W / 2 + 80, cursorY);
    ctx.stroke();
    cursorY += 40;

    // QR frame
    const qrSize = 460;
    const qrX = (W - qrSize) / 2;
    const qrY = cursorY;

    roundRect(ctx, qrX - 24, qrY - 24, qrSize + 48, qrSize + 48, 24);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#082f49';
    ctx.lineWidth = 6;
    ctx.stroke();

    const qrImg = await loadImage(qrDataUrl);
    ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);

    cursorY = qrY + qrSize + 60;

    // Instructions box
    const boxX = 100;
    const boxW = W - 200;
    const boxH = 130;
    roundRect(ctx, boxX, cursorY, boxW, boxH, 16);
    ctx.fillStyle = '#e0f2fe';
    ctx.fill();
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#0369a1';
    ctx.font = 'bold 24px "Times New Roman", serif';
    ctx.fillText('📱  Scan with JUST CBT AI', W / 2, cursorY + 45);
    ctx.font = '19px "Times New Roman", serif';
    ctx.fillStyle = '#334155';
    ctx.fillText('Open the app → Attendance → Scan QR Code', W / 2, cursorY + 85);

    cursorY += boxH + 50;

    // Footer
    ctx.fillStyle = '#94a3b8';
    ctx.font = '16px "Times New Roman", serif';
    ctx.fillText(
      `Generated on ${new Date().toLocaleDateString('en-NG', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })}`,
      W / 2,
      H - 40
    );

    return canvas.toDataURL('image/png');
  };

  // ============================================
  // DOWNLOAD
  // ============================================
  const downloadPNG = async () => {
    if (!qrDataUrl || !token) return;
    setDownloading(true);
    try {
      const dataUrl = await buildBrandedCard();
      if (!dataUrl) {
        setMessage('❌ Could not build the branded QR image.');
        return;
      }
      const safeName = schoolName.replace(/[^\w\-]+/g, '-');
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `attendance-qr-${safeName}.png`;
      link.click();
      setMessage('✅ Downloaded — print and place at reception.');
    } catch (err: any) {
      setMessage(`❌ Download failed: ${err.message}`);
    } finally {
      setDownloading(false);
    }
  };

  // ============================================
  // PRINT
  // ============================================
  const printQR = async () => {
    if (!qrDataUrl || !token) return;
    setDownloading(true);
    try {
      const dataUrl = await buildBrandedCard();
      if (!dataUrl) {
        setMessage('❌ Could not build the branded QR image.');
        return;
      }

      const win = window.open('', '_blank', 'width=900,height=1100');
      if (!win) {
        setMessage('❌ Please allow popups to print.');
        return;
      }

      win.document.write(`
        <!DOCTYPE html>
        <html>
          <head>
            <title>Attendance QR — ${escapeHtml(schoolName)}</title>
            <style>
              * { margin: 0; padding: 0; box-sizing: border-box; }
              body {
                font-family: 'Times New Roman', serif;
                display: flex;
                align-items: center;
                justify-content: center;
                min-height: 100vh;
                padding: 20px;
                background: #f8fafc;
              }
              img {
                width: 100%;
                max-width: 800px;
                height: auto;
                display: block;
                border-radius: 12px;
                box-shadow: 0 10px 40px rgba(0,0,0,0.1);
              }
              .no-print {
                position: fixed;
                top: 20px;
                right: 20px;
                display: flex;
                gap: 10px;
              }
              .no-print button {
                padding: 10px 20px;
                background: #0284c7;
                color: white;
                border: none;
                border-radius: 8px;
                font-size: 14px;
                font-weight: 600;
                cursor: pointer;
                font-family: inherit;
              }
              .no-print button:hover { background: #0369a1; }
              .no-print .close { background: #ef4444; }
              .no-print .close:hover { background: #dc2626; }
              @media print {
                body { padding: 0; background: #ffffff; }
                .no-print { display: none; }
                img { box-shadow: none; border-radius: 0; }
                @page { size: A4 portrait; margin: 15mm; }
              }
            </style>
          </head>
          <body>
            <div class="no-print">
              <button onclick="window.print()">🖨️ Print</button>
              <button class="close" onclick="window.close()">✕ Close</button>
            </div>
            <img src="${dataUrl}" />
            <script>
              window.onload = function() {
                setTimeout(function() { window.print(); }, 400);
              };
            <\/script>
          </body>
        </html>
      `);
      win.document.close();
    } catch (err: any) {
      setMessage(`❌ Print failed: ${err.message}`);
    } finally {
      setDownloading(false);
    }
  };

  // ============================================
  // RENDER
  // ============================================
  return (
    <div className="qr-display">
      <div className="qr-display-header">
        <div>
          <h2>📲 Attendance QR Code</h2>
          <p className="qr-display-sub">
            Print this and place it at reception. Teachers scan it to check in.
          </p>
        </div>
        <span className={`qr-mode-chip ${mode}`}>
          {mode === 'static' ? '📌 Static' : '🔄 Rotating'}
        </span>
      </div>

      {message && (
        <div
          className={`qr-message ${
            message.startsWith('❌') ? 'qr-message-error' : 'qr-message-success'
          }`}
        >
          {message}
          <button className="qr-message-close" onClick={() => setMessage(null)}>
            ✕
          </button>
        </div>
      )}

      <div className="qr-display-grid">
        {/* LEFT — PREVIEW */}
        <div className="qr-preview-card">
          <div className="qr-preview-header">
            <h3>Preview</h3>
            <span className="qr-preview-hint">This is what will be printed</span>
          </div>

          <div className="qr-preview-body">
            {token ? (
              <div className="qr-canvas-wrapper">
                {logoUrl && (
                  <img src={logoUrl} alt="Logo" className="qr-preview-logo" />
                )}
                <div className="qr-preview-school">{schoolName}</div>
                <div className="qr-preview-subtitle">
                  Teacher Attendance Check-In
                </div>
                <canvas ref={canvasRef} className="qr-canvas" />
                <div className="qr-preview-instructions">
                  <strong>📱 Scan with JUST CBT AI</strong>
                  <span>Open the app → Attendance → Scan QR Code</span>
                </div>
              </div>
            ) : (
              <div className="qr-placeholder">
                <div className="qr-placeholder-spinner" />
                <p>Generating your QR code…</p>
              </div>
            )}
          </div>

          <div className="qr-actions">
            <button
              className="btn-primary qr-action-btn"
              onClick={downloadPNG}
              disabled={!token || downloading}
            >
              {downloading ? '⏳ Preparing…' : '📥 Download PNG'}
            </button>
            <button
              className="btn-secondary qr-action-btn"
              onClick={printQR}
              disabled={!token || downloading}
            >
              {downloading ? '⏳ Preparing…' : '🖨️ Print'}
            </button>
          </div>
        </div>

        {/* RIGHT — CONFIG */}
        <div className="qr-config-card">
          <h3>⚙️ QR Configuration</h3>

          <div className="qr-mode-toggle">
            <label className={`qr-mode-option ${mode === 'static' ? 'active' : ''}`}>
              <input
                type="radio"
                name="qr-mode"
                checked={mode === 'static'}
                onChange={() => setMode('static')}
              />
              <div className="qr-mode-text">
                <strong>📌 Static</strong>
                <span>Recommended — one QR valid until you regenerate</span>
              </div>
            </label>
            <label className={`qr-mode-option ${mode === 'rotating' ? 'active' : ''}`}>
              <input
                type="radio"
                name="qr-mode"
                checked={mode === 'rotating'}
                onChange={() => setMode('rotating')}
              />
              <div className="qr-mode-text">
                <strong>🔄 Rotating</strong>
                <span>Changes every N minutes — needs a screen at reception</span>
              </div>
            </label>
          </div>

          {mode === 'rotating' && (
            <div className="qr-rotation-input">
              <label>Rotate every (minutes)</label>
              <input
                type="number"
                min={5}
                max={120}
                value={rotationMinutes}
                onChange={(e) =>
                  setRotationMinutes(parseInt(e.target.value) || 15)
                }
              />
              <small>Minimum 5 minutes. Requires a tablet or screen.</small>
            </div>
          )}

          <div className="qr-config-info">
            <div className="qr-config-row">
              <span>Current mode</span>
              <strong>{mode === 'static' ? 'Static' : 'Rotating'}</strong>
            </div>
            {mode === 'rotating' && (
              <div className="qr-config-row">
                <span>Rotation</span>
                <strong>{rotationMinutes} minutes</strong>
              </div>
            )}
          </div>

          <div className="qr-config-warning">
            <span>⚠️</span>
            <p>
              Regenerating will <strong>invalidate the printed QR</strong>. You
              must print a new one and replace it at reception.
            </p>
          </div>

          <button
            className="btn-primary qr-regenerate-btn"
            onClick={() => regenerate(mode, rotationMinutes)}
            disabled={regenerating || downloading}
          >
            {regenerating ? '⏳ Regenerating…' : '🔄 Apply & Regenerate QR'}
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================
// CANVAS HELPERS
// ============================================

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
) {
  const words = text.split(' ');
  let line = '';
  let currentY = y;
  for (let n = 0; n < words.length; n++) {
    const testLine = line + words[n] + ' ';
    const metrics = ctx.measureText(testLine);
    if (metrics.width > maxWidth && n > 0) {
      ctx.fillText(line.trim(), x, currentY);
      line = words[n] + ' ';
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }
  ctx.fillText(line.trim(), x, currentY);
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = src;
  });
}

function escapeHtml(s: string) {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export default QRDisplay;