import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../../services/supabase/supabaseClient';
import './AuthPage.css';

const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [showSecurityQuestion, setShowSecurityQuestion] = useState(false);
  const [securityAnswer, setSecurityAnswer] = useState('');
  const navigate = useNavigate();

  const handleCheckUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    if (!email.trim()) {
      setError('Please enter your email address');
      setLoading(false);
      return;
    }

    try {
      // Check if user exists in profiles - use array response, not .single()
      const { data: profiles, error: profileError } = await supabase
        .from('profiles')
        .select('id, email, first_name, last_name')
        .eq('email', email);

      if (profileError) {
        console.error('Profile error:', profileError);
        setError('Failed to verify user. Please try again.');
        setLoading(false);
        return;
      }

      // Check if any profiles were found
      if (!profiles || profiles.length === 0) {
        setError('No account found with this email address');
        setLoading(false);
        return;
      }

      // User exists - show security question
      const user = profiles[0];
      console.log('User found:', user);
      
      setShowSecurityQuestion(true);
      setError(null);
    } catch (err: any) {
      console.error('Error:', err);
      setError(err.message || 'Failed to verify user');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    // Simple verification
    if (securityAnswer.toLowerCase() !== 'yes') {
      setError('Please type "yes" to confirm you want to reset your password');
      setLoading(false);
      return;
    }

    try {
      // Try to send password reset email
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });

      if (error) {
        console.error('Reset password error:', error);
        
        // If email sending fails, provide helpful message
        if (error.message.includes('Email')) {
          setError('Email service is not configured. Please contact support to reset your password.');
        } else {
          throw error;
        }
        setLoading(false);
        return;
      }

      setSuccess(true);
    } catch (err: any) {
      console.error('Password reset error:', err);
      setError('Unable to send reset email. Please contact support for assistance.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-container">
        <div className="auth-card">
          {/* Header */}
          <div className="auth-header">
            <h1>🔑 Reset Password</h1>
            <p>Enter your email address to reset your password</p>
          </div>

          {/* Success State */}
          {success ? (
            <div className="auth-success-box">
              <div className="success-icon">📧</div>
              <h3>Check Your Email</h3>
              <p>
                We've sent a password reset link to <strong>{email}</strong>.
                Please check your inbox and follow the instructions.
              </p>
              <p className="info-note">
                If you don't see the email, check your spam folder.
              </p>
              <div style={{ marginTop: '16px' }}>
                <button
                  onClick={() => navigate('/login')}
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
                  Back to Login
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Form */}
              <form onSubmit={showSecurityQuestion ? handleResetPassword : handleCheckUser} className="auth-form">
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
                    disabled={showSecurityQuestion}
                  />
                </div>

                {showSecurityQuestion && (
                  <div className="form-group">
                    <label htmlFor="securityAnswer">
                      Type <strong>"yes"</strong> to confirm you want to reset your password
                    </label>
                    <input
                      id="securityAnswer"
                      type="text"
                      value={securityAnswer}
                      onChange={(e) => setSecurityAnswer(e.target.value)}
                      required
                      placeholder='Type "yes" to confirm'
                    />
                  </div>
                )}

                {error && (
                  <div className="alert alert-error" role="alert">
                    <span className="alert-icon">❌</span>
                    <span>{error}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="btn-full btn-primary"
                >
                  {loading ? 'Processing...' : showSecurityQuestion ? 'Reset Password' : 'Continue'}
                </button>
              </form>

              {/* Footer */}
              <div className="auth-footer">
                Remember your password?{' '}
                <Link to="/login">Sign in</Link>
              </div>

              <div className="auth-footer-links">
                <Link to="/" className="link-button">
                  ← Back to Home
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default ForgotPasswordPage;