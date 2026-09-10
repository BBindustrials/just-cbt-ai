import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../../services/supabase/supabaseClient';
import './AuthPage.css';

const ResetPasswordPage: React.FC = () => {
  const navigate = useNavigate();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [validating, setValidating] = useState(true);
  const [tokenValid, setTokenValid] = useState<boolean | null>(null);
  const [passwordValid, setPasswordValid] = useState({
    length: false,
    uppercase: false,
    lowercase: false,
    number: false,
    special: false,
  });

  // ============================================
  // Handle both Implicit Flow (#access_token) and PKCE Flow (?code=)
  // ============================================
  useEffect(() => {
    const validateResetLink = async () => {
      try {
        // PKCE Flow: Check for ?code= in query string
        const params = new URLSearchParams(window.location.search);
        const code = params.get('code');

        if (code) {
          console.log('🔐 Detected PKCE flow with code');
          const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
          if (exchangeError) {
            console.error('Exchange code error:', exchangeError);
            setTokenValid(false);
          } else {
            setTokenValid(true);
          }
          setValidating(false);
          return;
        }

        // Implicit Flow: Check for #access_token in hash
        const hash = window.location.hash.substring(1); // remove leading #
        const hashParams = new URLSearchParams(hash);
        const accessToken = hashParams.get('access_token');
        const refreshToken = hashParams.get('refresh_token');
        const type = hashParams.get('type');
        const errorCode = hashParams.get('error_code');
        const errorDescription = hashParams.get('error_description');

        // Handle expired/invalid links
        if (errorCode) {
          console.error('Link error:', errorCode, errorDescription);
          setTokenValid(false);
          setValidating(false);
          return;
        }

        if (accessToken && refreshToken && type === 'recovery') {
          console.log('🔐 Detected implicit flow with tokens');
          const { error: sessionError } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });

          if (sessionError) {
            console.error('Set session error:', sessionError);
            setTokenValid(false);
          } else {
            setTokenValid(true);
          }
          setValidating(false);
          return;
        }

        // Check if there's already an active session (e.g., user reloaded page)
        const { data: { session } } = await supabase.auth.getSession();
        if (session) {
          console.log('✅ Active session found');
          setTokenValid(true);
          setValidating(false);
          return;
        }

        // No valid token found
        console.warn('⚠️ No valid token found');
        setTokenValid(false);
        setValidating(false);
      } catch (err) {
        console.error('Validation error:', err);
        setTokenValid(false);
        setValidating(false);
      }
    };

    validateResetLink();
  }, []);

  // Password validation
  useEffect(() => {
    setPasswordValid({
      length: password.length >= 8,
      uppercase: /[A-Z]/.test(password),
      lowercase: /[a-z]/.test(password),
      number: /[0-9]/.test(password),
      special: /[!@#$%^&*(),.?":{}|<>]/.test(password),
    });
  }, [password]);

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    if (password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }

    const allValid =
      passwordValid.length &&
      passwordValid.uppercase &&
      passwordValid.lowercase &&
      passwordValid.number &&
      passwordValid.special;

    if (!allValid) {
      setError('Please meet all password requirements');
      return;
    }

    setLoading(true);

    try {
      const { error: updateError } = await supabase.auth.updateUser({
        password: password,
      });

      if (updateError) throw updateError;

      setSuccess(true);

      // Sign out after password reset so they can log in fresh
      await supabase.auth.signOut();

      setTimeout(() => {
        navigate('/login', {
          state: {
            message: '✅ Password reset successfully! Please sign in with your new password.',
          },
        });
      }, 2500);
    } catch (err: any) {
      console.error('Password update error:', err);
      setError(err.message || 'Failed to reset password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // ============================================
  // LOADING STATE
  // ============================================
  if (validating) {
    return (
      <div className="auth-page">
        <div className="auth-container">
          <div className="auth-card" style={{ textAlign: 'center', padding: '60px 36px' }}>
            <div
              className="spinner-border"
              style={{
                width: '3rem',
                height: '3rem',
                border: '4px solid #e5e7eb',
                borderTop: '4px solid #0284c7',
                borderRadius: '50%',
                animation: 'spin 0.8s linear infinite',
                margin: '0 auto 16px',
              }}
            ></div>
            <p style={{ color: '#475569', fontSize: '1rem' }}>Validating reset link...</p>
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
  // INVALID TOKEN STATE
  // ============================================
  if (tokenValid === false) {
    return (
      <div
        className="auth-page"
        style={{
          background:
            'radial-gradient(circle at 15% 20%, rgba(239, 68, 68, 0.08), transparent 35%), radial-gradient(circle at 85% 80%, rgba(239, 68, 68, 0.05), transparent 35%), linear-gradient(135deg, #fef2f2 0%, #ffffff 50%, #fef2f2 100%)',
        }}
      >
        <div className="auth-container">
          <div className="auth-card" style={{ textAlign: 'center', padding: '48px 36px' }}>
            <div style={{ fontSize: '4rem', marginBottom: '12px' }}>🔗</div>
            <h2
              style={{
                fontSize: '1.5rem',
                fontWeight: '700',
                color: '#991b1b',
                marginBottom: '8px',
              }}
            >
              Invalid Reset Link
            </h2>
            <p style={{ color: '#475569', fontSize: '1rem', marginBottom: '8px' }}>
              This password reset link is invalid or has expired.
            </p>
            <p style={{ color: '#6b7a8f', fontSize: '0.85rem', marginBottom: '20px' }}>
              Please request a new password reset link.
            </p>
            <div
              style={{
                display: 'flex',
                gap: '12px',
                justifyContent: 'center',
                flexWrap: 'wrap',
              }}
            >
              <button
                onClick={() => navigate('/forgot-password')}
                className="btn-primary"
                style={{
                  padding: '12px 24px',
                  borderRadius: '12px',
                  border: 'none',
                  background: 'linear-gradient(135deg, #0284c7, #38bdf8)',
                  color: '#ffffff',
                  fontWeight: '600',
                  cursor: 'pointer',
                }}
              >
                Request New Link
              </button>
              <button
                onClick={() => navigate('/login')}
                className="btn-secondary"
                style={{
                  padding: '12px 24px',
                  borderRadius: '12px',
                  border: '1px solid #d1d5db',
                  background: '#ffffff',
                  color: '#1a2332',
                  fontWeight: '600',
                  cursor: 'pointer',
                }}
              >
                Back to Login
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ============================================
  // SUCCESS STATE
  // ============================================
  if (success) {
    return (
      <div className="auth-page">
        <div className="auth-container">
          <div className="auth-card" style={{ textAlign: 'center', padding: '48px 36px' }}>
            <div style={{ fontSize: '4rem', marginBottom: '12px' }}>✅</div>
            <h2
              style={{
                fontSize: '1.5rem',
                fontWeight: '700',
                color: '#166534',
                marginBottom: '8px',
              }}
            >
              Password Reset Successful!
            </h2>
            <p style={{ color: '#475569', fontSize: '1rem' }}>
              Your password has been updated. Redirecting to login...
            </p>
          </div>
        </div>
      </div>
    );
  }

  // ============================================
  // VALID TOKEN - SHOW FORM
  // ============================================
  const allValid =
    passwordValid.length &&
    passwordValid.uppercase &&
    passwordValid.lowercase &&
    passwordValid.number &&
    passwordValid.special;

  return (
    <div className="auth-page">
      <div className="auth-container">
        <div className="auth-card">
          <div className="auth-header">
            <h1>🔐 Set New Password</h1>
            <p>Enter your new password below</p>
          </div>

          <form onSubmit={handleResetPassword} className="auth-form">
            <div className="form-group">
              <label htmlFor="password">New Password *</label>
              <div className="password-input-wrapper">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  placeholder="Min 8 characters"
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? '👁️' : '👁️‍🗨️'}
                </button>
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="confirmPassword">Confirm Password *</label>
              <div className="password-input-wrapper">
                <input
                  id="confirmPassword"
                  type={showConfirmPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  placeholder="Re-enter password"
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                >
                  {showConfirmPassword ? '👁️' : '👁️‍🗨️'}
                </button>
              </div>
            </div>

            <div
              className="password-requirements"
              style={{
                background: '#f8fafc',
                borderRadius: '10px',
                padding: '12px 16px',
                fontSize: '0.85rem',
                color: '#475569',
                border: '1px solid #e5e7eb',
              }}
            >
              <span
                className="req-title"
                style={{
                  fontWeight: '600',
                  color: '#1a2332',
                  display: 'block',
                  marginBottom: '4px',
                }}
              >
                🔒 Password Requirements:
              </span>
              <ul style={{ margin: '4px 0 0', paddingLeft: '0', listStyle: 'none' }}>
                {[
                  { valid: passwordValid.length, text: 'At least 8 characters' },
                  { valid: passwordValid.uppercase, text: 'At least one uppercase letter (A-Z)' },
                  { valid: passwordValid.lowercase, text: 'At least one lowercase letter (a-z)' },
                  { valid: passwordValid.number, text: 'At least one number (0-9)' },
                  {
                    valid: passwordValid.special,
                    text: 'At least one special character (!@#$%^&*)',
                  },
                ].map((rule, i) => (
                  <li
                    key={i}
                    style={{
                      padding: '2px 0 2px 24px',
                      position: 'relative',
                      color: rule.valid ? '#166534' : '#991b1b',
                    }}
                  >
                    <span style={{ position: 'absolute', left: '0' }}>
                      {rule.valid ? '✅' : '❌'}
                    </span>
                    {rule.text}
                  </li>
                ))}
              </ul>
            </div>

            {error && (
              <div className="alert alert-error" role="alert">
                <span className="alert-icon">❌</span>
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !allValid || password !== confirmPassword}
              className="btn-full btn-primary"
            >
              {loading ? 'Resetting...' : 'Reset Password'}
            </button>
          </form>

          <div className="auth-footer">
            Remember your password? <Link to="/login">Sign in</Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ResetPasswordPage;