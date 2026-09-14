/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, useEffect, useCallback } from 'react';
import { supabase, supabaseAdmin } from '../../services/supabase/supabaseClient';
import './StudentCredentials.css';

interface StudentCredential {
  id: string;
  student_id: string;
  first_name: string;
  last_name: string;
  email: string;
  password: string | null;
  is_active: boolean;
  class_name: string | null;
  account_status: string;
}

interface StudentCredentialsProps {
  institutionId: string;
}

export const StudentCredentials: React.FC<StudentCredentialsProps> = ({ institutionId }) => {
  const [students, setStudents] = useState<StudentCredential[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ type: string; text: string } | null>(null);
  const [filterClass, setFilterClass] = useState<string>('all');
  const [classes, setClasses] = useState<{ id: string; name: string }[]>([]);

  // ============================================
  // LOAD CLASSES (institution-scoped)
  // ============================================
  const loadClasses = useCallback(async () => {
    if (!institutionId) return;
    try {
      const { data, error } = await supabase
        .from('classes')
        .select('id, name')
        .eq('institution_id', institutionId)
        .order('name', { ascending: true });

      if (error) {
        console.error('Error loading classes:', error);
        return;
      }
      setClasses(data || []);
    } catch (error) {
      console.error('Error loading classes:', error);
    }
  }, [institutionId]);

  // ============================================
  // LOAD STUDENTS (institution-scoped)
  // ============================================
  const loadStudents = useCallback(async () => {
    if (!institutionId) {
      console.warn('⚠️ No institutionId provided to StudentCredentials');
      setMessage({ type: 'error', text: 'No institution context found.' });
      setLoading(false);
      return;
    }

    setLoading(true);
    setMessage(null);

    try {
      // ✅ REMOVED the nested classes join — fetch students only
      const { data, error } = await supabase
        .from('students')
        .select(`
          id,
          student_id,
          first_name,
          last_name,
          email,
          temp_password,
          is_active,
          class_id,
          profile_id
        `)
        .eq('institution_id', institutionId)
        .order('student_id', { ascending: true });

      if (error) {
        console.error('❌ Error loading students:', error);
        setMessage({ type: 'error', text: `Failed to load students: ${error.message}` });
        setStudents([]);
        return;
      }

      // Build class name map from the already-loaded classes
      const classMap = new Map<string, string>();
      classes.forEach(c => classMap.set(c.id, c.name));

      const mapped: StudentCredential[] = (data || []).map((s: any) => ({
        id: s.id,
        student_id: s.student_id,
        first_name: s.first_name || '',
        last_name: s.last_name || '',
        email: s.email || 'Not set',
        password: s.temp_password || null,
        is_active: s.is_active,
        class_name: s.class_id ? classMap.get(s.class_id) || null : null,
        account_status: s.profile_id ? '✅ Active' : '❌ No Account',
      }));

      console.log(`✅ Loaded ${mapped.length} students`);
      setStudents(mapped);
    } catch (error: any) {
      console.error('❌ Unexpected error loading students:', error);
      setMessage({ type: 'error', text: 'Failed to load student credentials.' });
      setStudents([]);
    } finally {
      setLoading(false);
    }
  }, [institutionId, classes]);

  // ============================================
  // INIT
  // ============================================
  useEffect(() => {
    const init = async () => {
      if (!institutionId) {
        setLoading(false);
        return;
      }
      await loadClasses();
      // loadStudents will use classes state to map names
    };
    init();
  }, [institutionId, loadClasses]);

  // Reload students after classes are loaded (so class_name mapping works)
  useEffect(() => {
    if (institutionId && classes.length >= 0) {
      loadStudents();
    }
  }, [institutionId, classes, loadStudents]);

  // ============================================
  // GENERATE ALL ACCOUNTS
  // ============================================
  const handleGenerateAllAccounts = async () => {
    if (!institutionId) return;
    if (!confirm('This will create auth accounts for all students without accounts. Continue?')) return;

    setLoading(true);
    try {
      const { data: studentsWithoutAccounts, error: fetchError } = await supabase
        .from('students')
        .select('id, student_id, first_name, last_name, institution_id')
        .eq('institution_id', institutionId)
        .is('profile_id', null)
        .eq('is_active', true);

      if (fetchError) throw fetchError;

      if (!studentsWithoutAccounts || studentsWithoutAccounts.length === 0) {
        setMessage({ type: 'info', text: 'All students already have accounts!' });
        setLoading(false);
        return;
      }

      const { data: instData } = await supabase
        .from('institutions')
        .select('abbreviation')
        .eq('id', institutionId)
        .maybeSingle();
      const abbr = (instData?.abbreviation || 'SCH').toLowerCase();

      let successCount = 0;
      let errorCount = 0;
      const errors: string[] = [];

      for (const student of studentsWithoutAccounts) {
        try {
          const randomSuffix = Math.floor(Math.random() * 9999).toString().padStart(4, '0');
          const email = `${student.first_name.toLowerCase()}.${student.last_name.toLowerCase()}.${randomSuffix}@${abbr}.justcbt.com`;
          const password = `${student.last_name}${Math.floor(1000 + Math.random() * 9000)}!`;

          let userId: string | null = null;
          const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
            email,
            password,
            email_confirm: true,
            user_metadata: {
              first_name: student.first_name,
              last_name: student.last_name,
              role: 'student',
              student_id: student.student_id,
            },
          });

          if (authError) {
            console.warn(`Admin API failed for ${student.student_id}, trying signUp:`, authError.message);

            const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
              email,
              password,
              options: {
                data: {
                  first_name: student.first_name,
                  last_name: student.last_name,
                  role: 'student',
                  student_id: student.student_id,
                },
              },
            });

            if (signUpError) {
              errorCount++;
              errors.push(`${student.student_id}: ${signUpError.message}`);
              continue;
            }

            userId = signUpData.user?.id || null;
          } else {
            userId = authData?.user?.id || null;
          }

          if (!userId) {
            errorCount++;
            errors.push(`${student.student_id}: No user ID returned`);
            continue;
          }

          const { error: updateError } = await supabase
            .from('students')
            .update({
              profile_id: userId,
              email,
              temp_password: password,
            })
            .eq('id', student.id)
            .eq('institution_id', institutionId);

          if (updateError) {
            errorCount++;
            errors.push(`${student.student_id}: ${updateError.message}`);
            continue;
          }

          const { data: existingProfile } = await supabase
            .from('profiles')
            .select('id')
            .eq('id', userId)
            .maybeSingle();

          if (!existingProfile) {
            const { error: profileError } = await supabase
              .from('profiles')
              .insert({
                id: userId,
                email,
                first_name: student.first_name,
                last_name: student.last_name,
                role: 'student',
                institution_id: student.institution_id,
                is_active: true,
              });

            if (profileError) {
              console.warn(`Profile creation failed for ${student.student_id}:`, profileError.message);
            }
          }

          successCount++;
        } catch (err: any) {
          errorCount++;
          errors.push(`${student.student_id}: ${err.message}`);
        }
      }

      if (errorCount > 0) {
        console.error('Account generation errors:', errors);
      }

      setMessage({
        type: successCount > 0 ? 'success' : 'error',
        text: `✅ Created ${successCount} accounts${errorCount > 0 ? `, ${errorCount} failed` : ''}`,
      });
      await loadStudents();
    } catch (error: any) {
      setMessage({ type: 'error', text: 'Failed to create accounts: ' + error.message });
    } finally {
      setLoading(false);
    }
  };

  // ============================================
  // RESET PASSWORD
  // ============================================
  const handleResetPassword = async (studentId: string) => {
    if (!institutionId) return;
    if (!confirm('Are you sure you want to reset this student\'s password?')) return;

    try {
      const { data: student, error: studentError } = await supabase
        .from('students')
        .select('id, first_name, last_name, profile_id, student_id')
        .eq('student_id', studentId)
        .eq('institution_id', institutionId)
        .single();

      if (studentError || !student) {
        setMessage({ type: 'error', text: 'Student not found in your institution.' });
        return;
      }

      if (!student.profile_id) {
        setMessage({ type: 'error', text: 'Student has no auth account. Please generate accounts first.' });
        return;
      }

      const newPassword = `${student.last_name}${Math.floor(1000 + Math.random() * 9000)}!`;

      const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(
        student.profile_id,
        { password: newPassword }
      );

      if (updateError) {
        console.warn('Auth update failed:', updateError.message);
        await supabase
          .from('students')
          .update({ temp_password: newPassword })
          .eq('id', student.id)
          .eq('institution_id', institutionId);

        setMessage({
          type: 'warning',
          text: `⚠️ Could not update auth password. New password: ${newPassword}`,
        });
      } else {
        await supabase
          .from('students')
          .update({ temp_password: newPassword })
          .eq('id', student.id)
          .eq('institution_id', institutionId);

        setMessage({
          type: 'success',
          text: `✅ Password reset for ${student.first_name} ${student.last_name}: ${newPassword}`,
        });
      }

      try {
        await navigator.clipboard.writeText(newPassword);
      } catch (err) {}

      await loadStudents();
    } catch (error: any) {
      setMessage({ type: 'error', text: 'Failed to reset password: ' + error.message });
    }
  };

  // ============================================
  // COPY ALL
  // ============================================
  const handleCopyAll = () => {
    const filtered = getFilteredStudents();
    const text = filtered
      .filter(s => s.email && s.email !== 'Not set')
      .map(s => `${s.student_id} | ${s.first_name} ${s.last_name} | ${s.email} | ${s.password || 'Contact Admin'}`)
      .join('\n');

    if (!text) {
      setMessage({ type: 'warning', text: 'No students to copy.' });
      return;
    }

    navigator.clipboard.writeText(text);
    setMessage({ type: 'success', text: '✅ All credentials copied to clipboard!' });
  };

  // ============================================
  // DOWNLOAD CSV
  // ============================================
  const downloadCSV = () => {
    const filtered = getFilteredStudents();

    if (filtered.length === 0) {
      setMessage({ type: 'warning', text: 'No students to export.' });
      return;
    }

    const headers = ['Student ID', 'First Name', 'Last Name', 'Email', 'Password', 'Class', 'Status'];
    const rows = filtered.map(s => [
      s.student_id,
      s.first_name,
      s.last_name,
      s.email || '',
      s.password || 'Contact Admin',
      s.class_name || '',
      s.account_status,
    ]);

    const csv = [headers, ...rows]
      .map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `student_credentials_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  // ============================================
  // FILTERS
  // ============================================
  const getFilteredStudents = () => {
    if (filterClass === 'all') return students;
    return students.filter(s => s.class_name === filterClass);
  };

  // ============================================
  // RENDER
  // ============================================
  if (loading) {
    return (
      <div className="loading-spinner">
        <div className="spinner"></div>
      </div>
    );
  }

  const filteredStudents = getFilteredStudents();

  return (
    <div className="student-credentials">
      <div className="sc-header">
        <h2>🔑 Student Credentials</h2>
        <div className="sc-actions">
          <button className="btn-primary" onClick={handleGenerateAllAccounts}>
            🚀 Generate All Accounts
          </button>
          <button className="btn-secondary" onClick={handleCopyAll}>
            📋 Copy All
          </button>
          <button className="btn-secondary" onClick={downloadCSV}>
            📥 Download CSV
          </button>
        </div>
      </div>

      {message && (
        <div className={`alert alert-${message.type}`}>
          {message.text}
          <button className="alert-close" onClick={() => setMessage(null)}>✕</button>
        </div>
      )}

      <div className="sc-info">
        <div className="info-card">
          <h4>📌 Student Login Credentials</h4>
          <p>Students can login using:</p>
          <ul>
            <li><strong>Email:</strong> firstname.lastname.random@school.justcbt.com</li>
            <li><strong>Password:</strong> LastName + 4-digit random number + !</li>
          </ul>
          <p className="text-muted">Example: John Doe → Email: john.doe.1234@ais.justcbt.com, Password: Doe7843!</p>
        </div>
      </div>

      <div className="sc-filters">
        <select
          value={filterClass}
          onChange={(e) => setFilterClass(e.target.value)}
          className="filter-select"
        >
          <option value="all">All Classes</option>
          {classes.map(cls => (
            <option key={cls.id} value={cls.name}>{cls.name}</option>
          ))}
        </select>
        <span className="student-count">{filteredStudents.length} students</span>
      </div>

      {filteredStudents.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">🎓</div>
          <p>No students found{filterClass !== 'all' ? ` in ${filterClass}` : ''}.</p>
        </div>
      ) : (
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Student ID</th>
                <th>Name</th>
                <th>Email</th>
                <th>Password</th>
                <th>Class</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredStudents.map((student) => (
                <tr key={student.id}>
                  <td><strong>{student.student_id}</strong></td>
                  <td>{student.first_name} {student.last_name}</td>
                  <td>
                    <code>{student.email || 'Not set'}</code>
                  </td>
                  <td>
                    {student.password ? (
                      <code className="password-display">{student.password}</code>
                    ) : (
                      <span className="text-muted">Contact Admin</span>
                    )}
                  </td>
                  <td>{student.class_name || 'N/A'}</td>
                  <td>
                    <span className={`badge ${student.account_status.includes('Active') ? 'badge-success' : 'badge-warning'}`}>
                      {student.account_status}
                    </span>
                  </td>
                  <td>
                    <div className="action-buttons">
                      <button
                        className="action-btn"
                        onClick={() => {
                          if (student.email && student.email !== 'Not set') {
                            navigator.clipboard.writeText(student.email);
                            setMessage({ type: 'success', text: '✅ Email copied!' });
                          }
                        }}
                        title="Copy Email"
                      >
                        📧
                      </button>
                      {student.password && (
                        <button
                          className="action-btn"
                          onClick={() => {
                            navigator.clipboard.writeText(student.password!);
                            setMessage({ type: 'success', text: '✅ Password copied!' });
                          }}
                          title="Copy Password"
                        >
                          🔑
                        </button>
                      )}
                      <button
                        className="action-btn"
                        onClick={() => handleResetPassword(student.student_id)}
                        title="Reset Password"
                      >
                        🔄
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};