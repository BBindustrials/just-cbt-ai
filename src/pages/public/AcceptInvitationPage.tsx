/* eslint-disable react-hooks/set-state-in-effect */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase, supabaseAdmin } from '../../services/supabase/supabaseClient';
import './AuthPage.css';

export const AcceptInvitationPage = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');
  const navigate = useNavigate();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [validating, setValidating] = useState(true);
  const [invitationValid, setInvitationValid] = useState(false);
  const [invitationData, setInvitationData] = useState<any>(null);
  const [passwordValid, setPasswordValid] = useState({
    length: false,
    uppercase: false,
    lowercase: false,
    number: false,
    special: false,
  });

  // Validate invitation on mount
  useEffect(() => {
    const validateInvitation = async () => {
      if (!token) {
        setError('No invitation token provided');
        setValidating(false);
        return;
      }

      console.log('🔍 Validating token:', token);

      try {
        // First try to get the invite directly
        const { data: invite, error: inviteError } = await supabase
          .from('invite_links')
          .select('*')
          .eq('invite_code', token)
          .eq('status', 'active')
          .eq('is_used', false)
          .maybeSingle();

        if (inviteError) {
          console.error('❌ Invite query error:', inviteError);
          setError(`Failed to validate invitation: ${inviteError.message}`);
          setValidating(false);
          return;
        }

        if (!invite) {
          console.log('❌ No active invite found');
          setError('This invitation link is invalid, expired, or has already been used.');
          setValidating(false);
          return;
        }

        // Check if expired
        if (new Date(invite.expires_at) < new Date()) {
          setError('This invitation link has expired. Please request a new one.');
          setValidating(false);
          return;
        }

        // Get institution details
        const { data: institution, error: institutionError } = await supabase
          .from('institutions')
          .select('*')
          .eq('id', invite.institution_id)
          .single();

        if (institutionError) {
          console.error('❌ Institution fetch error:', institutionError);
          // Continue anyway - we have the invite data
        }

        console.log('✅ Invitation is valid!');
        setInvitationValid(true);
        setInvitationData({
          id: invite.id,
          institution_id: invite.institution_id,
          invite_code: invite.invite_code,
          full_link: invite.full_link,
          expires_at: invite.expires_at,
          role: invite.role || 'institution_admin',
          institution: institution || null
        });
        setValidating(false);

      } catch (err: any) {
        console.error('❌ Error validating invitation:', err);
        setError(err.message || 'Failed to validate invitation');
        setValidating(false);
      }
    };

    validateInvitation();
  }, [token]);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    // Validate form
    if (!firstName.trim()) {
      setError('First name is required');
      return;
    }

    if (!lastName.trim()) {
      setError('Last name is required');
      return;
    }

    if (!email.trim()) {
      setError('Email is required');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Please enter a valid email address');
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
      console.log('📧 Creating user with email:', email);
      console.log('🏛️ Institution ID:', invitationData?.institution_id);
      console.log('👤 Role from invite:', invitationData?.role);

      let userId: string = '';

      // STEP 1: Check if user already exists in auth
      const { data: existingUsers, error: listError } = await supabaseAdmin.auth.admin.listUsers();
      
      if (!listError && existingUsers) {
        const existingUser = existingUsers.users.find((u: any) => u.email === email);
        if (existingUser) {
          console.log('📝 User already exists:', existingUser.id);
          userId = existingUser.id;
        }
      }

      // If user doesn't exist, create them
      if (!userId) {
        console.log('🆕 Creating new user...');
        const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
          email: email,
          password: password,
          email_confirm: true,
          user_metadata: {
            first_name: firstName,
            last_name: lastName,
          },
        });

        if (authError) {
          console.error('❌ Admin API error:', authError);
          
          // Try regular signup as fallback
          console.log('🔄 Trying regular signup as fallback...');
          const { data: fallbackData, error: fallbackError } = await supabase.auth.signUp({
            email: email,
            password: password,
            options: {
              data: {
                first_name: firstName,
                last_name: lastName,
              },
            },
          });

          if (fallbackError) {
            throw new Error(`Failed to create account: ${fallbackError.message}`);
          }

          if (!fallbackData?.user?.id) {
            throw new Error('Failed to create account - no user returned');
          }

          userId = fallbackData.user.id;
        } else {
          if (!authData?.user?.id) {
            throw new Error('Failed to create account - no user returned');
          }
          userId = authData.user.id;
        }
      }

      console.log('✅ User ID:', userId);

      // STEP 2: Check if profile already exists
      const { data: existingProfile, error: profileCheckError } = await supabase
        .from('profiles')
        .select('id, role, institution_id')
        .eq('id', userId)
        .maybeSingle();

      if (profileCheckError && profileCheckError.code !== 'PGRST116') {
        console.error('❌ Profile check error:', profileCheckError);
      }

      let role = invitationData?.role || 'institution_admin';

      if (existingProfile) {
        console.log('📝 Profile already exists:', existingProfile);
        // Update profile if needed
        const updateData: any = {};
        if (existingProfile.institution_id !== invitationData?.institution_id) {
          updateData.institution_id = invitationData?.institution_id;
        }
        if (existingProfile.role !== role) {
          updateData.role = role;
        }
        updateData.first_name = firstName;
        updateData.last_name = lastName;
        updateData.email = email;
        updateData.updated_at = new Date().toISOString();

        if (Object.keys(updateData).length > 0) {
          const { error: updateError } = await supabase
            .from('profiles')
            .update(updateData)
            .eq('id', userId);

          if (updateError) {
            console.error('❌ Profile update error:', updateError);
            throw new Error(`Failed to update profile: ${updateError.message}`);
          }
        }
      } else {
        // Create profile using admin client to bypass RLS
        console.log('📝 Creating profile...');
        const { error: insertError } = await supabaseAdmin
          .from('profiles')
          .insert({
            id: userId,
            institution_id: invitationData?.institution_id,
            role: role,
            first_name: firstName,
            last_name: lastName,
            email: email,
            is_active: true,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          });

        if (insertError) {
          console.error('❌ Profile insert error:', insertError);

          // Fallback to regular client if admin insert fails
          const { error: fallbackInsertError } = await supabase
            .from('profiles')
            .insert({
              id: userId,
              institution_id: invitationData?.institution_id,
              role: role,
              first_name: firstName,
              last_name: lastName,
              email: email,
              is_active: true,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            });

          if (fallbackInsertError) {
            throw new Error(`Failed to create profile: ${fallbackInsertError.message}`);
          }
        }
      }

      console.log('✅ Profile created/updated');

      // STEP 3: Mark invite as used
      console.log('📝 Marking invite as used...');
      const { error: inviteUpdateError } = await supabase
        .from('invite_links')
        .update({
          is_used: true,
          used_at: new Date().toISOString(),
          used_by: userId,
          status: 'used',
        })
        .eq('invite_code', token);

      if (inviteUpdateError) {
        console.error('❌ Invite update error:', inviteUpdateError);
        // Don't throw - invite is already validated, we can continue
        console.warn('⚠️ Could not mark invite as used, but account was created');
      }

      console.log('✅ Invitation accepted! Role:', role);
      console.log('🎉 Account creation complete!');

      // STEP 4: Sign in the user
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: email,
        password: password,
      });

      if (signInError) {
        console.warn('⚠️ Auto-login failed, redirecting to login page:', signInError);
        navigate('/login', { 
          state: { 
            message: `✅ Account created successfully! Welcome ${firstName} ${lastName}. Please sign in.` 
          } 
        });
        return;
      }

      // STEP 5: Redirect based on role
      let redirectPath = '/login';
      switch (role) {
        case 'institution_admin':
          redirectPath = '/institution-admin';
          break;
        case 'teacher':
          redirectPath = '/teacher';
          break;
        case 'lecturer':
          redirectPath = '/lecturer';
          break;
        default:
          redirectPath = '/login';
      }

      navigate(redirectPath);

    } catch (err: any) {
      console.error('❌ Error creating account:', err);
      setError(err.message || 'Failed to create account. Please try again.');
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

  // Loading State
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
            <p style={{ color: '#475569', fontSize: '1rem' }}>Validating invitation...</p>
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

  // Invalid Invitation State
  if (!invitationValid) {
    return (
      <div className="auth-page" style={{ 
        background: 'radial-gradient(circle at 15% 20%, rgba(239, 68, 68, 0.08), transparent 35%), radial-gradient(circle at 85% 80%, rgba(239, 68, 68, 0.05), transparent 35%), linear-gradient(135deg, #fef2f2 0%, #ffffff 50%, #fef2f2 100%)' 
      }}>
        <div className="auth-container">
          <div className="auth-card" style={{ textAlign: 'center', padding: '48px 36px' }}>
            <div style={{ fontSize: '4rem', marginBottom: '12px' }}>🔗</div>
            <h2 style={{ fontSize: '1.5rem', fontWeight: '700', color: '#991b1b', marginBottom: '8px' }}>
              Invalid Invitation
            </h2>
            <p style={{ color: '#475569', fontSize: '1rem', marginBottom: '8px' }}>
              {error || 'This invitation link is invalid or has expired.'}
            </p>
            {token && (
              <p style={{ color: '#6b7a8f', fontSize: '0.85rem', marginBottom: '20px' }}>
                Token: <code style={{ background: '#f1f5f9', padding: '2px 8px', borderRadius: '4px' }}>{token}</code>
              </p>
            )}
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
              <button
                onClick={() => navigate('/')}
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
                Go to Home
              </button>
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
                Sign In
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Valid Invitation - Show Form
  const allValid = passwordValid.length && passwordValid.uppercase && 
                   passwordValid.lowercase && passwordValid.number && 
                   passwordValid.special;

  // Determine user-friendly role name for display
  const roleDisplay = invitationData?.role === 'institution_admin' ? 'Institution Admin' :
                     invitationData?.role === 'teacher' ? 'Teacher' :
                     invitationData?.role === 'lecturer' ? 'Lecturer' : 'User';

  return (
    <div className="auth-page">
      <div className="auth-container">
        <div className="auth-card">
          {/* Header */}
          <div className="auth-header">
            <div style={{ 
              display: 'inline-block',
              padding: '4px 16px',
              background: '#e0f2fe',
              borderRadius: '999px',
              fontSize: '0.8rem',
              fontWeight: '700',
              color: '#0369a1',
              marginBottom: '12px'
            }}>
              ✉️ Invitation
            </div>
            <h1>Accept Your Invitation</h1>
            <p>You've been invited to join <strong>JUST CBT AI</strong> as a <strong>{roleDisplay}</strong></p>
            {invitationData?.institution && (
              <div style={{
                marginTop: '8px',
                padding: '8px 16px',
                background: '#f0f9ff',
                borderRadius: '12px',
                fontWeight: '600',
                color: '#0284c7',
                fontSize: '0.95rem',
                border: '1px solid rgba(2, 132, 199, 0.15)',
                display: 'inline-block'
              }}>
                🏛️ {invitationData.institution.name}
              </div>
            )}
            <div style={{
              marginTop: '8px',
              padding: '6px 14px',
              background: '#fef3c7',
              borderRadius: '12px',
              fontSize: '0.85rem',
              color: '#92400e',
              border: '1px solid rgba(146, 64, 14, 0.15)',
              display: 'inline-block'
            }}>
              ⏰ This link expires in 7 days
            </div>
          </div>

          {/* Form */}
          <form className="auth-form" onSubmit={handleSubmit}>
            {error && (
              <div className="alert alert-error" role="alert">
                <span className="alert-icon">❌</span>
                <span>{error}</span>
                {error.includes('already registered') && (
                  <div style={{ marginTop: '8px' }}>
                    <button
                      type="button"
                      onClick={() => navigate('/login')}
                      className="btn-primary"
                      style={{
                        padding: '6px 16px',
                        fontSize: '0.85rem',
                        borderRadius: '8px',
                        border: 'none',
                        background: 'linear-gradient(135deg, #0284c7, #38bdf8)',
                        color: '#ffffff',
                        cursor: 'pointer'
                      }}
                    >
                      Go to Sign In
                    </button>
                  </div>
                )}
                {error.includes('check your email') && (
                  <div style={{ marginTop: '8px', fontSize: '0.85rem', color: '#6b7a8f' }}>
                    📧 If you don't see the email, check your spam folder.
                  </div>
                )}
              </div>
            )}

            <div className="name-row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
              <div className="form-group">
                <label htmlFor="firstName">First Name *</label>
                <input
                  id="firstName"
                  type="text"
                  required
                  placeholder="e.g., John"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label htmlFor="lastName">Last Name *</label>
                <input
                  id="lastName"
                  type="text"
                  required
                  placeholder="e.g., Doe"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="email">Email Address *</label>
              <input
                id="email"
                type="email"
                required
                placeholder="you@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <small style={{ color: '#6b7a8f', fontSize: '0.8rem', marginTop: '4px' }}>
                This will be your login email
              </small>
            </div>

            <div className="form-group">
              <label htmlFor="password">Create Password *</label>
              <div className="password-input-wrapper">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  placeholder="Min 8 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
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
                  required
                  placeholder="Re-enter password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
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

            <button
              type="submit"
              className="btn-full btn-primary"
              disabled={loading || !firstName || !lastName || !email || !allValid || password !== confirmPassword}
              style={{
                padding: '14px 24px',
                fontSize: '1rem',
                borderRadius: '12px',
                width: '100%',
                background: 'linear-gradient(135deg, #0284c7, #38bdf8)',
                color: '#ffffff',
                border: 'none',
                fontWeight: '600',
                cursor: 'pointer',
                transition: 'all 0.25s ease',
                opacity: loading || !firstName || !lastName || !email || !allValid || password !== confirmPassword ? 0.6 : 1
              }}
            >
              {loading ? '⏳ Creating account...' : '✅ Accept Invitation & Create Account'}
            </button>
          </form>

          <div className="auth-footer" style={{ marginTop: '20px', paddingTop: '20px', borderTop: '1px solid #e5e7eb', textAlign: 'center', color: '#475569' }}>
            Already have an account? <a href="/login" style={{ color: '#0284c7', fontWeight: '600' }}>Sign in</a>
          </div>
        </div>
      </div>
    </div>
  );
};