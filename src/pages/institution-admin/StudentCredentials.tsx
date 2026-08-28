/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, useEffect } from 'react';
import { supabase } from '../../services/supabase/supabaseClient';
import './StudentCredentials.css';

interface StudentCredential {
  student_id: string;
  first_name: string;
  last_name: string;
  email: string;
  password: string | null;
  is_active: boolean;
  class_name: string | null;
  account_status: string;
}

export const StudentCredentials = () => {
  const [students, setStudents] = useState<StudentCredential[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ type: string; text: string } | null>(null);
  const [filterClass, setFilterClass] = useState<string>('all');
  const [classes, setClasses] = useState<string[]>([]);

  useEffect(() => {
    loadStudents();
    loadClasses();
  }, []);

  const loadStudents = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('students')
        .select(`
          student_id,
          first_name,
          last_name,
          email,
          temp_password,
          is_active,
          class_id,
          profile_id,
          classes!left(name)
        `)
        .eq('student_type', 'secondary')
        .order('student_id', { ascending: true });

      if (error) throw error;

      const mapped = (data || []).map((s: any) => ({
        student_id: s.student_id,
        first_name: s.first_name || '',
        last_name: s.last_name || '',
        email: s.email || 'Not set',
        password: s.temp_password || null,
        is_active: s.is_active,
        class_name: s.classes?.name || null,
        account_status: s.profile_id ? '✅ Active' : '❌ No Account',
      }));

      setStudents(mapped);
    } catch (error: any) {
      console.error('Error loading students:', error);
      setMessage({ type: 'error', text: 'Failed to load student credentials.' });
    } finally {
      setLoading(false);
    }
  };

  const loadClasses = async () => {
    try {
      const { data, error } = await supabase
        .from('classes')
        .select('name')
        .order('name', { ascending: true });

      if (error) throw error;
      setClasses(data?.map(c => c.name) || []);
    } catch (error) {
      console.error('Error loading classes:', error);
    }
  };

  const handleGenerateAllAccounts = async () => {
    if (!confirm('This will create auth accounts for all students without accounts. Continue?')) return;

    setLoading(true);
    try {
      // Get all students without profile_id
      const { data: studentsWithoutAccounts, error: fetchError } = await supabase
        .from('students')
        .select('id, student_id, first_name, last_name, institution_id')
        .eq('student_type', 'secondary')
        .is('profile_id', null)
        .eq('is_active', true);

      if (fetchError) throw fetchError;

      if (!studentsWithoutAccounts || studentsWithoutAccounts.length === 0) {
        setMessage({ type: 'info', text: 'All students already have accounts!' });
        setLoading(false);
        return;
      }

      let successCount = 0;
      let errorCount = 0;

      for (const student of studentsWithoutAccounts) {
        try {
          const randomSuffix = Math.floor(Math.random() * 9999).toString().padStart(4, '0');
          const email = `${student.first_name.toLowerCase()}.${student.last_name.toLowerCase()}.${randomSuffix}@gmail.com`;
          const password = student.last_name + Math.floor(1000 + Math.random() * 9000) + '!';

          const { data: authData, error: authError } = await supabase.auth.signUp({
            email: email,
            password: password,
            options: {
              data: {
                first_name: student.first_name,
                last_name: student.last_name,
                role: 'student',
                student_id: student.student_id,
              },
            },
          });

          if (authError) {
            console.error(`Error creating account for ${student.student_id}:`, authError);
            errorCount++;
            continue;
          }

          if (!authData?.user?.id) {
            errorCount++;
            continue;
          }

          await supabase
            .from('students')
            .update({
              profile_id: authData.user.id,
              email: email,
              temp_password: password,
            })
            .eq('id', student.id);

          await supabase
            .from('profiles')
            .insert({
              id: authData.user.id,
              email: email,
              first_name: student.first_name,
              last_name: student.last_name,
              role: 'student',
              institution_id: student.institution_id,
              is_active: true,
            });

          successCount++;
        } catch (err) {
          errorCount++;
          console.error(`Error processing ${student.student_id}:`, err);
        }
      }

      setMessage({ 
        type: 'success', 
        text: `✅ Created ${successCount} accounts${errorCount > 0 ? `, ${errorCount} failed` : ''}` 
      });
      await loadStudents();
    } catch (error: any) {
      setMessage({ type: 'error', text: 'Failed to create accounts: ' + error.message });
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (studentId: string) => {
    if (!confirm('Are you sure you want to reset this student\'s password?')) return;

    try {
      const { data: student, error: studentError } = await supabase
        .from('students')
        .select('first_name, last_name, profile_id, student_id')
        .eq('student_id', studentId)
        .single();

      if (studentError || !student) {
        setMessage({ type: 'error', text: 'Student not found.' });
        return;
      }

      if (!student.profile_id) {
        setMessage({ type: 'error', text: 'Student has no auth account. Please generate accounts first.' });
        return;
      }

      const newPassword = student.last_name + Math.floor(1000 + Math.random() * 9000) + '!';

      const { error: updateError } = await supabase.auth.admin.updateUserById(
        student.profile_id,
        { password: newPassword }
      );

      if (updateError) {
        console.error('Password update error:', updateError);
        await supabase
          .from('students')
          .update({ temp_password: newPassword })
          .eq('student_id', studentId);
        setMessage({ 
          type: 'warning', 
          text: `⚠️ Could not update auth password. New password: ${newPassword} (Please manually update)` 
        });
      } else {
        await supabase
          .from('students')
          .update({ temp_password: newPassword })
          .eq('student_id', studentId);
        setMessage({ 
          type: 'success', 
          text: `✅ Password reset for ${student.first_name} ${student.last_name}: ${newPassword}` 
        });
      }

      await navigator.clipboard.writeText(newPassword);
      await loadStudents();
      
    } catch (error: any) {
      setMessage({ type: 'error', text: 'Failed to reset password: ' + error.message });
    }
  };

  const handleCopyAll = () => {
    const filtered = getFilteredStudents();
    const text = filtered
      .filter(s => s.email && s.email !== 'Not set')
      .map(s => `${s.student_id} | ${s.first_name} ${s.last_name} | ${s.email} | ${s.password || 'Contact Admin'}`)
      .join('\n');
    
    navigator.clipboard.writeText(text);
    setMessage({ type: 'success', text: '✅ All credentials copied to clipboard!' });
  };

  const downloadCSV = () => {
    const filtered = getFilteredStudents();
    const headers = ['Student ID', 'First Name', 'Last Name', 'Email', 'Password', 'Class'];
    const rows = filtered.map(s => [
      s.student_id,
      s.first_name,
      s.last_name,
      s.email || '',
      s.password || 'Contact Admin',
      s.class_name || '',
    ]);

    const csv = [headers, ...rows].map(row => row.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'student_credentials.csv';
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const getFilteredStudents = () => {
    if (filterClass === 'all') return students;
    return students.filter(s => s.class_name === filterClass);
  };

  if (loading) {
    return <div className="loading-spinner"><div className="spinner"></div></div>;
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
            <li><strong>Email:</strong> firstname.lastname.random@gmail.com</li>
            <li><strong>Password:</strong> LastName + 4-digit random number + !</li>
          </ul>
          <p className="text-muted">Example: John Doe → Email: john.doe.1234@gmail.com, Password: Doe7843!</p>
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
            <option key={cls} value={cls}>{cls}</option>
          ))}
        </select>
        <span className="student-count">{filteredStudents.length} students</span>
      </div>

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
              <tr key={student.student_id}>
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
                          navigator.clipboard.writeText(student.password);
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
    </div>
  );
};