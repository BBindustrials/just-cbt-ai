/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, useEffect, useCallback } from 'react';
import { supabase, supabaseAdmin } from '../../services/supabase/supabaseClient';
import './StudentCredentials.css';

// ============================================
// TYPES
// ============================================

type LifecycleStatus =
  | 'active'
  | 'graduated'
  | 'transferred'
  | 'withdrawn'
  | 'suspended';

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
  lifecycle_status: LifecycleStatus;
  graduated_at: string | null;
}

interface StudentCredentialsProps {
  institutionId: string;
}

// ============================================
// LIFECYCLE META
// ============================================

const LIFECYCLE_META: Record<
  LifecycleStatus,
  { label: string; icon: string; className: string }
> = {
  active:      { label: 'Active',      icon: '🟢', className: 'lc-active' },
  graduated:   { label: 'Graduated',   icon: '🎓', className: 'lc-graduated' },
  transferred: { label: 'Transferred', icon: '↗️', className: 'lc-transferred' },
  withdrawn:   { label: 'Withdrawn',   icon: '🚪', className: 'lc-withdrawn' },
  suspended:   { label: 'Suspended',   icon: '⏸️', className: 'lc-suspended' },
};

// ============================================
// COMPONENT
// ============================================

export const StudentCredentials: React.FC<StudentCredentialsProps> = ({
  institutionId,
}) => {
  const [students, setStudents] = useState<StudentCredential[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ type: string; text: string } | null>(null);

  const [filterClass, setFilterClass] = useState<string>('all');
  const [filterLifecycle, setFilterLifecycle] = useState<'all' | LifecycleStatus>(
    'active'
  );
  const [classes, setClasses] = useState<{ id: string; name: string }[]>([]);

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkLoading, setBulkLoading] = useState(false);

  // ============================================
  // LOAD CLASSES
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
  // LOAD STUDENTS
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
          profile_id,
          lifecycle_status,
          graduated_at
        `)
        .eq('institution_id', institutionId)
        .order('student_id', { ascending: true });

      if (error) {
        console.error('❌ Error loading students:', error);
        setMessage({
          type: 'error',
          text: `Failed to load students: ${error.message}`,
        });
        setStudents([]);
        return;
      }

      const classMap = new Map<string, string>();
      classes.forEach((c) => classMap.set(c.id, c.name));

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
        lifecycle_status: (s.lifecycle_status as LifecycleStatus) || 'active',
        graduated_at: s.graduated_at || null,
      }));

      console.log(`✅ Loaded ${mapped.length} students`);
      setStudents(mapped);
      setSelectedIds(new Set());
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
    };
    init();
  }, [institutionId, loadClasses]);

  useEffect(() => {
    if (institutionId && classes.length >= 0) {
      loadStudents();
    }
  }, [institutionId, classes, loadStudents]);

  // ============================================
  // FILTERS
  // ============================================
  const getFilteredStudents = () => {
    let filtered = students;

    if (filterLifecycle !== 'all') {
      filtered = filtered.filter((s) => s.lifecycle_status === filterLifecycle);
    }

    if (filterClass !== 'all') {
      filtered = filtered.filter((s) => s.class_name === filterClass);
    }

    return filtered;
  };

  const filteredStudents = getFilteredStudents();

  // ============================================
  // SELECTION
  // ============================================
  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === filteredStudents.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredStudents.map((s) => s.id)));
    }
  };

  // ============================================
  // BULK LIFECYCLE CHANGE
  // ============================================
  const handleBulkLifecycle = async (status: LifecycleStatus) => {
    if (selectedIds.size === 0) {
      setMessage({ type: 'warning', text: 'Please select students first.' });
      return;
    }

    const meta = LIFECYCLE_META[status];
    if (
      !confirm(
        `Mark ${selectedIds.size} student(s) as ${meta.label}?\n\n` +
          (status === 'graduated'
            ? 'They will keep read-only access to their results and can still log in.'
            : status === 'withdrawn' || status === 'suspended'
            ? 'They will be signed out and prevented from logging in.'
            : 'This will update their account state.')
      )
    ) {
      return;
    }

    setBulkLoading(true);

    try {
      const ids = Array.from(selectedIds);
      const update: any = {
        lifecycle_status: status,
        is_active: status === 'active' || status === 'graduated',
      };

      if (status === 'graduated') {
        update.graduated_at = new Date().toISOString();
      } else {
        update.graduated_at = null;
      }

      const { error } = await supabase
        .from('students')
        .update(update)
        .in('id', ids)
        .eq('institution_id', institutionId);

      if (error) throw error;

      // If we're suspending or withdrawing, also disable their profiles
      if (status === 'suspended' || status === 'withdrawn') {
        const profileIds = students
          .filter((s) => ids.includes(s.id))
          .map((s) => s.id);
        // We don't have profile_id in StudentCredential — reload after update.
        await supabase
          .from('profiles')
          .update({ is_active: false })
          .in(
            'id',
            (
              await supabase
                .from('students')
                .select('profile_id')
                .in('id', ids)
                .not('profile_id', 'is', null)
            ).data?.map((s: any) => s.profile_id) || []
          );
      }

      setMessage({
        type: 'success',
        text: `✅ ${ids.length} student(s) marked as ${meta.label}.`,
      });
      setSelectedIds(new Set());
      await loadStudents();
    } catch (err: any) {
      console.error('Error updating lifecycle:', err);
      setMessage({
        type: 'error',
        text: err.message || 'Failed to update lifecycle status.',
      });
    } finally {
      setBulkLoading(false);
    }
  };

  // ============================================
  // GENERATE ALL ACCOUNTS (unchanged)
  // ============================================
  const handleGenerateAllAccounts = async () => {
    if (!institutionId) return;
    if (!confirm('This will create auth accounts for all students without accounts. Continue?'))
      return;

    setLoading(true);
    try {
      const { data: studentsWithoutAccounts, error: fetchError } = await supabase
        .from('students')
        .select('id, student_id, first_name, last_name, institution_id')
        .eq('institution_id', institutionId)
        .is('profile_id', null)
        .eq('is_active', true)
        .eq('lifecycle_status', 'active');

      if (fetchError) throw fetchError;

      if (!studentsWithoutAccounts || studentsWithoutAccounts.length === 0) {
        setMessage({ type: 'info', text: 'All active students already have accounts!' });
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
          const randomSuffix = Math.floor(Math.random() * 9999)
            .toString()
            .padStart(4, '0');
          const email = `${student.first_name.toLowerCase()}.${student.last_name.toLowerCase()}.${randomSuffix}@${abbr}.justcbt.com`;
          const password = `${student.last_name}${Math.floor(1000 + Math.random() * 9000)}!`;

          let userId: string | null = null;
          const { data: authData, error: authError } =
            await supabaseAdmin.auth.admin.createUser({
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
            console.warn(
              `Admin API failed for ${student.student_id}, trying signUp:`,
              authError.message
            );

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
            const { error: profileError } = await supabase.from('profiles').insert({
              id: userId,
              email,
              first_name: student.first_name,
              last_name: student.last_name,
              role: 'student',
              institution_id: student.institution_id,
              is_active: true,
            });

            if (profileError) {
              console.warn(
                `Profile creation failed for ${student.student_id}:`,
                profileError.message
              );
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
      setMessage({
        type: 'error',
        text: 'Failed to create accounts: ' + error.message,
      });
    } finally {
      setLoading(false);
    }
  };

  // ============================================
  // RESET PASSWORD (unchanged)
  // ============================================
  const handleResetPassword = async (studentId: string) => {
    if (!institutionId) return;
    if (!confirm("Are you sure you want to reset this student's password?")) return;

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
        setMessage({
          type: 'error',
          text: 'Student has no auth account. Please generate accounts first.',
        });
        return;
      }

      const newPassword = `${student.last_name}${Math.floor(
        1000 + Math.random() * 9000
      )}!`;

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
      } catch (err) {
        /* clipboard not available */
      }

      await loadStudents();
    } catch (error: any) {
      setMessage({
        type: 'error',
        text: 'Failed to reset password: ' + error.message,
      });
    }
  };

  // ============================================
  // COPY ALL
  // ============================================
  const handleCopyAll = () => {
    const filtered = getFilteredStudents();
    const text = filtered
      .filter((s) => s.email && s.email !== 'Not set')
      .map(
        (s) =>
          `${s.student_id} | ${s.first_name} ${s.last_name} | ${s.email} | ${
            s.password || 'Contact Admin'
          } | ${s.lifecycle_status}`
      )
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

    const headers = [
      'Student ID',
      'First Name',
      'Last Name',
      'Email',
      'Password',
      'Class',
      'Lifecycle',
      'Account Status',
    ];
    const rows = filtered.map((s) => [
      s.student_id,
      s.first_name,
      s.last_name,
      s.email || '',
      s.password || 'Contact Admin',
      s.class_name || '',
      LIFECYCLE_META[s.lifecycle_status].label,
      s.account_status,
    ]);

    const csv = [headers, ...rows]
      .map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')
      )
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `student_credentials_${filterLifecycle}_${
      new Date().toISOString().split('T')[0]
    }.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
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

  // Counts per lifecycle for the filter dropdown
  const counts = students.reduce(
    (acc, s) => {
      acc[s.lifecycle_status] = (acc[s.lifecycle_status] || 0) + 1;
      return acc;
    },
    {} as Record<LifecycleStatus, number>
  );

  const allSelected =
    filteredStudents.length > 0 && selectedIds.size === filteredStudents.length;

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
          <button className="alert-close" onClick={() => setMessage(null)}>
            ✕
          </button>
        </div>
      )}

      <div className="sc-info">
        <div className="info-card">
          <h4>📌 Student Login Credentials</h4>
          <p>Students can login using:</p>
          <ul>
            <li>
              <strong>Email:</strong> firstname.lastname.random@school.justcbt.com
            </li>
            <li>
              <strong>Password:</strong> LastName + 4-digit random number + !
            </li>
          </ul>
          <p className="text-muted">
            Example: John Doe → Email: john.doe.1234@ais.justcbt.com, Password:
            Doe7843!
          </p>
        </div>
      </div>

      {/* ---------- Filters ---------- */}
      <div className="sc-filters">
        <select
          value={filterLifecycle}
          onChange={(e) =>
            setFilterLifecycle(e.target.value as 'all' | LifecycleStatus)
          }
          className="filter-select"
        >
          <option value="all">All Students ({students.length})</option>
          <option value="active">
            🟢 Active ({counts.active || 0})
          </option>
          <option value="graduated">
            🎓 Graduated ({counts.graduated || 0})
          </option>
          <option value="transferred">
            ↗️ Transferred ({counts.transferred || 0})
          </option>
          <option value="withdrawn">
            🚪 Withdrawn ({counts.withdrawn || 0})
          </option>
          <option value="suspended">
            ⏸️ Suspended ({counts.suspended || 0})
          </option>
        </select>

        <select
          value={filterClass}
          onChange={(e) => setFilterClass(e.target.value)}
          className="filter-select"
        >
          <option value="all">All Classes</option>
          {classes.map((cls) => (
            <option key={cls.id} value={cls.name}>
              {cls.name}
            </option>
          ))}
        </select>

        <span className="student-count">
          {filteredStudents.length} student{filteredStudents.length === 1 ? '' : 's'}
        </span>
      </div>

      {/* ---------- Bulk lifecycle actions ---------- */}
      {selectedIds.size > 0 && (
        <div className="sc-bulk-bar">
          <span className="bulk-count">{selectedIds.size} selected</span>
          <div className="bulk-actions">
            <button
              className="btn-bulk btn-bulk-active"
              onClick={() => handleBulkLifecycle('active')}
              disabled={bulkLoading}
            >
              🟢 Mark Active
            </button>
            <button
              className="btn-bulk btn-bulk-graduate"
              onClick={() => handleBulkLifecycle('graduated')}
              disabled={bulkLoading}
            >
              🎓 Mark Graduated
            </button>
            <button
              className="btn-bulk btn-bulk-transfer"
              onClick={() => handleBulkLifecycle('transferred')}
              disabled={bulkLoading}
            >
              ↗️ Mark Transferred
            </button>
            <button
              className="btn-bulk btn-bulk-withdraw"
              onClick={() => handleBulkLifecycle('withdrawn')}
              disabled={bulkLoading}
            >
              🚪 Mark Withdrawn
            </button>
            <button
              className="btn-bulk btn-bulk-suspend"
              onClick={() => handleBulkLifecycle('suspended')}
              disabled={bulkLoading}
            >
              ⏸️ Suspend
            </button>
            <button
              className="btn-bulk btn-bulk-clear"
              onClick={() => setSelectedIds(new Set())}
            >
              ✕ Clear
            </button>
          </div>
        </div>
      )}

      {/* ---------- Table ---------- */}
      {filteredStudents.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">🎓</div>
          <p>
            No students found
            {filterLifecycle !== 'all' ? ` with status "${filterLifecycle}"` : ''}
            {filterClass !== 'all' ? ` in ${filterClass}` : ''}.
          </p>
        </div>
      ) : (
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th style={{ width: 36 }}>
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={toggleSelectAll}
                  />
                </th>
                <th>Student ID</th>
                <th>Name</th>
                <th>Email</th>
                <th>Password</th>
                <th>Class</th>
                <th>Lifecycle</th>
                <th>Account</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredStudents.map((student) => {
                const meta = LIFECYCLE_META[student.lifecycle_status];
                const isSelected = selectedIds.has(student.id);
                return (
                  <tr
                    key={student.id}
                    className={isSelected ? 'row-selected' : ''}
                  >
                    <td>
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelect(student.id)}
                      />
                    </td>
                    <td>
                      <strong>{student.student_id}</strong>
                    </td>
                    <td>
                      {student.first_name} {student.last_name}
                    </td>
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
                      <span className={`lifecycle-badge ${meta.className}`}>
                        {meta.icon} {meta.label}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`badge ${
                          student.account_status.includes('Active')
                            ? 'badge-success'
                            : 'badge-warning'
                        }`}
                      >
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
                              setMessage({
                                type: 'success',
                                text: '✅ Password copied!',
                              });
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
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default StudentCredentials;