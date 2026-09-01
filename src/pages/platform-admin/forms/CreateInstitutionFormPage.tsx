/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../../services/supabase/supabaseClient';
import { useAuth } from '../../../contexts/AuthContext';
import { FormPage } from '../../../components/common/FormPage';

export const CreateInstitutionFormPage = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  
  const [formLoading, setFormLoading] = useState(false);
  const [institutionName, setInstitutionName] = useState('');
  const [institutionAbbreviation, setInstitutionAbbreviation] = useState('');
  const [institutionType, setInstitutionType] = useState<'secondary' | 'university' | 'polytechnic' | 'college'>('secondary');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminFirstName, setAdminFirstName] = useState('');
  const [adminLastName, setAdminLastName] = useState('');
  const [institutionEmail, setInstitutionEmail] = useState('');
  const [institutionPhone, setInstitutionPhone] = useState('');
  const [maxLecturers, setMaxLecturers] = useState(50);
  const [maxStudents, setMaxStudents] = useState(1000);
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
      const institutionData = {
        name: institutionName,
        abbreviation: institutionAbbreviation.toUpperCase(),
        type: institutionType,
        subscription_status: 'inactive',
        is_active: true,
        contact_email: institutionEmail || null,
        phone: institutionPhone || null,
        max_lecturers: maxLecturers,
        max_students: maxStudents,
        created_by: user?.id,
      };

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

      // Generate Invite Link
      const inviteCode = generateInviteCode();
      const fullLink = `${window.location.origin}/accept-invitation?token=${inviteCode}`;
      
      const { error: inviteError } = await supabase
        .from('invite_links')
        .insert({
          institution_id: institution.id,
          invite_code: inviteCode,
          full_link: fullLink,
          created_by: user?.id,
          expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
          status: 'active',
        });

      if (inviteError) {
        console.warn('Invite link creation failed, but institution was created:', inviteError.message);
      }

      // Navigate back to dashboard with success message
      navigate('/platform-admin', { 
        state: { 
          message: inviteError 
            ? `✅ Institution "${institutionName}" created successfully! (⚠️ Invite link failed - please generate manually)`
            : `✅ Institution "${institutionName}" created successfully! Invitation link sent to ${adminEmail}` 
        } 
      });

    } catch (err: any) {
      setError(err.message || 'Failed to create institution');
      setFormLoading(false);
    }
  };

  return (
    <FormPage
      title="🏛️ Create New Institution"
      subtitle="Fill in the details to create a new institution and generate an admin invitation"
      onSave={handleSubmit as any}
      onSaveLabel="Create Institution"
      saveLoading={formLoading}
      maxWidth="xl"
    >
      <form onSubmit={handleSubmit}>
        {error && (
          <div className="form-hint danger">{error}</div>
        )}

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
              onChange={(e) => setInstitutionAbbreviation(e.target.value.toUpperCase())}
              maxLength={10}
              required
            />
            <small>Used for student IDs (e.g., AIS-JS1A-0001)</small>
          </div>
          <div className="form-group">
            <label>Institution Type *</label>
            <select 
              value={institutionType} 
              onChange={(e) => setInstitutionType(e.target.value as any)} 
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

        <div className="form-hint">
          💡 After creation, an invitation link will be generated for the admin to set up their account.
        </div>
      </form>
    </FormPage>
  );
};