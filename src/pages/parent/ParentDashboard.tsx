/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase, withTimeout } from '../../services/supabase/supabaseClient';
import './ParentDashboard.css';

interface Child {
  id: string;
  student_id: string;
  first_name: string;
  last_name: string;
  class_name: string;
  relationship: string;
}

interface ParentSession {
  parent_id: string;
  first_name: string;
  last_name: string;
  phone: string;
  email: string | null;
  institution_id: string;
  children: Child[];
  login_time: string;
}

interface Result {
  class_name: any;
  id: string;
  subject_id: string;
  subject_name?: string;
  subject_code?: string;
  total_ca: number;
  exam_score: number;
  mcq_score?: number;
  theory_score?: number;
  total_score: number;
  grade: string;
  term: string;
  session_id: string;
  session_name?: string;
  teacher_remarks?: string;
  status: string;
}

type Tab = 'overview' | 'results' | 'report';

export const ParentDashboard = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<ParentSession | null>(null);
  const [selectedChild, setSelectedChild] = useState<Child | null>(null);
  const [results, setResults] = useState<Result[]>([]);
  const [schoolSettings, setSchoolSettings] = useState<any>(null);
  const [institutionName, setInstitutionName] = useState('School');
  
  const [stats, setStats] = useState({
    totalExams: 0,
    averageScore: 0,
    bestSubject: '',
    bestScore: 0,
  });

  // PDF & Report Card State
  const [showResultModal, setShowResultModal] = useState(false);
  const [selectedResult, setSelectedResult] = useState<Result | null>(null);
  const [showReportCardModal, setShowReportCardModal] = useState(false);
  const [fullResult, setFullResult] = useState<any>(null);
  const [generatingPDF, setGeneratingPDF] = useState(false);

  // ============================================
  // SESSION BOOTSTRAP
  // ============================================
  useEffect(() => {
    const stored = localStorage.getItem('parentSession');
    if (!stored) {
      navigate('/parent/login');
      return;
    }

    try {
      const parsed = JSON.parse(stored);
      const loginTime = new Date(parsed.login_time);
      const now = new Date();
      const hoursDiff = (now.getTime() - loginTime.getTime()) / (1000 * 60 * 60);

      if (hoursDiff > 24) {
        localStorage.removeItem('parentSession');
        navigate('/parent/login');
        return;
      }

      setSession(parsed);

      if (parsed.institution_id) {
        loadSchoolSettings(parsed.institution_id);
      }

      if (parsed.children && parsed.children.length > 0) {
        setSelectedChild(parsed.children[0]);
      }

      setLoading(false);
    } catch (e) {
      console.error('Error parsing session:', e);
      localStorage.removeItem('parentSession');
      navigate('/parent/login');
    }
  }, []);

  useEffect(() => {
    if (selectedChild) {
      loadStudentResults(selectedChild.id);
    }
  }, [selectedChild]);

  // Update class name from results
  useEffect(() => {
    if (selectedChild && session) {
      const updatedChildren = session.children.map((c: Child) => {
        if (c.id === selectedChild.id) {
          const className = results[0]?.class_name;
          return { ...c, class_name: className || c.class_name };
        }
        return c;
      });
      setSession({ ...session, children: updatedChildren });
    }
  }, [results, selectedChild]);

  // ============================================
  // LOADERS
  // ============================================
  const loadSchoolSettings = async (institutionId: string) => {
    try {
      const { data, error } = await withTimeout(
        supabase.from('school_settings').select('*').eq('institution_id', institutionId).maybeSingle(),
        15000,
        'Load school settings'
      );

      if (!error && data) {
        setSchoolSettings(data);
        if (data.school_name) setInstitutionName(data.school_name);
      } else {
        const { data: instData } = await withTimeout(
          supabase.from('institutions').select('name').eq('id', institutionId).single(),
          15000,
          'Load institution name'
        );
        if (instData) setInstitutionName(instData.name);
      }
    } catch (error) {
      console.error('Error loading school settings:', error);
    }
  };

  const loadStudentResults = async (studentId: string) => {
    try {
      const { data: resultsData, error: resultsError } = await withTimeout(
        supabase
          .from('compiled_results')
          .select(`*, subject:subject_id (id, name, code), session:session_id (id, name)`)
          .eq('student_id', studentId)
          .eq('status', 'published')
          .order('created_at', { ascending: false }),
        15000,
        'Load student results'
      );

      if (resultsError) {
        console.error('Error loading results:', resultsError);
        setResults([]);
        return;
      }

      const formattedResults = resultsData?.map((r: any) => ({
        ...r,
        subject_name: r.subject?.name || 'Unknown Subject',
        subject_code: r.subject?.code || '',
        session_name: r.session?.name || 'N/A',
        class_name: r.class_name || 'N/A',
      })) || [];

      setResults(formattedResults);

      if (formattedResults.length > 0) {
        const totalScore = formattedResults.reduce((sum, r) => sum + (r.total_score || 0), 0);
        const avgScore = Math.round(totalScore / formattedResults.length);

        let bestSubject = '';
        let bestScore = 0;
        formattedResults.forEach((r: any) => {
          if (r.total_score > bestScore) {
            bestScore = r.total_score;
            bestSubject = r.subject_name;
          }
        });

        setStats({
          totalExams: formattedResults.length,
          averageScore: avgScore,
          bestSubject: bestSubject,
          bestScore: bestScore,
        });
      } else {
        setStats({ totalExams: 0, averageScore: 0, bestSubject: '', bestScore: 0 });
      }
    } catch (error) {
      console.error('Error loading results:', error);
      setResults([]);
    }
  };

  // ============================================
  // HELPERS
  // ============================================
  const handleChildSelect = (child: Child) => {
    setSelectedChild(child);
    setSidebarOpen(false);
  };

  const handleLogout = () => {
    localStorage.removeItem('parentSession');
    navigate('/parent/login');
  };

  const handleViewResultDetails = (result: Result) => {
    setSelectedResult(result);
    setShowResultModal(true);
  };

  const getGradeColor = (grade: string) => {
    const colors: Record<string, string> = {
      A: '#166534', 'A+': '#166534', 'A-': '#1a7a3a',
      B: '#1a7a3a', 'B+': '#1a7a3a', 'B-': '#92400e',
      C: '#92400e', 'C+': '#92400e', 'C-': '#92400e',
      D: '#991b1b', 'D+': '#991b1b', 'D-': '#991b1b',
      E: '#991b1b', F: '#991b1b', F9: '#991b1b',
    };
    return colors[grade] || '#475569';
  };

  // ============================================
  // CHARTS & SVG DECOR COMPONENTS
  // ============================================
  const DonutChart = ({ percentage }: { percentage: number }) => {
    const radius = 40;
    const circumference = 2 * Math.PI * radius;
    const visualPercentage = Math.min(Math.max(percentage, 0), 100);
    const strokeDashoffset = circumference - (visualPercentage / 100) * circumference;

    return (
      <div className="donut-chart-wrapper">
        <svg width="120" height="120" viewBox="0 0 120 120" className="donut-svg">
          <circle cx="60" cy="60" r={radius} fill="none" stroke="#e2e8f0" strokeWidth="12" />
          <circle
            cx="60" cy="60" r={radius}
            fill="none" stroke="url(#blueGradient)" strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            className="donut-progress"
          />
          <defs>
            <linearGradient id="blueGradient" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#1e3a8a" />
            </linearGradient>
          </defs>
        </svg>
        <div className="donut-center-text">
          <span className="donut-value">{percentage}%</span>
          <span className="donut-label">Average</span>
        </div>
      </div>
    );
  };

  const MultiColorHistogram = ({ results }: { results: Result[] }) => {
    const topResults = [...results].sort((a, b) => b.total_score - a.total_score).slice(0, 5);
    const maxScore = 100; 
    const colors = ['#1e3a8a', '#0284c7', '#38bdf8', '#10b981', '#f59e0b'];

    return (
      <div className="mini-histogram">
        {topResults.map((r, i) => {
          const heightPct = (r.total_score / maxScore) * 100;
          return (
            <div key={i} className="histogram-group" title={`${r.subject_name}: ${r.total_score}%`}>
              <div className="histogram-track">
                <div 
                  className="histogram-fill" 
                  style={{ 
                    height: `${heightPct}%`, 
                    backgroundColor: colors[i % colors.length],
                    animationDelay: `${i * 0.1}s` 
                  }} 
                />
              </div>
              <span className="histogram-label">{r.subject_name?.substring(0, 3).toUpperCase()}</span>
            </div>
          );
        })}
      </div>
    );
  };

  // ============================================
  // REPORT CARD HTML
  // ============================================
  const buildReportCardHTML = (result: any, child: Child, school: any): string => {
    const primaryColor = '#1a365d';
    const accentColor = '#0284c7';
    const textColor = '#1e293b';

    const styles = `
      <style>
        .report-card-wrapper {
          font-family: 'Times New Roman', Times, serif !important;
          background: white !important;
          border-radius: 16px !important;
          box-shadow: 0 10px 30px rgba(0, 0, 0, 0.1) !important;
          overflow: hidden !important;
          border: 1px solid #e2e8f0 !important;
          color: ${textColor} !important;
          margin: 0 !important;
          padding: 0 !important;
          width: 100% !important;
        }
        .report-header {
          background: ${primaryColor} !important;
          color: white !important;
          padding: 25px 30px !important;
          border-bottom: 6px solid ${accentColor} !important;
          display: flex !important;
          justify-content: space-between !important;
          align-items: center !important;
          border-radius: 0 !important;
          width: 100% !important;
          box-sizing: border-box !important;
        }
        .header-left { display: flex !important; align-items: center !important; gap: 20px !important; }
        .logo-img { max-width: 70px !important; max-height: 70px !important; object-fit: contain !important; border-radius: 8px !important; background: white !important; padding: 4px !important; }
        .logo-placeholder { width: 70px !important; height: 70px !important; background: rgba(255,255,255,0.2) !important; border-radius: 8px !important; display: flex !important; justify-content: center !important; align-items: center !important; font-size: 30px !important; }
        .school-info h1 { margin: 0 !important; font-size: 26px !important; font-weight: 800 !important; letter-spacing: 0.5px !important; color: white !important; line-height: 1.2 !important; }
        .school-info .motto { margin: 5px 0 0 !important; font-size: 13px !important; font-style: italic !important; color: #bae6fd !important; }
        .school-info .address { margin: 5px 0 0 !important; font-size: 11px !important; color: #e2e8f0 !important; display: flex !important; align-items: center !important; gap: 5px !important; }
        .header-right { text-align: right !important; background: rgba(255,255,255,0.1) !important; padding: 12px 20px !important; border-radius: 8px !important; border: 1px solid rgba(255,255,255,0.2) !important; color: white !important; }
        .header-right .report-title { font-size: 16px !important; font-weight: 700 !important; text-transform: uppercase !important; letter-spacing: 1px !important; color: #bae6fd !important; margin: 0 !important; }
        .header-right .report-sub { font-size: 12px !important; color: white !important; margin-top: 4px !important; }
        .report-body { padding: 30px !important; background: white !important; }
        .student-info-grid { display: grid !important; grid-template-columns: 1fr 1fr !important; gap: 15px 40px !important; background: #f8fafc !important; padding: 20px !important; border-radius: 10px !important; border: 2px solid #e2e8f0 !important; margin-bottom: 25px !important; }
        .info-row { display: flex !important; justify-content: space-between !important; border-bottom: 1px dashed #cbd5e1 !important; padding-bottom: 6px !important; margin: 0 !important; }
        .info-row:last-child { border-bottom: none !important; }
        .info-label { font-size: 12px !important; font-weight: 700 !important; color: #64748b !important; text-transform: uppercase !important; letter-spacing: 0.5px !important; margin: 0 !important; }
        .info-value { font-size: 14px !important; font-weight: 600 !important; color: ${primaryColor} !important; margin: 0 !important; }
        .performance-summary { display: grid !important; grid-template-columns: repeat(3, 1fr) !important; gap: 15px !important; margin-bottom: 25px !important; }
        .perf-card { background: ${primaryColor} !important; color: white !important; padding: 15px !important; border-radius: 10px !important; text-align: center !important; box-shadow: 0 4px 10px rgba(26, 54, 93, 0.2) !important; margin: 0 !important; }
        .perf-card.accent { background: ${accentColor} !important; }
        .perf-label { font-size: 10px !important; text-transform: uppercase !important; letter-spacing: 1px !important; opacity: 0.8 !important; display: block !important; margin-bottom: 5px !important; color: white !important; }
        .perf-value { font-size: 24px !important; font-weight: 800 !important; display: block !important; color: white !important; margin: 0 !important; }
        .results-table { width: 100% !important; border-collapse: collapse !important; margin-bottom: 25px !important; box-shadow: 0 4px 10px rgba(0,0,0,0.05) !important; border-radius: 8px !important; }
        .results-table th { background: #f1f5f9 !important; color: ${primaryColor} !important; font-size: 12px !important; text-transform: uppercase !important; letter-spacing: 1px !important; padding: 12px 15px !important; text-align: left !important; border-bottom: 3px solid ${primaryColor} !important; font-weight: 700 !important; }
        .results-table td { padding: 12px 15px !important; border-bottom: 1px solid #e2e8f0 !important; font-size: 14px !important; color: ${textColor} !important; margin: 0 !important; }
        .results-table tr:last-child td { border-bottom: none !important; }
        .results-table tbody tr:nth-child(even) { background: #f8fafc !important; }
        .results-table td.text-center { text-align: center !important; }
        .grade-cell { font-weight: 800 !important; font-size: 16px !important; }
        .remarks-section { display: grid !important; grid-template-columns: 1fr 1fr !important; gap: 20px !important; margin-bottom: 25px !important; }
        .remark-box { border: 2px solid #e2e8f0 !important; border-left: 6px solid ${accentColor} !important; border-radius: 10px !important; padding: 15px !important; background: #fcfcfd !important; margin: 0 !important; }
        .remark-box h4 { margin: 0 0 8px !important; font-size: 12px !important; text-transform: uppercase !important; letter-spacing: 1px !important; color: ${primaryColor} !important; }
        .remark-box p { margin: 0 !important; font-size: 13px !important; line-height: 1.6 !important; color: #475569 !important; font-style: italic !important; }
        .footer { text-align: center !important; padding-top: 20px !important; border-top: 2px solid #e2e8f0 !important; font-size: 11px !important; color: #94a3b8 !important; }
        @media print {
          body { background: white !important; margin: 0 !important; padding: 15px !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          .report-card-wrapper { box-shadow: none !important; border: none !important; font-size: 14px !important; }
          .report-header { padding: 20px !important; }
          .report-body { padding: 20px !important; }
          .perf-value { font-size: 28px !important; }
          .results-table td, .results-table th { padding: 14px 15px !important; font-size: 16px !important; }
          .info-label, .info-value { font-size: 15px !important; }
        }
      </style>
    `;

    return `
      ${styles}
      <div class="report-card-wrapper">
        <div class="report-header">
          <div class="header-left">
            ${school?.logo_url ? `<img src="${school.logo_url}" class="logo-img" />` : `<div class="logo-placeholder">🏫</div>`}
            <div class="school-info">
              <h1>${school?.school_name || 'School Name'}</h1>
              ${school?.motto ? `<p class="motto">✨ ${school.motto}</p>` : ''}
              ${school?.address ? `<p class="address">📍 ${school.address}</p>` : ''}
            </div>
          </div>
          <div class="header-right">
            <div class="report-title">Student Report Card</div>
            <div class="report-sub">${result.session_name || 'Session'} | ${result.term ? result.term.charAt(0).toUpperCase() + result.term.slice(1) : 'First'} Term</div>
          </div>
        </div>
        <div class="report-body">
          <div class="student-info-grid">
            <div class="info-row"><span class="info-label">Name of Student</span><span class="info-value"><strong>${child.first_name} ${child.last_name}</strong></span></div>
            <div class="info-row"><span class="info-label">Reg. No.</span><span class="info-value">${child.student_id}</span></div>
            <div class="info-row"><span class="info-label">Class</span><span class="info-value">${result.class_name || child.class_name || 'N/A'}</span></div>
            <div class="info-row"><span class="info-label">Term</span><span class="info-value">${result.term ? result.term.charAt(0).toUpperCase() + result.term.slice(1) : ''} Term</span></div>
          </div>
          <div class="performance-summary">
            <div class="perf-card"><span class="perf-label">Total Score</span><span class="perf-value">${result.total_score}</span></div>
            <div class="perf-card accent"><span class="perf-label">Average</span><span class="perf-value">${result.average}%</span></div>
            <div class="perf-card"><span class="perf-label">Overall Grade</span><span class="perf-value" style="color: #fde047 !important;">${result.grade}</span></div>
          </div>
          <table class="results-table">
            <thead><tr><th>Subject</th><th class="text-center">Total CA</th><th class="text-center">Exam</th><th class="text-center">Total</th><th class="text-center">Grade</th></tr></thead>
            <tbody>
              ${result.subjects?.map((subject: any) => `
                <tr>
                  <td><strong>${subject.subject_name}</strong></td>
                  <td class="text-center">${subject.total_ca}</td>
                  <td class="text-center">${subject.exam_score}</td>
                  <td class="text-center" style="font-weight: 700 !important; color: ${primaryColor} !important;">${subject.total_score}</td>
                  <td class="text-center grade-cell" style="color: ${getGradeColor(subject.grade)} !important;">${subject.grade}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          <div class="remarks-section">
            <div class="remark-box"><h4>👨‍🏫 Teacher's Comment</h4><p>${result.teacher_remarks || 'No comment provided.'}</p></div>
            <div class="remark-box" style="border-left-color: ${primaryColor} !important;"><h4>🏛️ Admin's Comment</h4><p>${result.admin_remarks || 'Pending approval'}</p></div>
          </div>
          <div class="footer">This is a system-generated report card from JustCBT. Valid without signature.</div>
        </div>
      </div>
    `;
  };

  // ============================================
  // PDF LOGIC
  // ============================================
  const handleDownloadReportCard = async (result: Result) => {
    if (!session || !selectedChild) return;
    setGeneratingPDF(true);
    try {
      const { data, error } = await withTimeout(
        supabase.rpc('get_child_compiled_result', {
          p_parent_id: session.parent_id,
          p_student_id: selectedChild.id,
          p_session_id: result.session_id,
          p_term: result.term,
        }), 15000, 'Fetch full report card'
      );
      if (error) throw error;
      if (!data) { alert('Report card not found.'); setGeneratingPDF(false); return; }
      setFullResult(data);
      setShowReportCardModal(true);
    } catch (error) {
      console.error('Error fetching report card:', error);
      alert('Failed to load report card.');
    } finally {
      setGeneratingPDF(false);
    }
  };

  const handlePrintPDF = () => {
    if (!fullResult || !selectedChild) return;
    const innerHTML = buildReportCardHTML(fullResult, selectedChild, schoolSettings);
    const printWindow = window.open('', '_blank', 'width=900,height=700');
    if (!printWindow) { alert('Please allow popups'); return; }
    printWindow.document.write(`
      <!DOCTYPE html><html lang="en"><head><meta charset="UTF-8" /><title>Report Card - ${selectedChild.first_name}</title><style>@page { size: A4; margin: 10mm; }</style></head><body>${innerHTML}</body></html>
    `);
    printWindow.document.close();
    setTimeout(() => { printWindow.focus(); printWindow.print(); }, 800);
  };

  if (loading) {
    return <div className="parent-dashboard-loading"><div className="spinner"></div><p>Loading dashboard...</p></div>;
  }
  if (!session) return null;

  const logoUrl = schoolSettings?.logo_url || null;
  const schoolName = schoolSettings?.school_name || institutionName;
  const motto = schoolSettings?.motto || '';
  const phone = schoolSettings?.phone || '';
  const email = schoolSettings?.email || '';
  const website = schoolSettings?.website || '';

  type SidebarTab = { id: Tab; label: string; icon: string; badge?: number };
  type SidebarGroup = { label: string; tabs: SidebarTab[] };

  const sidebarGroups: SidebarGroup[] = [
    { label: 'Main', tabs: [{ id: 'overview', label: 'Overview', icon: '📊' }] },
    { label: 'Academics', tabs: [
        { id: 'results', label: 'Exam Results', icon: '📋', badge: results.length },
        { id: 'report', label: 'Report Card', icon: '📄' },
    ]},
  ];

  const isOverview = activeTab === 'overview';
  const activeTabMeta = sidebarGroups.flatMap((g) => g.tabs).find((t) => t.id === activeTab);

  return (
    <div className="parent-dashboard-container">
      <header className="dashboard-header">
        <div className="dashboard-header-left">
          <button className="icon-btn" onClick={() => setSidebarOpen((o) => !o)}>☰</button>
          {logoUrl ? <img src={logoUrl} alt="School Logo" className="school-logo" /> : <div className="logo-placeholder">🏫</div>}
          <div className="header-text">
            <h1>{schoolName}</h1>
            {motto && <p className="school-motto">✨ {motto}</p>}
            {(phone || email) && (
              <p className="dashboard-subtitle">
                {phone && <span>📞 {phone}</span>}
                {email && <span> · ✉️ {email}</span>}
                {website && <span> · 🌐 {website}</span>}
              </p>
            )}
          </div>
        </div>
        <div className="dashboard-header-right">
          <div className="user-info">
            <span className="user-name">👋 {session.first_name} {session.last_name}</span>
            <span className="role-badge">Parent</span>
            <button onClick={handleLogout} className="logout-btn">🚪 Logout</button>
          </div>
        </div>
      </header>

      <div className="dashboard-shell">
        <aside className={`dashboard-sidebar ${sidebarOpen ? 'open' : ''}`}>
          {sidebarGroups.map((group) => (
            <div key={group.label} className="sidebar-group">
              <div className="sidebar-group-label">{group.label}</div>
              {group.tabs.map((tab) => (
                <button
                  key={tab.id}
                  className={`sidebar-tab ${activeTab === tab.id ? 'active' : ''}`}
                  onClick={() => { setActiveTab(tab.id); setSidebarOpen(false); }}
                >
                  <span className="sidebar-icon">{tab.icon}</span>
                  <span>{tab.label}</span>
                  {tab.badge != null && tab.badge > 0 && <span className="tab-badge">{tab.badge}</span>}
                </button>
              ))}
            </div>
          ))}
        </aside>

        <main className="dashboard-main">
          {isOverview && (
            <>
              {/* Children selector */}
              <div className="children-selector">
                <div className="selector-header">
                  <h3>👨‍👩‍👧‍👦 My Children</h3>
                  <span className="child-count">{session.children.length} child{session.children.length > 1 ? 'ren' : ''}</span>
                </div>
                <div className="children-tabs">
                  {session.children.map((child) => (
                    <button
                      key={child.id}
                      className={`child-tab ${selectedChild?.id === child.id ? 'active' : ''}`}
                      onClick={() => handleChildSelect(child)}
                    >
                      <svg className="child-blob" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg">
                        <path fill="currentColor" d="M45.7,-51.3C59.9,-38.9,72.3,-23.9,74.9,-7.3C77.5,9.3,70.2,27.5,58.1,42.2C45.9,57,28.9,68.4,10.8,72.6C-7.3,76.8,-26.3,73.7,-41.1,62.8C-55.8,51.9,-66.2,33.1,-68.9,13.6C-71.6,-5.8,-66.5,-25.9,-54.6,-39.4C-42.7,-52.9,-24,-60,-4.8,-56.1C14.4,-52.2,31.6,-63.7,45.7,-51.3Z" transform="translate(100 100)" />
                      </svg>
                      
                      <span className="child-avatar">{child.first_name.charAt(0)}{child.last_name.charAt(0)}</span>
                      <div className="child-info">
                        <span className="child-name">{child.first_name} {child.last_name}</span>
                        <span className="child-class">📚 {child.class_name}</span>
                      </div>
                      <span className="child-relationship">
                        {child.relationship === 'father' ? '👨 Father' : child.relationship === 'mother' ? '👩 Mother' : child.relationship === 'both' ? '👨‍👩 Both' : '👤 Guardian'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Student header */}
              {selectedChild && (
                <>
                  <div className="student-header">
                    <div>
                      <h2><span className="student-emoji">📊</span> {selectedChild.first_name}'s Performance</h2>
                      <p className="student-id">🎓 Student ID: {selectedChild.student_id}</p>
                    </div>
                    <div className="student-relationship-badge">
                      {selectedChild.relationship === 'father' ? '👨 Father' : selectedChild.relationship === 'mother' ? '👩 Mother' : selectedChild.relationship === 'both' ? '👨‍👩 Both' : '👤 Guardian'}
                    </div>
                  </div>

                  {/* ANALYTICS GRID */}
                  <div className="analytics-grid">
                    {/* 1. Donut Chart Card */}
                    <div className="analytics-card chart-card">
                      <div className="chart-header">
                        <h4>Overall Average</h4>
                        <span className="chart-sub">{stats.totalExams} subjects</span>
                      </div>
                      <DonutChart percentage={stats.averageScore} />
                    </div>

                    {/* 2. MultiColor Histogram Card */}
                    <div className="analytics-card chart-card">
                      <div className="chart-header">
                        <h4>Subject Breakdown</h4>
                        <span className="chart-sub">Top 5</span>
                      </div>
                      <MultiColorHistogram results={results} />
                    </div>

                    {/* 3. Best Subject Card */}
                    <div className="analytics-card highlight-card">
                      <div className="highlight-icon">🏆</div>
                      <div className="highlight-content">
                        <span className="highlight-label">Best Subject</span>
                        <span className="highlight-value">{stats.bestSubject || 'N/A'}</span>
                        <span className="highlight-score">{stats.bestScore}%</span>
                      </div>
                    </div>
                  </div>

                  {/* Preview results */}
                  <div className="dashboard-section">
                    <div className="section-header-actions">
                      <h2>📋 Recent Results</h2>
                      {results.length > 3 && (
                        <button className="btn-secondary" onClick={() => setActiveTab('results')}>
                          View all {results.length} →
                        </button>
                      )}
                    </div>

                    {results.length === 0 ? (
                      <div className="empty-state">
                        <div className="empty-icon">📝</div>
                        <p>No results available for this student yet.</p>
                        <p className="empty-sub">Results will appear here once they are published by the teacher.</p>
                      </div>
                    ) : (
                      <div className="results-grid">
                        {results.slice(0, 3).map((result) => (
                          <ResultCard
                            key={result.id}
                            result={result}
                            onViewDetails={() => handleViewResultDetails(result)}
                            onDownload={() => handleDownloadReportCard(result)}
                            generatingPDF={generatingPDF}
                            getGradeColor={getGradeColor}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </>
          )}

          {/* ================= DEDICATED PAGES ================= */}
          {!isOverview && (
            <>
              <div className="subpage-header">
                <button className="subpage-back" onClick={() => setActiveTab('overview')}>← Back</button>
                <h2 className="subpage-title">{activeTabMeta?.icon} {activeTabMeta?.label}</h2>
              </div>

              {activeTab === 'results' && selectedChild && (
                <div className="dashboard-section">
                  <div className="section-header-actions">
                    <h2>📋 All Exam Results — {selectedChild.first_name}</h2>
                    <span className="result-count">{results.length} subject{results.length === 1 ? '' : 's'}</span>
                  </div>
                  {results.length === 0 ? (
                    <div className="empty-state"><div className="empty-icon">📝</div><p>No results available for this student yet.</p></div>
                  ) : (
                    <div className="results-grid">
                      {results.map((result) => (
                        <ResultCard key={result.id} result={result} onViewDetails={() => handleViewResultDetails(result)} onDownload={() => handleDownloadReportCard(result)} generatingPDF={generatingPDF} getGradeColor={getGradeColor} />
                      ))}
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'report' && selectedChild && (
                <div className="dashboard-section">
                  <h2>📄 Full Report Card</h2>
                  {results.length === 0 ? (
                    <div className="empty-state"><div className="empty-icon">📄</div><p>No results published yet.</p></div>
                  ) : (
                    <>
                      <div className="report-intro"><p>View and download {selectedChild.first_name}'s consolidated report card for the current term.</p></div>
                      <button className="btn-download-report" onClick={() => handleDownloadReportCard(results[0])} disabled={generatingPDF}>
                        {generatingPDF ? '⏳ Loading...' : '📥 Generate Report Card'}
                      </button>
                    </>
                  )}
                </div>
              )}
            </>
          )}

          {/* ================= BB AITECH PROMO ================= */}
          <div className="aitech-solutions">
            <div className="solutions-header">
              <div className="solutions-brand">
                <div className="brand-icon-wrapper"><span className="brand-icon">🤖</span></div>
                <div>
                  <h3>BB AITECH Solutions</h3>
                  <p>Your trusted partner for innovative technology solutions</p>
                </div>
              </div>
              <a href="https://bbaitech.com" target="_blank" rel="noopener noreferrer" className="brand-link">bbaitech.com →</a>
            </div>
            <div className="solutions-cta-wrapper">
              <div className="solutions-cta">
                <div className="cta-content">
                  <div className="cta-text-group">
                    <p className="cta-title">🚀 Ready to take your business digital?</p>
                    <p className="cta-subtitle">Contact us today for a free consultation</p>
                  </div>
                  <div className="cta-contact">
                    <div className="contact-item"><span className="contact-icon">🌐</span><a href="https://bbaitech.com" target="_blank" rel="noopener noreferrer">bbaitech.com</a></div>
                    <div className="contact-item"><span className="contact-icon">✉️</span><a href="mailto:info@bbaitech.com">info@bbaitech.com</a></div>
                    <div className="contact-item"><span className="contact-icon">💬</span><a href="https://wa.me/2348130458020" target="_blank" rel="noopener noreferrer">+234 813 045 8020</a></div>
                  </div>
                  <a href="https://bbaitech.com" target="_blank" rel="noopener noreferrer" className="cta-button-glow">Get Started with BB AITECH →</a>
                </div>
              </div>
            </div>
          </div>

          {/* ================= FOOTER ================= */}
          <div className="dashboard-footer">
            <div className="footer-content">
              <p className="footer-brand">Powered by <a href="https://bbaitech.com" target="_blank" rel="noopener noreferrer">BB AITECH Solutions</a></p>
              <p className="footer-contact">
                <a href="https://bbaitech.com" target="_blank" rel="noopener noreferrer">🌐 bbaitech.com</a>
                <a href="mailto:info@bbaitech.com">✉️ info@bbaitech.com</a>
                <a href="https://wa.me/2348130458020" target="_blank" rel="noopener noreferrer">💬 +234 813 045 8020</a>
              </p>
            </div>
          </div>
        </main>
      </div>

      {/* ================= RESULT DETAILS MODAL ================= */}
      {showResultModal && selectedResult && (
        <div className="modal-overlay" onClick={() => setShowResultModal(false)}>
          <div className="modal-content result-details-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>📄 Result Details - {selectedResult.subject_name}</h3>
              <button className="modal-close" onClick={() => setShowResultModal(false)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="result-details-grid">
                <div className="detail-item"><span className="detail-label">Subject</span><span className="detail-value">{selectedResult.subject_name}</span></div>
                <div className="detail-item"><span className="detail-label">Grade</span><span className="detail-value grade-value" style={{ color: getGradeColor(selectedResult.grade), fontWeight: 'bold', fontSize: '1.2rem' }}>{selectedResult.grade || 'N/A'}</span></div>
                <div className="detail-item"><span className="detail-label">CA Score</span><span className="detail-value">{selectedResult.total_ca || 0}</span></div>
                <div className="detail-item"><span className="detail-label">Exam Score</span><span className="detail-value">{selectedResult.exam_score || 0}</span></div>
                {selectedResult.mcq_score !== undefined && <div className="detail-item"><span className="detail-label">MCQ Score</span><span className="detail-value">{selectedResult.mcq_score || 0}</span></div>}
                {selectedResult.theory_score !== undefined && <div className="detail-item"><span className="detail-label">Theory Score</span><span className="detail-value">{selectedResult.theory_score || 0}</span></div>}
                <div className="detail-item"><span className="detail-label">Total Score</span><span className="detail-value" style={{ fontWeight: 'bold', color: '#0284c7' }}>{selectedResult.total_score || 0}</span></div>
                <div className="detail-item"><span className="detail-label">Term</span><span className="detail-value">{selectedResult.term || 'N/A'}</span></div>
                <div className="detail-item"><span className="detail-label">Session</span><span className="detail-value">{selectedResult.session_name || 'N/A'}</span></div>
              </div>
              {selectedResult.teacher_remarks && <div className="teacher-remarks-full"><h4>👨‍🏫 Teacher's Remark</h4><p>{selectedResult.teacher_remarks}</p></div>}
            </div>
            <div className="modal-footer"><button className="btn-secondary" onClick={() => setShowResultModal(false)}>Close</button></div>
          </div>
        </div>
      )}

      {/* ================= REPORT CARD MODAL ================= */}
      {showReportCardModal && fullResult && selectedChild && (
        <div className="modal-overlay" onClick={() => setShowReportCardModal(false)}>
          <div className="modal-content report-card-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>📄 Full Report Card</h3>
              <button className="modal-close" onClick={() => setShowReportCardModal(false)}>✕</button>
            </div>
            <div className="modal-body report-card-preview">
              <div dangerouslySetInnerHTML={{ __html: buildReportCardHTML(fullResult, selectedChild, schoolSettings) }} />
            </div>
            <div className="modal-footer">
              <button className="btn-secondary" onClick={() => setShowReportCardModal(false)}>Close</button>
              <button className="btn-primary" onClick={handlePrintPDF}>📥 Download PDF</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================
// Extracted Result Card component
// ============================================
interface ResultCardProps {
  result: Result;
  onViewDetails: () => void;
  onDownload: () => void;
  generatingPDF: boolean;
  getGradeColor: (grade: string) => string;
}

function ResultCard({ result, onViewDetails, onDownload, generatingPDF, getGradeColor }: ResultCardProps) {
  // Mini SVG Ring for scores
  const ScoreRing = ({ score, label, color }: { score: number, label: string, color: string }) => {
    const radius = 18;
    const circumference = 2 * Math.PI * radius;
    const visualPct = Math.min(Math.max(score, 0), 100);
    const offset = circumference - (visualPct / 100) * circumference;
    
    return (
      <div className="score-ring-item">
        <div className="score-ring-wrapper">
          <svg width="46" height="46" viewBox="0 0 46 46">
            <circle cx="23" cy="23" r={radius} fill="none" stroke="#f1f5f9" strokeWidth="4" />
            <circle cx="23" cy="23" r={radius} fill="none" stroke={color} strokeWidth="4" strokeLinecap="round"
              strokeDasharray={circumference} strokeDashoffset={offset} className="score-ring-progress" />
          </svg>
          <span className="score-ring-value">{score}</span>
        </div>
        <span className="score-ring-label">{label}</span>
      </div>
    );
  };

  return (
    <div className="result-card">
      <div className="result-card-top">
        <div className="result-header">
          <h4>{result.subject_name}</h4>
          <span className="grade-badge" style={{ backgroundColor: getGradeColor(result.grade) + '15', color: getGradeColor(result.grade), borderColor: getGradeColor(result.grade) }}>
            {result.grade || 'N/A'}
          </span>
        </div>

        <div className="result-score-rings">
          <ScoreRing score={result.total_ca || 0} label="CA" color="#38bdf8" />
          <ScoreRing score={result.exam_score || 0} label="Exam" color="#0284c7" />
          
          {/* Highlighted Total Box */}
          <div className="total-score-box">
            <span className="total-label">Total</span>
            <span className="total-value">{result.total_score || 0}</span>
          </div>
        </div>
      </div>

      <div className="result-card-bottom">
        <div className="result-meta-tags">
          <span className="meta-tag session">📅 {result.session_name || 'N/A'}</span>
          <span className="meta-tag term">📖 {result.term || 'N/A'}</span>
        </div>
        <div className="result-actions">
          <button className="btn-view-details" onClick={onViewDetails}>View Details</button>
          <button className="btn-download-pdf" onClick={onDownload} disabled={generatingPDF}>
            {generatingPDF ? '⏳' : '📄 Report Card'}
          </button>
        </div>
      </div>
    </div>
  );
}