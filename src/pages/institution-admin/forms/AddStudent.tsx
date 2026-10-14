/* eslint-disable @typescript-eslint/no-explicit-any */
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase, supabaseAdmin } from '../../../services/supabase/supabaseClient';
import { useAuth } from '../../../contexts/AuthContext';
import {
  buildStudentEmail,
  makeEmailSuffix,
  generateSecurePassword,
} from '../../../services/supabase/studentCredentials';
import './AddStudent.css';

// ============================================
// TYPES
// ============================================
interface Credentials {
  firstName: string;
  lastName: string;
  studentId: string;
  email: string;
  password: string;
  classOrDept: string;
}

interface ClassOption {
  id: string;
  name: string;
  code?: string;
}

interface DepartmentOption {
  id: string;
  name: string;
}

interface LevelOption {
  id: string;
  name: string;
}

// ============================================
// COMPONENT
// ============================================
export default function AddStudent() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [credentials, setCredentials] = useState<Credentials | null>(null);

  // ---- Form state (all with setters) ----
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [gender, setGender] = useState('Male');
  const [admissionNumber, setAdmissionNumber] = useState('');
  const [matricNumber, setMatricNumber] = useState('');
  const [classId, setClassId] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [levelId, setLevelId] = useState('');

  // ---- Dropdown data ----
  const [institutionId, setInstitutionId] = useState<string | null>(null);
  const [institutionType, setInstitutionType] = useState<'secondary' | 'university'>('secondary');
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [departments, setDepartments] = useState<DepartmentOption[]>([]);
  const [levels, setLevels] = useState<LevelOption[]>([]);

  const isSecondary = institutionType === 'secondary';

  // ============================================
  // LOAD DROPDOWN DATA ON MOUNT
  // ============================================
  useEffect(() => {
    (async () => {
      if (!user?.id) return;

      // 1. Resolve institution
      const { data: profile } = await supabase
        .from('profiles')
        .select('institution_id')
        .eq('id', user.id)
        .single();

      if (!profile?.institution_id) return;
      setInstitutionId(profile.institution_id);

      // 2. Institution type
      const { data: inst } = await supabase
        .from('institutions')
        .select('type')
        .eq('id', profile.institution_id)
        .single();
      const type = (inst?.type === 'university' ||
        inst?.type === 'polytechnic' ||
        inst?.type === 'college')
        ? 'university'
        : 'secondary';
      setInstitutionType(type as any);

      // 3. Load dropdown lists based on type
      if (type === 'secondary') {
        const { data: cls } = await supabase
          .from('classes')
          .select('id, name, code')
          .eq('institution_id', profile.institution_id)
          .order('name');
        setClasses(cls || []);
      } else {
        const [{ data: deps }, { data: lvls }] = await Promise.all([
          supabase
            .from('departments')
            .select('id, name')
            .eq('institution_id', profile.institution_id)
            .order('name'),
          supabase
            .from('levels')
            .select('id, name')
            .eq('institution_id', profile.institution_id)
            .order('name'),
        ]);
        setDepartments(deps || []);
        setLevels(lvls || []);
      }
    })();
  }, [user?.id]);

  // ============================================
  // SUBMIT
  // ============================================
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // ---- Basic validation ----
    if (!firstName.trim()) { setError('First name is required'); return; }
    if (!lastName.trim()) { setError('Last name is required'); return; }
    if (isSecondary && !classId) { setError('Please select a class'); return; }
    if (!isSecondary && !departmentId) { setError('Please select a department'); return; }
    if (!isSecondary && !levelId) { setError('Please select a level'); return; }

    setLoading(true);

    // ---- Capture values ONCE so we never re-read state mid-flight ----
    const cleanFirst = firstName.trim();
    const cleanLast = lastName.trim();
    const capturedGender = gender;
    const capturedAdmission = admissionNumber.trim();
    const capturedMatric = matricNumber.trim();
    const capturedClassId = classId;
    const capturedDepartmentId = departmentId;
    const capturedLevelId = levelId;

    try {
      if (!user?.id) throw new Error('Not authenticated');
      if (!institutionId) throw new Error('Could not resolve your institution');

      // ---- 2. Resolve institution type + abbreviation ----
      const { data: inst } = await supabase
        .from('institutions')
        .select('type, abbreviation')
        .eq('id', institutionId)
        .single();
      const instType = inst?.type || 'secondary';
      const institutionAbbr = inst?.abbreviation || 'SCH';
      const instIsSecondary = instType === 'secondary';

      // ---- 3. Build student ID ----
      const { count: existingCount } = await supabase
        .from('students')
        .select('id', { count: 'exact', head: true })
        .eq('institution_id', institutionId);

      let classCode = 'CLS';
      if (instIsSecondary && capturedClassId) {
        const { data: cls } = await supabase
          .from('classes')
          .select('code, name')
          .eq('id', capturedClassId)
          .single();
        classCode = cls?.code || cls?.name?.replace(/\s/g, '') || 'CLS';
      }

      const seq = String((existingCount || 0) + 1).padStart(4, '0');
      const studentId = `${institutionAbbr}-${classCode}-${seq}`;

      // ---- 4. Generate email + password EXACTLY ONCE ----
      const suffix = makeEmailSuffix();
      const email = buildStudentEmail(cleanFirst, cleanLast, suffix);
      const password = generateSecurePassword();

      // ---- 5. Create auth user with the SAME email + password ----
      let userId: string | null = null;

      const { data: authData, error: authError } =
        await supabaseAdmin.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
          user_metadata: {
            first_name: cleanFirst,
            last_name: cleanLast,
            role: 'student',
            student_id: studentId,
          },
        });

      if (authError || !authData?.user?.id) {
        // Fallback — public signUp
        const { data: fallback, error: fallbackErr } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              first_name: cleanFirst,
              last_name: cleanLast,
              role: 'student',
              student_id: studentId,
            },
          },
        });
        if (fallbackErr || !fallback?.user?.id) {
          throw new Error(
            fallbackErr?.message ||
              authError?.message ||
              'Failed to create auth account'
          );
        }
        userId = fallback.user.id;
      } else {
        userId = authData.user.id;
      }

      if (!userId) throw new Error('No user id returned from auth');

      // ---- 6. Ensure profile row exists ----
      const { data: existingProfile } = await supabase
        .from('profiles')
        .select('id')
        .eq('id', userId)
        .maybeSingle();

      if (!existingProfile) {
        const { error: profileInsertErr } = await supabase.from('profiles').insert({
          id: userId,
          institution_id: institutionId,
          role: 'student',
          first_name: cleanFirst,
          last_name: cleanLast,
          email,
          is_active: true,
        });
        if (profileInsertErr) {
          console.warn('Profile insert warning:', profileInsertErr);
        }
      }

      // ---- 7. Insert students row with the SAME email + password ----
      const studentRow: any = {
        profile_id: userId,
        institution_id: institutionId,
        student_id: studentId,
        first_name: cleanFirst,
        last_name: cleanLast,
        email,
        temp_password: password,
        gender: capturedGender,
        is_active: true,
        student_type: instIsSecondary ? 'secondary' : 'university',
      };

      if (instIsSecondary) {
        studentRow.class_id = capturedClassId;
        if (capturedAdmission) studentRow.admission_number = capturedAdmission;
      } else {
        if (capturedDepartmentId) studentRow.department_id = capturedDepartmentId;
        if (capturedLevelId) studentRow.level_id = capturedLevelId;
        if (capturedMatric) studentRow.matric_number = capturedMatric;
      }

      const { error: insertErr } = await supabase.from('students').insert(studentRow);
      if (insertErr) {
        // Best-effort cleanup of the orphaned auth user
        try {
          await supabaseAdmin.auth.admin.deleteUser(userId);
        } catch {
          /* ignore */
        }
        throw new Error(`Could not save student: ${insertErr.message}`);
      }

      // ---- 8. Show popup with EXACTLY what was saved ----
      const classOrDeptName = instIsSecondary
        ? classes.find((c) => c.id === capturedClassId)?.name || 'Class'
        : departments.find((d) => d.id === capturedDepartmentId)?.name || 'Department';

      setCredentials({
        firstName: cleanFirst,
        lastName: cleanLast,
        studentId,
        email,
        password,
        classOrDept: classOrDeptName,
      });
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Failed to add student');
    } finally {
      setLoading(false);
    }
  };

  const handleClosePopup = () => {
    setCredentials(null);
    navigate('/institution-admin');
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  // ============================================
  // POPUP
  // ============================================
  if (credentials) {
    return (
      <div className="modal-overlay">
        <div className="modal-content credential-popup">
          <div className="modal-header">
            <h3>✅ Student Added Successfully</h3>
          </div>
          <div className="modal-body">
            <div className="credential-rows">
              <div className="cred-row">
                <span className="cred-label">Student</span>
                <span className="cred-value">
                  {credentials.firstName} {credentials.lastName}
                </span>
              </div>
              <div className="cred-row">
                <span className="cred-label">Student ID</span>
                <span className="cred-value">{credentials.studentId}</span>
              </div>
              <div className="cred-row">
                <span className="cred-label">Class / Dept</span>
                <span className="cred-value">{credentials.classOrDept}</span>
              </div>
              <div className="cred-row">
                <span className="cred-label">Email</span>
                <span className="cred-value">
                  <code>{credentials.email}</code>
                  <button
                    className="btn-copy-mini"
                    onClick={() => handleCopy(credentials.email)}
                    type="button"
                  >
                    📋
                  </button>
                </span>
              </div>
              <div className="cred-row">
                <span className="cred-label">Password</span>
                <span className="cred-value">
                  <code className="cred-password">{credentials.password}</code>
                  <button
                    className="btn-copy-mini"
                    onClick={() => handleCopy(credentials.password)}
                    type="button"
                  >
                    📋
                  </button>
                </span>
              </div>
            </div>

            <div className="cred-warning">
              ⚠️ Please save these credentials. They are the same values stored in the
              student record. The password cannot be recovered later — only reset.
            </div>
          </div>
          <div className="modal-footer">
            <button className="btn-secondary" onClick={handleClosePopup} type="button">
              Close
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ============================================
  // FORM
  // ============================================
  return (
    <div className="add-student-page">
      <div className="add-student-card">
        <div className="add-student-header">
          <h1>🎓 Add New Student</h1>
          <p>
            {isSecondary
              ? 'Add a new student to your secondary school.'
              : 'Add a new student to your institution.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="add-student-form">
          <div className="form-row">
            <div className="form-group">
              <label>First Name *</label>
              <input
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="e.g., Tope"
                required
                disabled={loading}
              />
            </div>
            <div className="form-group">
              <label>Last Name *</label>
              <input
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="e.g., David"
                required
                disabled={loading}
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label>Gender</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value)}
                disabled={loading}
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
              </select>
            </div>
            {isSecondary ? (
              <div className="form-group">
                <label>Class *</label>
                <select
                  value={classId}
                  onChange={(e) => setClassId(e.target.value)}
                  required
                  disabled={loading}
                >
                  <option value="">Select a class</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} {c.code ? `(${c.code})` : ''}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="form-group">
                <label>Department *</label>
                <select
                  value={departmentId}
                  onChange={(e) => setDepartmentId(e.target.value)}
                  required
                  disabled={loading}
                >
                  <option value="">Select a department</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {isSecondary ? (
            <div className="form-group">
              <label>Admission Number</label>
              <input
                type="text"
                value={admissionNumber}
                onChange={(e) => setAdmissionNumber(e.target.value)}
                placeholder="Optional"
                disabled={loading}
              />
            </div>
          ) : (
            <div className="form-row">
              <div className="form-group">
                <label>Level *</label>
                <select
                  value={levelId}
                  onChange={(e) => setLevelId(e.target.value)}
                  required
                  disabled={loading}
                >
                  <option value="">Select a level</option>
                  {levels.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Matric Number</label>
                <input
                  type="text"
                  value={matricNumber}
                  onChange={(e) => setMatricNumber(e.target.value)}
                  placeholder="Optional"
                  disabled={loading}
                />
              </div>
            </div>
          )}

          {error && <div className="form-error">{error}</div>}

          <div className="form-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => navigate('/institution-admin')}
              disabled={loading}
            >
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={loading}>
              {loading ? 'Adding…' : '➕ Add Student'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}