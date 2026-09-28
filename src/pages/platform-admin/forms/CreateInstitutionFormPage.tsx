/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../../services/supabase/supabaseClient';
import { useAuth } from '../../../contexts/AuthContext';
import { FormPage } from '../../../components/common/FormPage';

type InstitutionType = 'secondary' | 'university' | 'polytechnic' | 'college';

export const CreateInstitutionFormPage = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [formLoading, setFormLoading] = useState(false);
  const [institutionName, setInstitutionName] = useState('');
  const [institutionAbbreviation, setInstitutionAbbreviation] = useState('');
  const [institutionType, setInstitutionType] =
    useState<InstitutionType>('secondary');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminFirstName, setAdminFirstName] = useState('');
  const [adminLastName, setAdminLastName] = useState('');
  const [institutionEmail, setInstitutionEmail] = useState('');
  const [institutionPhone, setInstitutionPhone] = useState('');
  const [maxLecturers, setMaxLecturers] = useState(50);
  const [maxStudents, setMaxStudents] = useState(1000);

  // 30-day free trial toggle (on by default — you can turn it off per case)
  const [startTrial, setStartTrial] = useState(true);
  const [trialDays, setTrialDays] = useState(30);

  // Extra free credits for the institution
  const [freeCredits, setFreeCredits] = useState(500);

  const [error, setError] = useState<string | null>(null);

  const generateInviteCode = (): string => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = '';
    for (let i = 0; i < 8; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormLoading(true);
    setError(null);

    try {
      // ---- 1. Compute subscription fields up-front -------------------------
      const nowIso = new Date().toISOString();
      const expiresAt = startTrial
        ? new Date(Date.now() + trialDays * 24 * 60 * 60 * 1000).toISOString()
        : null;

      const institutionData = {
        name: institutionName.trim(),
        abbreviation: institutionAbbreviation.trim().toUpperCase(),
        type: institutionType,
        // Subscription state
        subscription_plan: startTrial ? 'trial' : null,
        subscription_status: startTrial ? 'trial' : 'inactive',
        subscription_expires_at: expiresAt,
        trial_started_at: startTrial ? nowIso : null,
        trial_extended_count: 0,
        // Master kill switch — always true at creation
        is_active: true,
        // Contact
        contact_email: institutionEmail || null,
        phone: institutionPhone || null,
        // Limits
        max_lecturers: maxLecturers,
        max_students: maxStudents,
        // Audit
        created_by: user?.id,
      };

      // ---- 2. Create the institution ---------------------------------------
      const { data: institution, error: instError } = await supabase
        .from('institutions')
        .insert(institutionData)
        .select()
        .single();

      if (instError) {
        throw new Error(`Failed to create institution: ${instError.message}`);
      }
      if (!institution) {
        throw new Error('Institution creation returned no data');
      }

      // ---- 3. Generate invite link -----------------------------------------
      const inviteCode = generateInviteCode();
      const fullLink = `${window.location.origin}/accept-invitation?token=${inviteCode}`;

      const { error: inviteError } = await supabase
        .from('invite_links')
        .insert({
          institution_id: institution.id,
          invite_code: inviteCode,
          full_link: fullLink,
          created_by: user?.id,
          expires_at: new Date(
            Date.now() + 7 * 24 * 60 * 60 * 1000
          ).toISOString(),
          status: 'active',
        });

      if (inviteError) {
        console.warn(
          'Invite link creation failed, but institution was created:',
          inviteError.message
        );
      }

      // ---- 4. Grant free AI credits to the institution ---------------------
      let creditsGranted = false;
      if (freeCredits > 0) {
        const { error: creditError } = await supabase.rpc(
          'grant_institution_credits',
          {
            p_institution_id: institution.id,
            p_amount: freeCredits,
          }
        );

        if (creditError) {
          console.warn(
            'Could not grant institution credits:',
            creditError.message
          );
        } else {
          creditsGranted = true;
        }
      }

      // ---- 5. Build confirmation message -----------------------------------
      const parts: string[] = [
        `✅ Institution "${institutionName}" created successfully!`,
      ];
      if (startTrial) {
        parts.push(`🎁 ${trialDays}-day free trial activated.`);
      }
      if (creditsGranted) {
        parts.push(`🪙 ${freeCredits} AI credits added.`);
      }
      if (inviteError) {
        parts.push('⚠️ Invite link failed — generate it manually.');
      } else {
        parts.push(`📧 Invitation link ready for ${adminEmail}.`);
      }

      navigate('/platform-admin', {
        state: { message: parts.join(' ') },
      });
    } catch (err: any) {
      setError(err.message || 'Failed to create institution');
      setFormLoading(false);
    }
  };

  return (
    <FormPage
      title="🏛️ Create New Institution"
      subtitle="Fill in the details to create a new institution. A 30-day free trial can be started immediately."
      onSave={handleSubmit as any}
      onSaveLabel={
        startTrial
          ? `Create + Start ${trialDays}-Day Trial`
          : 'Create Institution'
      }
      saveLoading={formLoading}
      maxWidth="xl"
    >
      <form onSubmit={handleSubmit}>
        {error && <div className="form-hint danger">{error}</div>}

        {/* ================= BASIC INFO ================= */}
        <div className="form-group">
          <label>Institution Name *</label>
          <input
            type="text"
            placeholder="e.g., Abuja International School"
            value={institutionName}
            onChange={(e) => setInstitutionName(e.target.value)}
            required
          />
        </div>

        <div className="form-row">
          <div className="form-group">
            <label>Abbreviation *</label>
            <input
              type="text"
              placeholder="e.g., AIS"
              value={institutionAbbreviation}
              onChange={(e) =>
                setInstitutionAbbreviation(e.target.value.toUpperCase())
              }
              maxLength={10}
              required
            />
            <small>Used for student IDs (e.g., AIS-JS1A-0001)</small>
          </div>
          <div className="form-group">
            <label>Institution Type *</label>
            <select
              value={institutionType}
              onChange={(e) =>
                setInstitutionType(e.target.value as InstitutionType)
              }
              required
            >
              <option value="secondary">🏫 Secondary School</option>
              <option value="university">🎓 University</option>
              <option value="polytechnic">🔧 Polytechnic</option>
              <option value="college">📚 College</option>
            </select>
          </div>
        </div>

        <hr />

        {/* ================= ADMIN ACCOUNT ================= */}
        <h4>👤 Institution Admin Account</h4>

        <div className="form-row">
          <div className="form-group">
            <label>Admin First Name *</label>
            <input
              type="text"
              placeholder="e.g., John"
              value={adminFirstName}
              onChange={(e) => setAdminFirstName(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label>Admin Last Name *</label>
            <input
              type="text"
              placeholder="e.g., Doe"
              value={adminLastName}
              onChange={(e) => setAdminLastName(e.target.value)}
              required
            />
          </div>
        </div>

        <div className="form-group">
          <label>Admin Email *</label>
          <input
            type="email"
            placeholder="admin@institution.edu.ng"
            value={adminEmail}
            onChange={(e) => setAdminEmail(e.target.value)}
            required
          />
          <small>This email will receive the invitation link.</small>
        </div>

        <hr />

        {/* ================= CONTACT INFO ================= */}
        <h4>📞 Contact Information (Optional)</h4>

        <div className="form-row">
          <div className="form-group">
            <label>Institution Email</label>
            <input
              type="email"
              placeholder="contact@institution.edu.ng"
              value={institutionEmail}
              onChange={(e) => setInstitutionEmail(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label>Institution Phone</label>
            <input
              type="tel"
              placeholder="+234 XXX XXX XXXX"
              value={institutionPhone}
              onChange={(e) => setInstitutionPhone(e.target.value)}
            />
          </div>
        </div>

        <hr />

        {/* ================= LIMITS ================= */}
        <h4>⚙️ Institution Limits</h4>

        <div className="form-row">
          <div className="form-group">
            <label>Max Lecturers</label>
            <input
              type="number"
              value={maxLecturers}
              onChange={(e) => setMaxLecturers(parseInt(e.target.value) || 0)}
              min="1"
              max="1000"
            />
            <small>Default: 50 lecturers</small>
          </div>
          <div className="form-group">
            <label>Max Students</label>
            <input
              type="number"
              value={maxStudents}
              onChange={(e) => setMaxStudents(parseInt(e.target.value) || 0)}
              min="1"
              max="10000"
            />
            <small>Default: 1,000 students</small>
          </div>
        </div>

        <hr />

        {/* ================= FREE TRIAL ================= */}
        <h4>🎁 30-Day Free Trial</h4>

        <div
          className="form-group"
          style={{
            background: startTrial ? '#f0f9ff' : '#f8fafc',
            border: `1.5px solid ${startTrial ? '#0284c7' : '#e2e8f0'}`,
            borderRadius: 12,
            padding: 16,
          }}
        >
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              cursor: 'pointer',
              fontWeight: 700,
              marginBottom: 8,
            }}
          >
            <input
              type="checkbox"
              checked={startTrial}
              onChange={(e) => setStartTrial(e.target.checked)}
              style={{ width: 'auto', marginRight: 4 }}
            />
            Start the 30-day free trial immediately
          </label>

          {startTrial && (
            <>
              <div className="form-group" style={{ marginTop: 8 }}>
                <label>Trial Length (days)</label>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={trialDays}
                  onChange={(e) =>
                    setTrialDays(parseInt(e.target.value) || 30)
                  }
                />
                <small>
                  Standard is 30 days. Change only for special cases.
                </small>
              </div>

              <div
                className="form-hint"
                style={{
                  marginTop: 12,
                  padding: 10,
                  background: '#ffffff',
                  borderRadius: 8,
                  fontSize: '0.85rem',
                }}
              >
                When checked, this will:
                <ul style={{ margin: '8px 0 0 20px', padding: 0 }}>
                  <li>
                    Set <code>subscription_status = 'trial'</code>
                  </li>
                  <li>
                    Set <code>subscription_expires_at</code> to today +{' '}
                    {trialDays} days
                  </li>
                  <li>
                    Set <code>subscription_plan = 'trial'</code>
                  </li>
                  <li>
                    Set <code>is_active = true</code> (institution can be used)
                  </li>
                </ul>
                After {trialDays} days the institution auto-expires unless you
                extend it or convert to a paid plan.
              </div>
            </>
          )}
        </div>

        <hr />

        {/* ================= FREE CREDITS ================= */}
        <h4>🪙 Free AI Credits</h4>

        <div className="form-group">
          <label>Credits to grant on creation</label>
          <input
            type="number"
            min={0}
            max={100000}
            value={freeCredits}
            onChange={(e) => setFreeCredits(parseInt(e.target.value) || 0)}
          />
          <small>
            Default is 500 credits. Set to 0 to skip. You can always add more
            later from the AI Credits tab.
          </small>
        </div>

        <div className="form-hint" style={{ marginTop: 12 }}>
          💡 After creation, an invitation link will be generated for the admin
          to set up their account.
        </div>
      </form>
    </FormPage>
  );
};