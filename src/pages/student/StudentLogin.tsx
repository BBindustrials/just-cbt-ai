/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, useEffect } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { supabase } from '../../services/supabase/supabaseClient';
import './StudentLogin.css';

export const StudentLogin = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (location.state?.message) {
      setSuccessMessage(location.state.message);
      window.history.replaceState({}, document.title);
    }
  }, [location]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const cleanEmail = email.trim().toLowerCase();
      console.log('🔍 Attempting login for:', cleanEmail);

      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password: password,
      });

      if (signInError) {
        console.error('Sign in error:', signInError);
        if (signInError.message.includes('Email not confirmed')) {
          setError('Please verify your email address first. Check your inbox.');
        } else if (signInError.message.includes('Invalid login credentials')) {
          setError('Invalid email or password. Please try again.');
        } else {
          setError(signInError.message);
        }
        setLoading(false);
        return;
      }

      if (!data.user) {
        setError('Failed to login. Please try again.');
        setLoading(false);
        return;
      }

      console.log('✅ User logged in:', data.user);

      // Get user profile to verify role
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', data.user.id)
        .single();

      if (profileError) {
        console.error('Profile error:', profileError);
        setError('Could not retrieve user profile.');
        setLoading(false);
        return;
      }

      if (profile.role !== 'student') {
        setError('This account is not a student account.');
        await supabase.auth.signOut();
        setLoading(false);
        return;
      }

      console.log('✅ Student verified, redirecting to dashboard');

      // Navigate to student dashboard
      navigate('/exam/dashboard', {
        state: {
          message: `Welcome back!`,
        },
      });

    } catch (err: any) {
      console.error('Login error:', err);
      setError(err.message || 'Failed to login. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="student-login-page">
      
      {/* BACKGROUND SVG DECORATIONS */}
      <div className="student-bg-shapes">
        <div className="student-shape-square-1"></div>
        <div className="student-shape-square-2"></div>
        <div className="student-shape-ring"></div>
      </div>

      <div className="student-login-container">
        <div className="student-login-card">
          
          {/* Back Button */}
          <Link to="/login" className="back-button" title="Go back">
            ←
          </Link>

          <div className="login-header">
            {/* Added JustCBT Logo */}
            <div className="login-logo-container">
              <img src="/logo.png" alt="JustCBT Logo" />
            </div>
            <h1>Student Login</h1>
            <p>Enter your email and password to access your exams</p>
          </div>

          {successMessage && (
            <div className="alert alert-success">
              <span className="alert-icon">✅</span>
              <span>{successMessage}</span>
            </div>
          )}

          {error && (
            <div className="alert alert-error">
              <span className="alert-icon">❌</span>
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="login-form">
            <div className="form-group">
              <label htmlFor="email">Email Address</label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="firstname.lastname@justcbt.com"
                autoComplete="email"
              />
              <small className="form-hint">
                Your student email from your school
              </small>
            </div>

            <div className="form-group">
              <label htmlFor="password">Password</label>
              <div className="pin-input-wrapper">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  placeholder="Enter your password"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="pin-toggle"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? '👁️' : '👁️‍🗨️'}
                </button>
              </div>
              <small className="form-hint">
                Your password was provided by your school
              </small>
            </div>

            <button
              type="submit"
              disabled={loading || !email || !password}
              className="btn-login"
            >
              {loading ? (
                <>
                  <span className="spinner-small"></span>
                  Signing in...
                </>
              ) : (
                '🚀 Login to Exam Portal'
              )}
            </button>
          </form>

          <div className="login-footer">
            <p>
              <span className="info-icon">ℹ️</span>
              This is a secure portal. Your activity is monitored and logged.
            </p>
            <Link to="/" className="back-link">← Back to Home</Link>
          </div>
        </div>
      </div>
    </div>
  );
};