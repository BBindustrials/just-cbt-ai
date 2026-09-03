/* eslint-disable react-hooks/set-state-in-effect */
import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { supabase } from '../../services/supabase/supabaseClient';
import './AuthPage.css';

type UserType = 'student' | 'staff' | 'parent' | null;

const LoginPage: React.FC = () => {
  const [userType, setUserType] = useState<UserType>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isEmailConfirmation, setIsEmailConfirmation] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  
  // Use refs to prevent infinite loops
  const hasRedirected = useRef(false);
  const isMounted = useRef(true);

  // Check for success message from navigation state
  useEffect(() => {
    if (location.state?.message) {
      setSuccessMessage(location.state.message);
      // Clear the state after showing
      window.history.replaceState({}, document.title);
    }
  }, [location]);

  // Reset form when switching user type
  useEffect(() => {
    setEmail('');
    setPassword('');
    setError(null);
    setSuccessMessage(null);
    setIsEmailConfirmation(false);
    // Reset redirect flag when user type changes
    hasRedirected.current = false;
  }, [userType]);

  // Handle redirects based on user type - FIXED with ref to prevent loops
  useEffect(() => {
    // Only redirect once per user type selection
    if (hasRedirected.current) return;
    
    if (userType === 'student') {
      hasRedirected.current = true;
      navigate('/student/login');
    } else if (userType === 'parent') {
      hasRedirected.current = true;
      navigate('/parent/login');
    }
  }, [userType, navigate]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      isMounted.current = false;
    };
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccessMessage(null);
    setIsEmailConfirmation(false);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        // Handle specific error cases
        if (error.message.includes('Email not confirmed')) {
          setIsEmailConfirmation(true);
          throw new Error('Please verify your email address before logging in. Check your inbox for the confirmation link.');
        }
        if (error.message.includes('Invalid login credentials')) {
          throw new Error('Invalid email or password. Please try again.');
        }
        throw error;
      }

      if (!data.user) {
        throw new Error('No user data returned');
      }

      console.log('✅ User logged in:', data.user.id);

      // Check if user has a profile
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', data.user.id)
        .single();

      if (profileError) {
        console.error('Profile error:', profileError);
        // If no profile, redirect to platform admin (default)
        navigate('/platform-admin');
        return;
      }

      const role = profile?.role;
      console.log('👤 User role:', role);

      // Redirect based on role
      switch (role) {
        case 'platform_admin':
          navigate('/platform-admin');
          break;
        case 'institution_admin':
          navigate('/institution-admin');
          break;
        case 'teacher':
          navigate('/teacher');
          break;
        case 'lecturer':
          navigate('/lecturer');
          break;
        case 'student':
          navigate('/exam');
          break;
        default:
          // If role is unknown, redirect to platform admin
          navigate('/platform-admin');
      }
    } catch (err: any) {
      console.error('Login error:', err);
      if (isMounted.current) {
        setError(err.message || 'Failed to sign in. Please try again.');
      }
    } finally {
      if (isMounted.current) {
        setLoading(false);
      }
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
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: email,
      });

      if (error) {
        throw error;
      }

      if (isMounted.current) {
        setSuccessMessage(`✅ Confirmation email resent to ${email}. Please check your inbox.`);
        setIsEmailConfirmation(false);
      }
    } catch (err: any) {
      if (isMounted.current) {
        setError(err.message || 'Failed to resend confirmation email');
      }
    } finally {
      if (isMounted.current) {
        setLoading(false);
      }
    }
  };

  const togglePasswordVisibility = () => {
    setShowPassword(!showPassword);
  };

  const handleUserTypeSelect = (type: UserType) => {
    // Reset redirect flag before setting new user type
    hasRedirected.current = false;
    setUserType(type);
  };

  const goBack = () => {
    // Reset redirect flag when going back
    hasRedirected.current = false;
    setUserType(null);
  };

  // If student or parent is selected, redirect will happen via useEffect
  if (userType === 'student' || userType === 'parent') {
    return (
      <div className="auth-page">
        <div className="auth-container">
          <div className="auth-card" style={{ textAlign: 'center', padding: '40px' }}>
            <div className="spinner" style={{
              width: '40px',
              height: '40px',
              border: '4px solid #e5e7eb',
              borderTop: '4px solid #0284c7',
              borderRadius: '50%',
              animation: 'spin 0.8s linear infinite',
              margin: '0 auto 16px'
            }}></div>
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

  // Show role selection screen if no user type selected
  if (userType === null) {
    return (
      <div className="auth-page">
        <div className="auth-container">
          <div className="auth-card role-selection">
            {/* Header with Logo */}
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

  // Staff/Admin Login Form
  return (
    <div className="auth-page">
      <div className="auth-container">
        <div className="auth-card">
          {/* Header */}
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

          {/* Success Message */}
          {successMessage && (
            <div className="alert alert-success" role="alert">
              <span className="alert-icon">✅</span>
              <span>{successMessage}</span>
            </div>
          )}

          {/* Login Form */}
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
                    textDecoration: 'underline'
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
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          {/* Footer */}
          <div className="auth-footer">
            Don't have an account?{' '}
            <Link to="/register">Sign up</Link>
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