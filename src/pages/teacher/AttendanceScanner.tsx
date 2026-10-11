/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { supabase } from '../../services/supabase/supabaseClient';
import { compressImage } from '../../utils/compressImage';
import './AttendanceScanner.css';

interface TeacherOption {
  id: string;
  name: string;
}

interface Props {
  currentUserId: string;
  institutionId: string;
  alreadyCheckedIn?: boolean;
  onCheckedIn?: () => void;
}

type Stage = 'idle' | 'scanning' | 'photo' | 'submitting' | 'done';
type Mode = 'check-in' | 'check-out';

export const AttendanceScanner = ({
  currentUserId,
  institutionId,
  alreadyCheckedIn = false,
  onCheckedIn,
}: Props) => {
  const [stage, setStage] = useState<Stage>('idle');
  const [mode, setMode] = useState<Mode>('check-in');
  const [proxyMode, setProxyMode] = useState<'self' | 'colleague'>('self');
  const [scannedToken, setScannedToken] = useState<string | null>(null);
  const [proxyTeacherId, setProxyTeacherId] = useState<string>('');
  const [teachers, setTeachers] = useState<TeacherOption[]>([]);
  const [photoBlob, setPhotoBlob] = useState<Blob | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoSizeKB, setPhotoSizeKB] = useState<number>(0);
  const [message, setMessage] = useState<string | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const scannerDivId = 'attendance-qr-scanner';

  // -------- Load teachers for proxy mode --------
  useEffect(() => {
    if (proxyMode !== 'colleague' || !institutionId) return;
    (async () => {
      const { data } = await supabase
        .from('profiles')
        .select('id, first_name, last_name')
        .eq('institution_id', institutionId)
        .in('role', ['teacher', 'lecturer'])
        .eq('is_active', true)
        .neq('id', currentUserId);

      setTeachers(
        (data || []).map((t: any) => ({
          id: t.id,
          name: `${t.first_name || ''} ${t.last_name || ''}`.trim(),
        }))
      );
    })();
  }, [proxyMode, institutionId, currentUserId]);

  // -------- Cleanup on unmount --------
  useEffect(() => {
    return () => {
      stopScanner();
    };
  }, []);

  // ============================================
  // SCANNER CONTROL
  // ============================================
  const startScanner = async () => {
    setMessage(null);
    setCameraError(null);
    setStage('scanning');

    // Wait a tick so the div is mounted
    await new Promise((r) => setTimeout(r, 100));

    try {
      const scanner = new Html5Qrcode(scannerDivId, false);
      scannerRef.current = scanner;

      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 250, height: 250 } },
        (decodedText) => onScanSuccess(decodedText),
        () => {} // ignore scan failures
      );
    } catch (err: any) {
      console.error('Camera error:', err);
      setCameraError(
        err?.message?.includes('NotAllowed')
          ? 'Camera permission denied. Allow camera access in your browser and try again.'
          : err?.message?.includes('NotFound')
          ? 'No camera found on this device.'
          : 'Could not start camera. Make sure you are on HTTPS or localhost.'
      );
      setStage('idle');
    }
  };

  const stopScanner = async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        scannerRef.current.clear();
      } catch {
        // ignore
      }
      scannerRef.current = null;
    }
  };

  // ============================================
  // SCAN SUCCESS
  // ============================================
  const onScanSuccess = async (decodedText: string) => {
    await stopScanner();

    try {
      const parsed = JSON.parse(decodedText);
      if (parsed.t !== 'attendance' || !parsed.k) {
        setMessage('❌ That is not a JUST CBT attendance QR code.');
        setStage('idle');
        return;
      }

      setScannedToken(parsed.k);

      // Check-out doesn't need a photo — go straight to submit
      if (mode === 'check-out') {
        await submitCheckOut(parsed.k);
        return;
      }

      // Check-in self — no photo needed
      if (proxyMode === 'self') {
        await submitCheckInSelf(parsed.k);
        return;
      }

      // Check-in proxy — needs photo
      setStage('photo');
    } catch {
      setMessage('❌ Could not read the QR code. Point your camera directly at it.');
      setStage('idle');
    }
  };

  // ============================================
  // CAPTURE PHOTO (proxy mode only)
  // ============================================
  const capturePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { blob, sizeKB, dataUrl } = await compressImage(file, 720, 250);
      setPhotoBlob(blob);
      setPhotoPreview(dataUrl);
      setPhotoSizeKB(sizeKB);
    } catch (err: any) {
      setMessage(`❌ ${err.message}`);
    }
  };

  // ============================================
  // SUBMIT — SELF CHECK-IN
  // ============================================
  const submitCheckInSelf = async (token: string) => {
    setStage('submitting');
    setMessage(null);
    try {
      const { error } = await supabase.rpc('teacher_check_in', {
        p_token: token,
        p_photo_path: null,
        p_photo_size_kb: null,
        p_face_match_score: null,
        p_face_match_status: null,
        p_proxy_teacher_id: null,
        p_client_at: new Date().toISOString(),
      });

      if (error) throw error;
      setStage('done');
      setMessage('✅ Checked in. Have a great day!');
      onCheckedIn?.();
    } catch (err: any) {
      setMessage(`❌ ${err.message}`);
      setStage('idle');
    }
  };

  // ============================================
  // SUBMIT — PROXY CHECK-IN (with photo)
  // ============================================
  const submitCheckInProxy = async () => {
    if (!scannedToken) return;
    if (!proxyTeacherId) {
      setMessage('❌ Please select the colleague you are checking in.');
      return;
    }
    if (!photoBlob) {
      setMessage('❌ Please take a photo of your colleague.');
      return;
    }
    setStage('submitting');
    setMessage(null);

    try {
      const path = `${institutionId}/${new Date()
        .toISOString()
        .slice(0, 10)}/proxy-${proxyTeacherId}-${Date.now()}.jpg`;

      const { error: upErr } = await supabase.storage
        .from('attendance-photos')
        .upload(path, photoBlob, { contentType: 'image/jpeg' });
      if (upErr) throw upErr;

      const { error } = await supabase.rpc('teacher_check_in', {
        p_token: scannedToken,
        p_photo_path: path,
        p_photo_size_kb: photoSizeKB,
        p_face_match_score: null,
        p_face_match_status: 'skipped',
        p_proxy_teacher_id: proxyTeacherId,
        p_client_at: new Date().toISOString(),
      });

      if (error) throw error;
      setStage('done');
      setMessage('✅ Checked in on behalf of your colleague.');
      onCheckedIn?.();
    } catch (err: any) {
      setMessage(`❌ ${err.message}`);
      setStage('photo');
    }
  };

  // ============================================
  // SUBMIT — CHECK-OUT
  // ============================================
  const submitCheckOut = async (token: string) => {
    setStage('submitting');
    setMessage(null);
    try {
      const { error } = await supabase.rpc('teacher_check_out', {
        p_token: token,
        p_client_at: new Date().toISOString(),
      });
      if (error) throw error;
      setStage('done');
      setMessage('✅ Checked out. See you tomorrow!');
      onCheckedIn?.();
    } catch (err: any) {
      setMessage(`❌ ${err.message}`);
      setStage('idle');
    }
  };

  // ============================================
  // RESET
  // ============================================
  const reset = async () => {
    await stopScanner();
    setStage('idle');
    setScannedToken(null);
    setProxyTeacherId('');
    setPhotoBlob(null);
    setPhotoPreview(null);
    setPhotoSizeKB(0);
    setMessage(null);
    setCameraError(null);
  };

  // ============================================
  // RENDER
  // ============================================
  return (
    <div className="attendance-scanner">
      {/* ------------ IDLE ------------ */}
      {stage === 'idle' && (
        <>
          <div className="as-header">
            <h2>📲 Mark Your Attendance</h2>
            <p className="as-sub">
              Scan the QR code at the school reception to record your arrival or
              departure.
            </p>
          </div>

          {/* Check-in / Check-out toggle */}
          <div className="as-mode-toggle">
            <button
              className={`as-mode-btn ${mode === 'check-in' ? 'active' : ''}`}
              onClick={() => setMode('check-in')}
            >
              <span className="as-mode-icon">🟢</span>
              <span>Check In</span>
            </button>
            <button
              className={`as-mode-btn ${mode === 'check-out' ? 'active' : ''}`}
              onClick={() => setMode('check-out')}
            >
              <span className="as-mode-icon">🔴</span>
              <span>Check Out</span>
            </button>
          </div>

          {/* Proxy toggle (only for check-in) */}
          {mode === 'check-in' && (
            <>
              <div className="as-proxy-toggle">
                <button
                  className={`as-proxy-btn ${proxyMode === 'self' ? 'active' : ''}`}
                  onClick={() => setProxyMode('self')}
                >
                  👤 For Myself
                </button>
                <button
                  className={`as-proxy-btn ${proxyMode === 'colleague' ? 'active' : ''}`}
                  onClick={() => setProxyMode('colleague')}
                >
                  🤝 For a Colleague
                </button>
              </div>

              {proxyMode === 'colleague' && (
                <div className="as-proxy-select">
                  <label>Who are you checking in?</label>
                  <select
                    value={proxyTeacherId}
                    onChange={(e) => setProxyTeacherId(e.target.value)}
                  >
                    <option value="">Select a colleague…</option>
                    {teachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name || 'Unnamed'}
                      </option>
                    ))}
                  </select>
                  <small>
                    You'll take a photo of them next so the admin can verify.
                  </small>
                </div>
              )}
            </>
          )}

          {/* Already checked in notice */}
          {mode === 'check-in' && alreadyCheckedIn && proxyMode === 'self' && (
            <div className="as-info">
              ℹ️ You have already checked in today. Use <strong>Check Out</strong>{' '}
              when you're leaving.
            </div>
          )}

          {/* Camera error */}
          {cameraError && <div className="as-error">{cameraError}</div>}

          {/* Message */}
          {message && (
            <div
              className={`as-message ${
                message.startsWith('❌') ? 'as-message-error' : 'as-message-success'
              }`}
            >
              {message}
            </div>
          )}

          {/* Scan button */}
          <button className="as-scan-btn" onClick={startScanner}>
            📷 Scan Attendance QR
          </button>
        </>
      )}

      {/* ------------ SCANNING ------------ */}
      {stage === 'scanning' && (
        <>
          <div className="as-header">
            <h2>📷 Scanning…</h2>
            <p className="as-sub">Point your camera at the QR code at reception.</p>
          </div>

          <div className="as-scanner-frame">
            <div id={scannerDivId} className="as-scanner" />
            <div className="as-scanner-corners">
              <span className="corner tl" />
              <span className="corner tr" />
              <span className="corner bl" />
              <span className="corner br" />
            </div>
          </div>

          <button className="as-cancel-btn" onClick={reset}>
            Cancel
          </button>
        </>
      )}

      {/* ------------ PHOTO (proxy only) ------------ */}
      {stage === 'photo' && (
        <>
          <div className="as-header">
            <h2>📸 Take a Photo</h2>
            <p className="as-sub">
              Take a clear, well-lit photo of your colleague so the admin can
              verify their attendance.
            </p>
          </div>

          <div className="as-photo-preview">
            {photoPreview ? (
              <img src={photoPreview} alt="Preview" />
            ) : (
              <div className="as-photo-placeholder">📷</div>
            )}
          </div>

          {photoSizeKB > 0 && (
            <p className="as-photo-meta">Compressed to {photoSizeKB} KB</p>
          )}

          <input
            id="attendance-photo-input"
            type="file"
            accept="image/*"
            capture="user"
            onChange={capturePhoto}
            style={{ display: 'none' }}
          />

          <div className="as-photo-actions">
            <button
              type="button"
              className="as-secondary-btn"
              onClick={() =>
                document.getElementById('attendance-photo-input')?.click()
              }
            >
              {photoPreview ? '🔁 Retake' : '📸 Take Photo'}
            </button>

            <button
              type="button"
              className="as-primary-btn"
              onClick={submitCheckInProxy}
              disabled={!photoBlob}
            >
              ✅ Submit Check-In
            </button>
          </div>

          {message && (
            <div
              className={`as-message ${
                message.startsWith('❌') ? 'as-message-error' : 'as-message-success'
              }`}
            >
              {message}
            </div>
          )}

          <button className="as-cancel-btn" onClick={reset}>
            Cancel
          </button>
        </>
      )}

      {/* ------------ SUBMITTING ------------ */}
      {stage === 'submitting' && (
        <div className="as-submitting">
          <div className="as-submitting-spinner" />
          <p>Recording your attendance…</p>
        </div>
      )}

      {/* ------------ DONE ------------ */}
      {stage === 'done' && (
        <>
          <div className="as-success">
            <div className="as-success-icon">✅</div>
            <h2>Done!</h2>
            <p>{message}</p>
          </div>
          <button className="as-primary-btn" onClick={reset}>
            Close
          </button>
        </>
      )}
    </div>
  );
};

export default AttendanceScanner;