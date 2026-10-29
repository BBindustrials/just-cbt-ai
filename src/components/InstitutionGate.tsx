import React, { useEffect, useState } from 'react';
import { supabase } from '../services/supabase/supabaseClient';
import './InstitutionGate.css';

// ============================================
// SUPPORT CONTACT (single source of truth)
// ============================================
const SUPPORT_CONTACT = {
  phone: '08130458020',
  emailPrimary: 'bbaitechofficial@gmail.com',
  emailSecondary: 'bright@bbaitech.com',
  whatsapp: '2348130458020', // international format
};

// Roles that get gated
const GATED_ROLES = ['institution_admin', 'teacher', 'lecturer'];

// Gate states
type GateStatus =
  | 'checking'
  | 'allowed'
  | 'expired'
  | 'suspended'
  | 'disabled'
  | 'inactive'
  | 'no_institution';

interface GateState {
  status: GateStatus;
  daysRemaining: number | null;
  institutionName: string | null;
  isTrial: boolean;
}

interface InstitutionGateProps {
  userId: string;
  role: string | null;
  children: React.ReactNode;
}

// ============================================
// GATE COMPONENT
// ============================================
export const InstitutionGate: React.FC<InstitutionGateProps> = ({
  userId,
  role,
  children,
}) => {
  const [state, setState] = useState<GateState>({
    status: 'checking',
    daysRemaining: null,
    institutionName: null,
    isTrial: false,
  });

  useEffect(() => {
    let cancelled = false;

    const check = async () => {
      // Non-gated roles → allow immediately
      if (!role || !GATED_ROLES.includes(role)) {
        if (!cancelled) {
          setState({
            status: 'allowed',
            daysRemaining: null,
            institutionName: null,
            isTrial: false,
          });
        }
        return;
      }

      try {
        // 1. Get institution id
        const { data: profile } = await supabase
          .from('profiles')
          .select('institution_id')
          .eq('id', userId)
          .maybeSingle();

        if (!profile?.institution_id) {
          if (!cancelled) {
            setState({
              status: 'no_institution',
              daysRemaining: null,
              institutionName: null,
              isTrial: false,
            });
          }
          return;
        }

        // 2. Get institution details
        const { data: inst } = await supabase
          .from('institutions')
          .select(
            'name, subscription_status, subscription_expires_at, is_active',
          )
          .eq('id', profile.institution_id)
          .maybeSingle();

        if (!inst) {
          if (!cancelled) {
            setState({
              status: 'no_institution',
              daysRemaining: null,
              institutionName: null,
              isTrial: false,
            });
          }
          return;
        }

        // 3. Determine status
        if (!inst.is_active) {
          if (!cancelled) {
            setState({
              status: 'disabled',
              daysRemaining: null,
              institutionName: inst.name,
              isTrial: false,
            });
          }
          return;
        }

        if (inst.subscription_status === 'suspended') {
          if (!cancelled) {
            setState({
              status: 'suspended',
              daysRemaining: null,
              institutionName: inst.name,
              isTrial: false,
            });
          }
          return;
        }

        // Compute expiry
        const expiresMs = inst.subscription_expires_at
          ? new Date(inst.subscription_expires_at).getTime()
          : 0;
        const now = Date.now();
        const isLive =
          ['trial', 'active'].includes(inst.subscription_status) &&
          expiresMs > now;

        if (!isLive) {
          if (!cancelled) {
            setState({
              status: 'expired',
              daysRemaining: 0,
              institutionName: inst.name,
              isTrial: inst.subscription_status === 'trial',
            });
          }
          return;
        }

        // All good
        const days = Math.max(
          0,
          Math.ceil((expiresMs - now) / 86_400_000),
        );
        if (!cancelled) {
          setState({
            status: 'allowed',
            daysRemaining: days,
            institutionName: inst.name,
            isTrial: inst.subscription_status === 'trial',
          });
        }
      } catch (err) {
        console.error('InstitutionGate check failed:', err);
        // Fail-open on error — don't lock the user out of the app
        if (!cancelled) {
          setState({
            status: 'allowed',
            daysRemaining: null,
            institutionName: null,
            isTrial: false,
          });
        }
      }
    };

    check();
    return () => {
      cancelled = true;
    };
  }, [userId, role]);

  // ============================================
  // RENDER: CHECKING
  // ============================================
  if (state.status === 'checking') {
    return (
      <div className="gate-checking">
        <div className="gate-checking-spinner" />
        <p>Verifying your institution's subscription…</p>
      </div>
    );
  }

  // ============================================
  // RENDER: ALLOWED — show dashboard
  // ============================================
  if (state.status === 'allowed' || state.status === 'no_institution') {
    return <>{children}</>;
  }

  // ============================================
  // RENDER: BLOCKED — show gate screen
  // ============================================
  const iconForStatus =
    state.status === 'expired'
      ? '⏰'
      : state.status === 'suspended'
      ? '⏸️'
      : state.status === 'disabled'
      ? '🔒'
      : '⚠️';

  const titleForStatus =
    state.status === 'expired'
      ? state.isTrial
        ? 'Free Trial Ended'
        : 'Subscription Expired'
      : state.status === 'suspended'
      ? 'Account Suspended'
      : state.status === 'disabled'
      ? 'Account Disabled'
      : 'Access Paused';

  const messageForStatus =
    state.status === 'expired'
      ? state.isTrial
        ? `Your institution’s free trial has ended. To restore access, please contact JustCBT to renew.`
        : `Your institution’s subscription has ended. To restore access, please contact JustCBT to renew.`
      : state.status === 'suspended'
      ? 'Your institution’s account is currently suspended. Please contact JustCBT to resolve this.'
      : state.status === 'disabled'
      ? 'Your institution’s account has been disabled. Please contact JustCBT to resolve this.'
      : 'Your institution’s access is currently paused. Please contact JustCBT.';

  return (
    <div className="gate-blocked-screen">
      <div className="gate-blocked-card">
        <div className="gate-blocked-icon">{iconForStatus}</div>

        <h1>{titleForStatus}</h1>

        {state.institutionName && (
          <p className="gate-blocked-institution">{state.institutionName}</p>
        )}

        <p className="gate-blocked-message">{messageForStatus}</p>

        <div className="gate-contact-section">
          <h2>📞 Contact JustCBT to renew</h2>
          <p className="gate-contact-sub">
            We'll reactivate your institution's access within minutes.
          </p>

          <div className="gate-contact-options">
            <a
              href={`tel:${SUPPORT_CONTACT.phone}`}
              className="gate-contact-option"
            >
              <span className="gate-contact-option-icon">📱</span>
              <div className="gate-contact-option-body">
                <span className="gate-contact-option-label">Call / SMS</span>
                <span className="gate-contact-option-value">
                  {SUPPORT_CONTACT.phone}
                </span>
              </div>
              <span className="gate-contact-option-arrow">→</span>
            </a>

            <a
              href={`https://wa.me/${SUPPORT_CONTACT.whatsapp}?text=${encodeURIComponent(
                `Hello JustCBT, I would like to renew my institution's subscription (${state.institutionName || ''}).`,
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="gate-contact-option gate-contact-whatsapp"
            >
              <span className="gate-contact-option-icon">💬</span>
              <div className="gate-contact-option-body">
                <span className="gate-contact-option-label">WhatsApp</span>
                <span className="gate-contact-option-value">
                  Chat with us now
                </span>
              </div>
              <span className="gate-contact-option-arrow">→</span>
            </a>

            <a
              href={`mailto:${SUPPORT_CONTACT.emailPrimary}?subject=${encodeURIComponent(
                `Renew subscription — ${state.institutionName || ''}`,
              )}&body=${encodeURIComponent(
                `Hi JustCBT team,\n\nPlease help me renew my institution subscription.\n\nInstitution: ${state.institutionName || ''}\nLogin email: \n`,
              )}`}
              className="gate-contact-option"
            >
              <span className="gate-contact-option-icon">✉️</span>
              <div className="gate-contact-option-body">
                <span className="gate-contact-option-label">Email</span>
                <span className="gate-contact-option-value">
                  {SUPPORT_CONTACT.emailPrimary}
                </span>
              </div>
              <span className="gate-contact-option-arrow">→</span>
            </a>

            <a
              href={`mailto:${SUPPORT_CONTACT.emailSecondary}?subject=${encodeURIComponent(
                `Renew subscription — ${state.institutionName || ''}`,
              )}`}
              className="gate-contact-option"
            >
              <span className="gate-contact-option-icon">✉️</span>
              <div className="gate-contact-option-body">
                <span className="gate-contact-option-label">
                  Alternate email
                </span>
                <span className="gate-contact-option-value">
                  {SUPPORT_CONTACT.emailSecondary}
                </span>
              </div>
              <span className="gate-contact-option-arrow">→</span>
            </a>
          </div>
        </div>

        <p className="gate-blocked-footnote">
          🔒 You are seeing this screen because your institution's subscription
          is not currently active. <strong>Your data is safe</strong> and will
          be available again as soon as you renew.
        </p>

        <button
          type="button"
          className="gate-blocked-logout"
          onClick={async () => {
            await supabase.auth.signOut({ scope: 'local' });
            window.location.href = '/login';
          }}
        >
          Sign out
        </button>
      </div>
    </div>
  );
};