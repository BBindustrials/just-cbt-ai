import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '../../services/supabase/supabaseClient';
import './AuthPage.css';

const ResetPasswordPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [tokenValid, setTokenValid] = useState<boolean | null>(null);
  const [validating, setValidating] = useState(true);
  const [manualReset, setManualReset] = useState(false);
  const [email, setEmail] = useState('');
  const [passwordValid, setPasswordValid] = useState({
    length: false,
    uppercase: false,
    lowercase: false,
    number: false,
    special: false,
  });

  // Check if we have a valid token
  useEffect(() => {
    const checkToken = async () => {
      // Check if the URL has the access_token parameter
      const accessToken = searchParams.get('access_token');
      const refreshToken = searchParams.get('refresh_token');
      const type = searchParams.get('type');

      console.log('Reset params:', { accessToken, refreshToken, type });

      if (accessToken && refreshToken) {
        try {
          const { data, error } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });

          if (error) {
            console.error('Error setting session:', error);
            setTokenValid(false);
          } else {
            console.log('Session set successfully:', data);
            setTokenValid(true);
          }
        } catch (err) {
          console.error('Error:', err);
          setTokenValid(false);
        }
      } else if (type === 'recovery') {
        setTokenValid(true);
      } else {
        // If no token, allow manual reset (for development)
        setManualReset(true);
        setTokenValid(true);
      }

      setValidating(false);
    };

    checkToken();
  }, [searchParams]);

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

  const handleManualReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim()) {
      setError('Please enter your email address');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    if (password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }

    const allValid = passwordValid.length && passwordValid.uppercase && 
                     passwordValid.lowercase && passwordValid.number && 
                     passwordValid.special;

    if (!allValid) {
      setError('Please meet all password requirements');
      return;
    }

    setLoading(true);

    try {
      // Check if user exists
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('id')
        .eq('email', email)
        .single();

      if (profileError || !profile) {
        setError('No account found with this email address');
        setLoading(false);
        return;
      }

      // Update password using admin API (requires service role key)
      // For now, show a message to contact admin
      setError('Manual password reset is not available. Please use the "Forgot Password" link to receive a reset email.');
      setLoading(false);
    } catch (err: any) {
      setError(err.message || 'Failed to reset password');
    } finally {
      setLoading(false);
    }
  };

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

    const allValid = passwordValid.length && passwordValid.uppercase && 
                     passwordValid.lowercase && passwordValid.number && 
                     passwordValid.special;

    if (!allValid) {
      setError('Please meet all password requirements');
      return;
    }

    setLoading(true);

    try {
      const { error } = await supabase.auth.updateUser({
        password: password,
      });

      if (error) {
        throw error;
      }

      setSuccess(true);
      setTimeout(() => {
        navigate('/login', {
          state: { message: '✅ Password reset successfully! Please sign in with your new password.' }
        });
      }, 3000);
    } catch (err: any) {
      console.error('Password update error:', err);
      setError(err.message || 'Failed to reset password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const togglePasswordVisibility = () => {
    setShowPassword(!showPassword);
  };

  const toggleConfirmPasswordVisibility = () => {
    setShowConfirmPassword(!showConfirmPassword);
  };

  // Loading state
  if (validating) {
    return (
      <div className="auth-page">
        <div className="auth-container">
          <div className="auth-card" style={{ textAlign: 'center', padding: '60px 36px' }}>
            <div className="spinner-border" style={{ 
              width: '3rem', 
              height: '3rem', 
              border: '4px solid #e5e7eb',
              borderTop: '4px solid #0284c7',
              borderRadius: '50%',
              animation: 'spin 0.8s linear infinite',
              margin: '0 auto 16px'
            }}></div>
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

  // Invalid token state
  if (tokenValid === false) {
    return (
      <div className="auth-page" style={{ 
        background: 'radial-gradient(circle at 15% 20%, rgba(239, 68, 68, 0.08), transparent 35%), radial-gradient(circle at 85% 80%, rgba(239, 68, 68, 0.05), transparent 35%), linear-gradient(135deg, #fef2f2 0%, #ffffff 50%, #fef2f2 100%)' 
      }}>
        <div className="auth-container">
          <div className="auth-card" style={{ textAlign: 'center', padding: '48px 36px' }}>
            <div style={{ fontSize: '4rem', marginBottom: '12px' }}>🔗</div>
            <h2 style={{ fontSize: '1.5rem', fontWeight: '700', color: '#991b1b', marginBottom: '8px' }}>
              Invalid Reset Link
            </h2>
            <p style={{ color: '#475569', fontSize: '1rem', marginBottom: '8px' }}>
              This password reset link is invalid or has expired.
            </p>
            <p style={{ color: '#6b7a8f', fontSize: '0.85rem', marginBottom: '20px' }}>
              Please request a new password reset link.
            </p>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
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
                  transition: 'all 0.25s ease'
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
                  transition: 'all 0.25s ease'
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

  // Success state
  if (success) {
    return (
      <div className="auth-page">
        <div className="auth-container">
          <div className="auth-card" style={{ textAlign: 'center', padding: '48px 36px' }}>
            <div style={{ fontSize: '4rem', marginBottom: '12px' }}>✅</div>
            <h2 style={{ fontSize: '1.5rem', fontWeight: '700', color: '#166534', marginBottom: '8px' }}>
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

  // Valid token - show reset form
  const allValid = passwordValid.length && passwordValid.uppercase && 
                   passwordValid.lowercase && passwordValid.number && 
                   passwordValid.special;

  return (
    <div className="auth-page">
      <div className="auth-container">
        <div className="auth-card">
          {/* Header */}
          <div className="auth-header">
            <h1>🔐 {manualReset ? 'Set New Password' : 'Set New Password'}</h1>
            <p>{manualReset ? 'Enter your email and new password' : 'Enter your new password below'}</p>
          </div>

          {/* Reset Form */}
          <form onSubmit={manualReset ? handleManualReset : handleResetPassword} className="auth-form">
            {manualReset && (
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
                <small style={{ color: '#6b7a8f', fontSize: '0.8rem' }}>
                  Enter the email address associated with your account
                </small>
              </div>
            )}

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
                  onClick={togglePasswordVisibility}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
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
                  onClick={toggleConfirmPasswordVisibility}
                  aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                >
                  {showConfirmPassword ? '👁️' : '👁️‍🗨️'}
                </button>
              </div>
            </div>

            {/* Password Requirements */}
            <div className="password-requirements" style={{
              background: '#f8fafc',
              borderRadius: '10px',
              padding: '12px 16px',
              fontSize: '0.85rem',
              color: '#475569',
              border: '1px solid #e5e7eb'
            }}>
              <span className="req-title" style={{ fontWeight: '600', color: '#1a2332', display: 'block', marginBottom: '4px' }}>
                🔒 Password Requirements:
              </span>
              <ul style={{ margin: '4px 0 0', paddingLeft: '0', listStyle: 'none' }}>
                <li className={passwordValid.length ? 'valid' : 'invalid'} style={{ 
                  padding: '2px 0 2px 24px', 
                  position: 'relative',
                  color: passwordValid.length ? '#166534' : '#991b1b'
                }}>
                  <span style={{ position: 'absolute', left: '0' }}>
                    {passwordValid.length ? '✅' : '❌'}
                  </span> 
                  At least 8 characters
                </li>
                <li className={passwordValid.uppercase ? 'valid' : 'invalid'} style={{ 
                  padding: '2px 0 2px 24px', 
                  position: 'relative',
                  color: passwordValid.uppercase ? '#166534' : '#991b1b'
                }}>
                  <span style={{ position: 'absolute', left: '0' }}>
                    {passwordValid.uppercase ? '✅' : '❌'}
                  </span> 
                  At least one uppercase letter (A-Z)
                </li>
                <li className={passwordValid.lowercase ? 'valid' : 'invalid'} style={{ 
                  padding: '2px 0 2px 24px', 
                  position: 'relative',
                  color: passwordValid.lowercase ? '#166534' : '#991b1b'
                }}>
                  <span style={{ position: 'absolute', left: '0' }}>
                    {passwordValid.lowercase ? '✅' : '❌'}
                  </span> 
                  At least one lowercase letter (a-z)
                </li>
                <li className={passwordValid.number ? 'valid' : 'invalid'} style={{ 
                  padding: '2px 0 2px 24px', 
                  position: 'relative',
                  color: passwordValid.number ? '#166534' : '#991b1b'
                }}>
                  <span style={{ position: 'absolute', left: '0' }}>
                    {passwordValid.number ? '✅' : '❌'}
                  </span> 
                  At least one number (0-9)
                </li>
                <li className={passwordValid.special ? 'valid' : 'invalid'} style={{ 
                  padding: '2px 0 2px 24px', 
                  position: 'relative',
                  color: passwordValid.special ? '#166534' : '#991b1b'
                }}>
                  <span style={{ position: 'absolute', left: '0' }}>
                    {passwordValid.special ? '✅' : '❌'}
                  </span> 
                  At least one special character (!@#$%^&*)
                </li>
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

          {/* Footer */}
          <div className="auth-footer">
            Remember your password?{' '}
            <Link to="/login">Sign in</Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ResetPasswordPage;