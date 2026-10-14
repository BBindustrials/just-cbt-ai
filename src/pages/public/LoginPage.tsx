/* eslint-disable react-hooks/set-state-in-effect */
import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { supabase } from '../../services/supabase/supabaseClient';
import './AuthPage.css';

type UserType = 'student' | 'staff' | 'parent' | null;

interface InstitutionGate {
  effective_status:
    | 'trial'
    | 'active'
    | 'expired'
    | 'suspended'
    | 'inactive'
    | 'disabled';
  days_remaining: number | null;
  subscription_expires_at: string | null;
}

interface GateBlock {
  kind: 'expired' | 'suspended' | 'disabled' | 'inactive' | 'no_institution';
  title: string;
  message: string;
  contactLine: string;
}

// Roles that must be gated by their institution's subscription/trial state.
const GATED_ROLES = ['institution_admin', 'teacher', 'lecturer'] as const;

// How long (ms) before we warn the user that the login is taking too long.
const SLOW_LOGIN_THRESHOLD_MS = 30_000;

const LoginPage: React.FC = () => {
  const [userType, setUserType] = useState<UserType>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isEmailConfirmation, setIsEmailConfirmation] = useState(false);

  // Slow-login watchdog: flips to true if login takes > 30s
  const [slowLogin, setSlowLogin] = useState(false);

  // Gate state — populated only for gated roles
  const [gateBlock, setGateBlock] = useState<GateBlock | null>(null);
  const [trialBanner, setTrialBanner] = useState<{
    daysRemaining: number;
  } | null>(null);

  const navigate = useNavigate();
  const location = useLocation();

  const hasRedirected = useRef(false);
  const slowTimerRef = useRef<number | null>(null);

  // ============================================
  // CLEANUP WATCHDOG ON UNMOUNT
  // ============================================
  useEffect(() => {
    return () => {
      if (slowTimerRef.current !== null) {
        window.clearTimeout(slowTimerRef.current);
        slowTimerRef.current = null;
      }
    };
  }, []);

  // ============================================
  // SUCCESS MESSAGE FROM NAVIGATION STATE
  // ============================================
  useEffect(() => {
    if (location.state?.message) {
      setSuccessMessage(location.state.message);
      window.history.replaceState({}, document.title);
    }
  }, [location]);

  // ============================================
  // RESET FORM WHEN SWITCHING USER TYPE
  // ============================================
  useEffect(() => {
    setEmail('');
    setPassword('');
    setError(null);
    setSuccessMessage(null);
    setIsEmailConfirmation(false);
    setGateBlock(null);
    setTrialBanner(null);
    setSlowLogin(false);
    hasRedirected.current = false;
  }, [userType]);

  // ============================================
  // REDIRECT TO SEPARATE PORTALS
  // ============================================
  useEffect(() => {
    if (hasRedirected.current) return;

    if (userType === 'student') {
      hasRedirected.current = true;
      navigate('/student/login');
    } else if (userType === 'parent') {
      hasRedirected.current = true;
      navigate('/parent/login');
    }
  }, [userType, navigate]);

  // ============================================
  // INSTITUTION GATE — only for admin/teacher/lecturer
  // ============================================
  /**
   * Returns null block if the user is allowed to log in, or a GateBlock
   * describing why they are not.
   *
   * Roles NOT in GATED_ROLES (platform_admin, student, parent, etc.)
   * always bypass this check.
   */
  const checkInstitutionGate = async (
    userId: string,
    role: string | null | undefined
  ): Promise<{ block: GateBlock | null; trialDaysLeft: number | null }> => {
    // Only gate the roles we care about. Everyone else passes through.
    if (!role || !GATED_ROLES.includes(role as any)) {
      return { block: null, trialDaysLeft: null };
    }

    // Look up the user's institution via their profile
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('institution_id')
      .eq('id', userId)
      .maybeSingle();

    if (profileError) {
      console.warn('Gate: could not load profile:', profileError);
    }

    const institutionId = profile?.institution_id;

    // No institution attached → allow login (brand-new accounts, etc.).
    // You can tighten this later if every gated role must have an institution.
    if (!institutionId) {
      return { block: null, trialDaysLeft: null };
    }

    // ----- Primary path: read the computed effective status view -----
    const { data: statusRow, error: statusError } = await supabase
      .from('institution_effective_status')
      .select('effective_status, days_remaining, subscription_expires_at')
      .eq('id', institutionId)
      .maybeSingle<InstitutionGate>();

    if (statusError) {
      console.warn('Gate: could not load institution status:', statusError);
      // Fail open on transient read errors — do not lock out on a hiccup.
      return { block: null, trialDaysLeft: null };
    }

    // ----- Fallback path: view missing / returned nothing -----
    if (!statusRow) {
      const { data: rawInst } = await supabase
        .from('institutions')
        .select('subscription_status, subscription_expires_at, is_active')
        .eq('id', institutionId)
        .maybeSingle();

      if (!rawInst) {
        // Institution row is gone — allow (edge case, don't punish user).
        return { block: null, trialDaysLeft: null };
      }

      if (!rawInst.is_active) {
        return {
          block: {
            kind: 'disabled',
            title: 'Account Disabled',
            message:
              'Your institution account has been disabled by the platform administrator.',
            contactLine:
              'Please contact your school administrator or platform support.',
          },
          trialDaysLeft: null,
        };
      }

      if (rawInst.subscription_status === 'suspended') {
        return {
          block: {
            kind: 'suspended',
            title: 'Account Suspended',
            message:
              'Your institution account is currently suspended due to a policy or billing issue.',
            contactLine:
              'Please contact your school administrator or platform support.',
          },
          trialDaysLeft: null,
        };
      }

      const expires = rawInst.subscription_expires_at
        ? new Date(rawInst.subscription_expires_at).getTime()
        : 0;
      const isLive =
        ['trial', 'active'].includes(rawInst.subscription_status) &&
        expires > Date.now();

      if (!isLive) {
        return {
          block: {
            kind: 'expired',
            title: 'Subscription Expired',
            message:
              'Your institution’s subscription or free trial has ended.',
            contactLine:
              'Please ask your school administrator to renew to restore access.',
          },
          trialDaysLeft: null,
        };
      }

      const daysLeft =
        expires > 0
          ? Math.max(0, Math.ceil((expires - Date.now()) / 86_400_000))
          : null;
      return { block: null, trialDaysLeft: daysLeft };
    }

    // ----- Primary path: interpret the returned status -----
    const eff = statusRow.effective_status;

    if (eff === 'disabled') {
      return {
        block: {
          kind: 'disabled',
          title: 'Account Disabled',
          message:
            'Your institution account has been disabled by the platform administrator.',
          contactLine:
            'Please contact your school administrator or platform support.',
        },
        trialDaysLeft: null,
      };
    }

    if (eff === 'suspended') {
      return {
        block: {
          kind: 'suspended',
          title: 'Account Suspended',
          message:
            'Your institution account is currently suspended due to a policy or billing issue.',
          contactLine:
            'Please contact your school administrator or platform support.',
        },
        trialDaysLeft: null,
      };
    }

    if (eff === 'expired' || eff === 'inactive') {
      return {
        block: {
          kind: 'expired',
          title: 'Subscription Expired',
          message:
            'Your institution’s subscription or free trial has ended.',
          contactLine:
            'Please ask your school administrator to renew to restore access.',
        },
        trialDaysLeft: null,
      };
    }

    // 'trial' or 'active' → allowed
    return {
      block: null,
      trialDaysLeft: statusRow.days_remaining ?? null,
    };
  };

  // ============================================
  // LOGIN HANDLER
  // ============================================
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccessMessage(null);
    setIsEmailConfirmation(false);
    setGateBlock(null);
    setTrialBanner(null);
    setSlowLogin(false);

    // Start the 30-second slow-login watchdog
    if (slowTimerRef.current !== null) {
      window.clearTimeout(slowTimerRef.current);
    }
    slowTimerRef.current = window.setTimeout(() => {
      setSlowLogin(true);
    }, SLOW_LOGIN_THRESHOLD_MS);

    try {
      const cleanEmail = email.trim().toLowerCase();

      const { data, error: signInError } =
        await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });

      if (signInError) {
        if (signInError.message.includes('Email not confirmed')) {
          setIsEmailConfirmation(true);
          throw new Error(
            'Please verify your email address before logging in. Check your inbox for the confirmation link.'
          );
        }
        if (signInError.message.includes('Invalid login credentials')) {
          throw new Error('Invalid email or password. Please try again.');
        }
        throw signInError;
      }

      if (!data.user) {
        throw new Error('No user data returned');
      }

      console.log('✅ User logged in:', data.user.id);

      // ---- Confirm the session is actually persisted before continuing ----
      // This replaces the old `setTimeout(500)` hack. `getSession()` reads
      // from local storage synchronously in the default config, so it's
      // fast and reliable — no artificial delay needed.
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        throw new Error(
          'Session could not be established. Please refresh the page and try again.'
        );
      }

      // Fetch the role
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', data.user.id)
        .maybeSingle();

      if (profileError) {
        console.warn('Profile lookup error:', profileError);
      }

      const role = profile?.role;
      console.log('👤 User role:', role);

      // ---- INSTITUTION GATE (only for admin/teacher/lecturer) ----
      const { block, trialDaysLeft } = await checkInstitutionGate(
        data.user.id,
        role
      );

      if (block) {
        // Sign them out immediately — they should not hold a valid session
        // while the institution is not allowed to operate.
        await supabase.auth.signOut();
        setGateBlock(block);
        setLoading(false);
        return;
      }

      // If the institution is on an active trial, propagate days remaining
      // to the destination page for display.
      if (trialDaysLeft != null) {
        setTrialBanner({ daysRemaining: trialDaysLeft });
      }

      // ---- ROLE-BASED REDIRECT ----
      const navState = trialDaysLeft
        ? { trialDaysRemaining: trialDaysLeft }
        : undefined;

      switch (role) {
        case 'platform_admin':
          navigate('/platform-admin', { replace: true, state: navState });
          break;
        case 'institution_admin':
          navigate('/institution-admin', { replace: true, state: navState });
          break;
        case 'teacher':
          navigate('/teacher', { replace: true, state: navState });
          break;
        case 'lecturer':
          navigate('/lecturer', { replace: true, state: navState });
          break;
        case 'student':
          // Students are not gated here — allowed through.
          navigate('/exam', { replace: true });
          break;
        default:
          navigate('/platform-admin', { replace: true });
      }
    } catch (err: any) {
      console.error('Login error:', err);
      setError(err.message || 'Failed to sign in. Please try again.');
    } finally {
      if (slowTimerRef.current !== null) {
        window.clearTimeout(slowTimerRef.current);
        slowTimerRef.current = null;
      }
      setLoading(false);
    }
  };

  // ============================================
  // RESEND CONFIRMATION
  // ============================================
  const resendConfirmation = async () => {
    if (!email) {
      setError('Please enter your email address first');
      return;
    }

    setLoading(true);
    setError(null);
    setSuccessMessage(null);

    try {
      const { error: resendError } = await supabase.auth.resend({
        type: 'signup',
        email: email.trim().toLowerCase(),
      });

      if (resendError) throw resendError;

      setSuccessMessage(
        `✅ Confirmation email resent to ${email}. Please check your inbox.`
      );
      setIsEmailConfirmation(false);
    } catch (err: any) {
      setError(err.message || 'Failed to resend confirmation email');
    } finally {
      setLoading(false);
    }
  };

  const togglePasswordVisibility = () => setShowPassword(!showPassword);

  const handleUserTypeSelect = (type: UserType) => {
    hasRedirected.current = false;
    setUserType(type);
  };

  const goBack = () => {
    hasRedirected.current = false;
    setUserType(null);
  };

  // ============================================
  // RENDER: GATE BLOCK SCREEN
  // ============================================
  if (gateBlock) {
    return (
      <div className="auth-page">
        <div className="auth-container">
          <div className="auth-card">
            <div className="auth-header">
              <div className="login-logo-container">
                <img src="/logo.png" alt="JustCBT Logo" />
              </div>
              <h1>
                {gateBlock.kind === 'expired' && '⏰ '}
                {gateBlock.kind === 'suspended' && '🚫 '}
                {gateBlock.kind === 'disabled' && '🔒 '}
                {gateBlock.title}
              </h1>
              <p>{gateBlock.message}</p>
            </div>

            <div
              style={{
                background: '#fee2e2',
                border: '1px solid #fca5a5',
                color: '#991b1b',
                padding: 16,
                borderRadius: 12,
                marginBottom: 20,
                fontSize: '0.9rem',
                lineHeight: 1.5,
              }}
            >
              {gateBlock.contactLine}
            </div>

            <div
              style={{
                background: '#f8fafc',
                padding: 16,
                borderRadius: 12,
                fontSize: '0.85rem',
                color: '#475569',
                textAlign: 'left',
                marginBottom: 20,
              }}
            >
              <strong>What you can do:</strong>
              <ul style={{ margin: '8px 0 0 20px', padding: 0 }}>
                <li>
                  Contact your school administrator to renew the subscription.
                </li>
                <li>
                  If you believe this is a mistake, reach out to platform
                  support.
                </li>
                <li>Try again after the subscription has been restored.</li>
              </ul>
            </div>

            <button
              type="button"
              className="btn-full btn-primary"
              onClick={() => {
                setGateBlock(null);
                setPassword('');
                setUserType(null);
              }}
            >
              ← Back to Login
            </button>

            <div className="auth-footer-links" style={{ marginTop: 16 }}>
              <Link to="/" className="link-button">
                ← Back to Home
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ============================================
  // RENDER: REDIRECT LOADING (student / parent)
  // ============================================
  if (userType === 'student' || userType === 'parent') {
    return (
      <div className="auth-page">
        <div className="auth-container">
          <div
            className="auth-card"
            style={{ textAlign: 'center', padding: '40px' }}
          >
            <div
              className="spinner"
              style={{
                width: '40px',
                height: '40px',
                border: '4px solid #e5e7eb',
                borderTop: '4px solid #0284c7',
                borderRadius: '50%',
                animation: 'spin 0.8s linear infinite',
                margin: '0 auto 16px',
              }}
            ></div>
            <p style={{ color: '#475569' }}>
              Redirecting to {userType} login...
            </p>
            <style>{`
              @keyframes spin {
                0% { transform: rotate(0deg); }
                100% { transform: rotate(360deg); }
              }
            `}</style>
          </div>
        </div>
      </div>
    );
  }

  // ============================================
  // RENDER: ROLE SELECTION
  // ============================================
  if (userType === null) {
    return (
      <div className="auth-page">
        <div className="auth-container">
          <div className="auth-card role-selection">
            <div className="auth-header">
              <div className="login-logo-container">
                <img src="/logo.png" alt="JustCBT Logo" />
              </div>
              <h1>JustCBT</h1>
              <p>Choose your login type</p>
            </div>

            <div className="role-options">
              <button
                className="role-option"
                onClick={() => handleUserTypeSelect('staff')}
              >
                <div className="role-icon">👩‍🏫</div>
                <div className="role-info">
                  <h3>Admin / Staff</h3>
                  <p>Login with your email and password</p>
                </div>
                <span className="role-arrow">→</span>
              </button>

              <button
                className="role-option"
                onClick={() => handleUserTypeSelect('student')}
              >
                <div className="role-icon">🎓</div>
                <div className="role-info">
                  <h3>Student</h3>
                  <p>Login with your Student ID and PIN</p>
                </div>
                <span className="role-arrow">→</span>
              </button>

              <button
                className="role-option"
                onClick={() => handleUserTypeSelect('parent')}
              >
                <div className="role-icon">👨‍👩‍👧‍👦</div>
                <div className="role-info">
                  <h3>Parent</h3>
                  <p>Login with your Phone Number and Access Code</p>
                </div>
                <span className="role-arrow">→</span>
              </button>
            </div>

            <div className="auth-footer-links">
              <Link to="/" className="link-button">
                ← Back to Home
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ============================================
  // RENDER: STAFF/ADMIN LOGIN FORM
  // ============================================
  return (
    <div className="auth-page">
      <div className="auth-container">
        <div className="auth-card">
          <div className="auth-header">
            <button className="back-button" onClick={goBack} title="Go back">
              ←
            </button>
            <div className="login-logo-container">
              <img src="/logo.png" alt="JustCBT Logo" />
            </div>
            <h1>Admin / Staff Login</h1>
            <p>Sign in with your email and password</p>
          </div>

          {successMessage && (
            <div className="alert alert-success" role="alert">
              <span className="alert-icon">✅</span>
              <span>{successMessage}</span>
            </div>
          )}

          {/* Slow-login network warning */}
          {slowLogin && loading && (
            <div
              className="alert alert-warning"
              role="alert"
              style={{
                background: '#fef3c7',
                border: '1px solid #fcd34d',
                color: '#92400e',
              }}
            >
              <span className="alert-icon">⚠️</span>
              <span>
                Sorry, this is taking longer than usual — this is usually
                caused by a <strong>network issue</strong>. Kindly{' '}
                <strong>refresh the page</strong> and try signing in again.
              </span>
            </div>
          )}

          {/* Trial days-remaining hint shown if available */}
          {trialBanner && (
            <div
              className="alert alert-info"
              role="alert"
              style={{ background: '#e0f2fe', color: '#0369a1' }}
            >
              <span className="alert-icon">🎁</span>
              <span>
                Your institution is on a free trial —{' '}
                <strong>
                  {trialBanner.daysRemaining}{' '}
                  {trialBanner.daysRemaining === 1 ? 'day' : 'days'}
                </strong>{' '}
                remaining.
              </span>
            </div>
          )}

          <form onSubmit={handleLogin} className="auth-form">
            <div className="form-group">
              <label htmlFor="email">Email Address</label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="your@email.com"
                autoComplete="email"
              />
            </div>

            <div className="form-group">
              <label htmlFor="password">Password</label>
              <div className="password-input-wrapper">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  placeholder="••••••••"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={togglePasswordVisibility}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? '👁️' : '👁️‍🗨️'}
                </button>
              </div>
            </div>

            <div className="auth-options">
              <Link to="/forgot-password" className="forgot-link">
                Forgot password?
              </Link>
            </div>

            {error && (
              <div className="alert alert-error" role="alert">
                <span className="alert-icon">❌</span>
                <span>{error}</span>
              </div>
            )}

            {isEmailConfirmation && (
              <div style={{ marginTop: '-8px' }}>
                <button
                  type="button"
                  onClick={resendConfirmation}
                  disabled={loading}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#0284c7',
                    fontWeight: '600',
                    cursor: 'pointer',
                    fontSize: '0.9rem',
                    textDecoration: 'underline',
                  }}
                >
                  {loading ? 'Sending...' : 'Resend confirmation email'}
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn-full btn-primary"
            >
              {loading
                ? slowLogin
                  ? 'Still working… please refresh'
                  : 'Signing in...'
                : 'Sign In'}
            </button>
          </form>

          <div className="auth-footer">
            Don't have an account? <Link to="/register">Sign up</Link>
          </div>

          <div className="auth-footer-links">
            <button onClick={goBack} className="link-button">
              ← Choose different login type
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;