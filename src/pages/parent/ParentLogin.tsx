/* eslint-disable react-hooks/exhaustive-deps */
import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { supabase } from '../../services/supabase/supabaseClient';
import './ParentLogin.css';

export const ParentLogin = () => {
  const navigate = useNavigate();
  const [phone, setPhone] = useState('');
  const [accessCode, setAccessCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: string; text: string } | null>(null);
  const [schoolSettings, setSchoolSettings] = useState<any>(null);
  const [institutionName, setInstitutionName] = useState('School');
  const [institutionAbbreviation, setInstitutionAbbreviation] = useState('SCH');
  const [isLoadingBranding, setIsLoadingBranding] = useState(true);

  // ============================================
  // TYPE DEFINITIONS
  // ============================================
  interface StudentLinkData {
    id: string;
    relationship: string;
    student_id: string;
    student: {
      id: string;
      student_id: string;
      first_name: string;
      last_name: string;
      class_id: string | null;
      student_type: string;
      is_active: boolean;
    } | null;
  }

  interface ChildData {
    id: string;
    student_id: string;
    first_name: string;
    last_name: string;
    class_name: string;
    relationship: string;
  }

  // Load school branding
  useEffect(() => {
    loadSchoolBranding();
  }, []);

  const loadSchoolBranding = async () => {
    try {
      setIsLoadingBranding(true);
      
      // Try to get school settings directly first
      const { data: settings, error: settingsError } = await supabase
        .from('school_settings')
        .select('*')
        .limit(1)
        .maybeSingle();

      if (!settingsError && settings) {
        setSchoolSettings(settings);
        if (settings.school_name) {
          setInstitutionName(settings.school_name);
        }
        // Get abbreviation from institutions
        if (settings.institution_id) {
          const { data: instData } = await supabase
            .from('institutions')
            .select('abbreviation')
            .eq('id', settings.institution_id)
            .maybeSingle();
          if (instData?.abbreviation) {
            setInstitutionAbbreviation(instData.abbreviation.toUpperCase());
          }
        }
        setIsLoadingBranding(false);
        return;
      }

      // Fallback: Get from institutions
      const { data: institutions, error: instError } = await supabase
        .from('institutions')
        .select('id, name, abbreviation')
        .limit(1);

      if (instError) {
        console.error('Error loading institution:', instError);
        setIsLoadingBranding(false);
        return;
      }

      if (!institutions || institutions.length === 0) {
        console.log('No institutions found, using defaults');
        setIsLoadingBranding(false);
        return;
      }

      const institution = institutions[0];
      setInstitutionName(institution.name || 'School');
      setInstitutionAbbreviation(institution.abbreviation?.toUpperCase() || 'SCH');
      
      setIsLoadingBranding(false);
    } catch (error) {
      console.error('Error loading school branding:', error);
      setIsLoadingBranding(false);
    }
  };

  // Helper: Clean phone number
  const cleanPhoneNumber = (phone: string): string => {
    if (!phone) return '';
    return phone.replace(/\D/g, '');
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    const cleanPhone = cleanPhoneNumber(phone);
    if (cleanPhone.length < 10) {
      setMessage({ type: 'error', text: 'Please enter a valid phone number (minimum 10 digits)' });
      setLoading(false);
      return;
    }

    if (!accessCode || accessCode.length < 4) {
      setMessage({ type: 'error', text: 'Please enter your access code' });
      setLoading(false);
      return;
    }

    const cleanAccessCode = accessCode.toUpperCase().trim();
    
    console.log('🔍 Attempting login with:', { phone: cleanPhone, accessCode: cleanAccessCode });

    try {
      // Step 1: Find the parent
      const { data: parent, error: parentError } = await supabase
        .from('parents')
        .select('*')
        .ilike('phone', `%${cleanPhone}%`)
        .eq('access_code', cleanAccessCode)
        .eq('is_active', true)
        .maybeSingle();

      if (parentError) {
        console.error('❌ Parent query error:', parentError);
        setMessage({ type: 'error', text: 'Database error. Please try again.' });
        setLoading(false);
        return;
      }

      if (!parent) {
        setMessage({ type: 'error', text: 'Invalid phone number or access code. Please check and try again.' });
        setLoading(false);
        return;
      }

      console.log('✅ Parent found:', parent);

      // Step 2: Get linked students
      const { data: studentLinks, error: linksError } = await supabase
        .from('student_parents')
        .select(`
          id,
          relationship,
          student_id,
          student:student_id (
            id,
            student_id,
            first_name,
            last_name,
            class_id,
            student_type,
            is_active
          )
        `)
        .eq('parent_id', parent.id) as { data: StudentLinkData[] | null, error: any };

      if (linksError) {
        console.error('❌ Student links query error:', linksError);
        setMessage({ type: 'error', text: 'Failed to load student data. Please try again.' });
        setLoading(false);
        return;
      }

      console.log('📚 Student links found:', studentLinks);

      if (!studentLinks || studentLinks.length === 0) {
        setMessage({ type: 'error', text: 'No children linked to this account. Please contact the school to link your children.' });
        setLoading(false);
        return;
      }

      // Step 3: Get class names
      const children: ChildData[] = [];
      for (const link of studentLinks) {
        const student = link.student;
        
        if (student && student.is_active !== false) {
          let className = 'N/A';
          
          if (student.class_id) {
            const { data: classData } = await supabase
              .from('classes')
              .select('name')
              .eq('id', student.class_id)
              .maybeSingle();
            if (classData) {
              className = classData.name;
            }
          }
          
          children.push({
            id: student.id,
            student_id: student.student_id,
            first_name: student.first_name || 'Unknown',
            last_name: student.last_name || '',
            class_name: className,
            relationship: link.relationship || 'guardian',
          });
        }
      }

      if (children.length === 0) {
        setMessage({ type: 'error', text: 'No active students linked to this account. Please contact the school.' });
        setLoading(false);
        return;
      }

      // Step 4: Store session
      const sessionData = {
        parent_id: parent.id,
        first_name: parent.first_name,
        last_name: parent.last_name,
        phone: parent.phone,
        email: parent.email,
        institution_id: parent.institution_id,
        children: children,
        login_time: new Date().toISOString(),
      };

      localStorage.setItem('parentSession', JSON.stringify(sessionData));
      console.log('💾 Session saved:', sessionData);

      // Step 5: Redirect
      navigate('/parent/dashboard');

    } catch (error: any) {
      console.error('❌ Login error:', error);
      setMessage({ type: 'error', text: error.message || 'Login failed. Please try again.' });
    } finally {
      setLoading(false);
    }
  };

  if (isLoadingBranding) {
    return (
      <div className="parent-login-page">
        <div className="parent-login-container">
          <div className="login-loading">
            <div className="spinner"></div>
            <p>Loading...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="parent-login-page">
      <div className="parent-login-container">
        <div className="parent-login-card">
          
          {/* Back Button */}
          <Link to="/login" className="back-button" title="Go back">
            ←
          </Link>

          {/* Branding */}
          <div className="login-branding">
            
            {/* JustCBT Main Logo */}
            <div className="justcbt-logo-container">
              <img src="/logo.png" alt="JustCBT Logo" />
              <span>JustCBT</span>
            </div>

            <div className="school-logo-container">
              {schoolSettings?.logo_url ? (
                <img 
                  src={schoolSettings.logo_url} 
                  alt="School Logo" 
                  className="login-logo" 
                />
              ) : (
                <div className="login-logo-placeholder">🏫</div>
              )}
              <h1>{schoolSettings?.school_name || institutionName}</h1>
              {schoolSettings?.motto && (
                <p className="login-motto">✨ {schoolSettings.motto}</p>
              )}
            </div>
          </div>

          {/* Login Form */}
          <div className="login-header">
            <h2>👨‍👩‍👧‍👦 Parent Portal</h2>
            <p>Log in to view your children's academic progress</p>
          </div>

          {message && (
            <div className={`login-alert login-alert-${message.type}`}>
              {message.text}
            </div>
          )}

          <form onSubmit={handleLogin} className="login-form">
            <div className="form-group">
              <label htmlFor="phone">📱 Phone Number</label>
              <input
                id="phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Enter your phone number (e.g., 08012345678)"
                disabled={loading}
                className="login-input"
                autoFocus
              />
              <small className="form-hint">
                Use the phone number you registered with the school
              </small>
            </div>

            <div className="form-group">
              <label htmlFor="accessCode">🔑 Access Code</label>
              <input
                id="accessCode"
                type="text"
                value={accessCode}
                onChange={(e) => setAccessCode(e.target.value.toUpperCase())}
                placeholder={`e.g., ${institutionAbbreviation}-5678`}
                disabled={loading}
                className="login-input"
                autoCapitalize="characters"
              />
              <small className="form-hint">
                Format: {institutionAbbreviation}-XXXX (last 4 digits of your phone)
              </small>
            </div>

            <button 
              type="submit" 
              className="login-btn" 
              disabled={loading}
            >
              {loading ? (
                <>
                  <span className="spinner-small"></span>
                  Logging in...
                </>
              ) : (
                '🔑 Login'
              )}
            </button>
          </form>

          <div className="login-footer">
            <p>Need help? <a href="/contact">Contact the school</a></p>
            <p className="login-hint">
              💡 Your access code is: <strong>{institutionAbbreviation}-XXXX</strong> 
              (last 4 digits of your phone number)
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="login-footer-bar">
          <p>Powered by <a href="https://justcbt.com" target="_blank" rel="noopener noreferrer">JustCBT</a></p>
        </div>
      </div>
    </div>
  );
};

export default ParentLogin;