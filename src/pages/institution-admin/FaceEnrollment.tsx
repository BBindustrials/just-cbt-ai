/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, useRef } from 'react';
import { supabase } from '../../services/supabase/supabaseClient';
import { compressImage } from '../../utils/compressImage';
import './FaceEnrollment.css';

interface Props {
  userId: string;
  onEnrolled?: () => void;
}

export const FaceEnrollment = ({ userId, onEnrolled }: Props) => {
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const { dataUrl } = await compressImage(f, 720, 200);
    setPhoto(f);
    setPreview(dataUrl);
  };

  const handleEnroll = async () => {
    if (!photo || !consent) {
      setMessage('❌ Please add a photo and tick the consent box');
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const { blob, sizeKB } = await compressImage(photo, 720, 200);
      const path = `${userId}/face-ref-${Date.now()}.jpg`;

      const { error: upErr } = await supabase.storage
        .from('face-references')
        .upload(path, blob, { contentType: 'image/jpeg', upsert: true });
      if (upErr) throw upErr;

      const { error: dbErr } = await supabase
        .from('profiles')
        .update({
          face_reference_path: path,
          face_reference_enrolled_at: new Date().toISOString(),
          face_reference_consent: true,
        })
        .eq('id', userId);
      if (dbErr) throw dbErr;

      setMessage(`✅ Face enrolled (${sizeKB} KB). This is used to verify you at check-in.`);
      setPhoto(null);
      setPreview(null);
      setConsent(false);
      onEnrolled?.();
    } catch (err: any) {
      setMessage(`❌ ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="face-enrollment">
      <h3>🧑‍🦱 Enroll Your Face</h3>
      <p className="fe-sub">
        Take a clear, well-lit selfie. We'll use it only to verify you when you check in.
      </p>

      <div className="fe-preview">
        {preview ? (
          <img src={preview} alt="Face preview" />
        ) : (
          <div className="fe-placeholder">📷</div>
        )}
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        capture="user"
        onChange={handleFile}
        style={{ display: 'none' }}
      />

      <button
        type="button"
        className="btn-secondary"
        onClick={() => fileRef.current?.click()}
      >
        📸 {preview ? 'Retake' : 'Take Selfie'}
      </button>

      <label className="fe-consent">
        <input
          type="checkbox"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
        />
        <span>
          I consent to my face being used for attendance verification. The photo is stored
          privately and never shared.
        </span>
      </label>

      <button
        className="btn-primary"
        onClick={handleEnroll}
        disabled={busy || !photo || !consent}
      >
        {busy ? '⏳ Enrolling…' : '✅ Enroll Face'}
      </button>

      {message && <div className="fe-message">{message}</div>}
    </div>
  );
};

export default FaceEnrollment;