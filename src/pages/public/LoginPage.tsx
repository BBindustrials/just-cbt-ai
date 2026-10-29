/* eslint-disable react-hooks/set-state-in-effect */
import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { supabase } from '../../services/supabase/supabaseClient';
import './AuthPage.css';

type UserType = 'student' | 'staff' | 'parent' | null;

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
  const [slowLogin, setSlowLogin] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();

  const hasRedirected = useRef(false);
  const slowTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (slowTimerRef.current !== null) {
        window.clearTimeout(slowTimerRef.current);
        slowTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (location.state?.message) {
      setSuccessMessage(location.state.message);
      window.history.replaceState({}, document.title);
    }
  }, [location]);

  useEffect(() => {
    setEmail('');
    setPassword('');
    setError(null);
    setSuccessMessage(null);
    setIsEmailConfirmation(false);
    setSlowLogin(false);
    hasRedirected.current = false;
  }, [userType]);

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

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccessMessage(null);
    setIsEmailConfirmation(false);
    setSlowLogin(false);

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
            'Please verify your email address before logging in. Check your inbox for the confirmation link.',
          );
        }
        if (signInError.message.includes('Invalid login credentials')) {
          throw new Error('Invalid email or password. Please try again.');
        }
        throw signInError;
      }

      if (!data.user) throw new Error('No user data returned');

      console.log('✅ User logged in:', data.user.id);

      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        throw new Error(
          'Session could not be established. Please refresh the page and try again.',
        );
      }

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

      // ✅ NO GATE CHECK HERE. The dashboard's <InstitutionGate>
      //    will handle it after navigation. This is why there is no
      //    signOut() in this function anymore.

      switch (role) {
        case 'platform_admin':
          navigate('/platform-admin', { replace: true });
          break;
        case 'institution_admin':
          navigate('/institution-admin', { replace: true });
          break;
        case 'teacher':
          navigate('/teacher', { replace: true });
          break;
        case 'lecturer':
          navigate('/lecturer', { replace: true });
          break;
        case 'student':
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
        `✅ Confirmation email resent to ${email}. Please check your inbox.`,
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

  if (userType === 'student' || userType === 'parent') {
    return (
      <div className="auth-page">
        <div className="auth-container">
          <div className="auth-card" style={{ textAlign: 'center', padding: '40px' }}>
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
            <p style={{ color: '#475569' }}>Redirecting to {userType} login...</p>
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
              <button className="role-option" onClick={() => handleUserTypeSelect('staff')}>
                <div className="role-icon">👩‍🏫</div>
                <div className="role-info">
                  <h3>Admin / Staff</h3>
                  <p>Login with your email and password</p>
                </div>
                <span className="role-arrow">→</span>
              </button>

              <button className="role-option" onClick={() => handleUserTypeSelect('student')}>
                <div className="role-icon">🎓</div>
                <div className="role-info">
                  <h3>Student</h3>
                  <p>Login with your Student ID and PIN</p>
                </div>
                <span className="role-arrow">→</span>
              </button>

              <button className="role-option" onClick={() => handleUserTypeSelect('parent')}>
                <div className="role-icon">👨‍👩‍👧‍👦</div>
                <div className="role-info">
                  <h3>Parent</h3>
                  <p>Login with your Phone Number and Access Code</p>
                </div>
                <span className="role-arrow">→</span>
              </button>
            </div>

            <div className="auth-footer-links">
              <Link to="/" className="link-button">← Back to Home</Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-page">
      <div className="auth-container">
        <div className="auth-card">
          <div className="auth-header">
            <button className="back-button" onClick={goBack} title="Go back">←</button>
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

          {slowLogin && loading && (
            <div
              className="alert alert-warning"
              role="alert"
              style={{ background: '#fef3c7', border: '1px solid #fcd34d', color: '#92400e' }}
            >
              <span className="alert-icon">⚠️</span>
              <span>
                Sorry, this is taking longer than usual — this is usually caused
                by a <strong>network issue</strong>. Kindly{' '}
                <strong>refresh the page</strong> and try signing in again.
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
              <Link to="/forgot-password" className="forgot-link">Forgot password?</Link>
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

            <button type="submit" disabled={loading} className="btn-full btn-primary">
              {loading ? (slowLogin ? 'Still working… please refresh' : 'Signing in...') : 'Sign In'}
            </button>
          </form>

          <div className="auth-footer">
            Don't have an account? <Link to="/register">Sign up</Link>
          </div>

          <div className="auth-footer-links">
            <button onClick={goBack} className="link-button">← Choose different login type</button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;