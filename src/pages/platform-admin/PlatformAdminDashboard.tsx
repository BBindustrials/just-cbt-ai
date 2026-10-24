/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable react-hooks/immutability */
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase, withTimeout } from '../../services/supabase/supabaseClient';
import { useAuth } from '../../contexts/AuthContext';
import { FormModal } from '../../components/common/FormModal';
import './PlatformAdminDashboard.css';

// ============================================
// TYPES
// ============================================

interface Institution {
  id: string;
  name: string;
  abbreviation: string;
  type: string;
  subscription_plan: string | null;
  subscription_status: string;
  subscription_expires_at: string | null;
  trial_started_at: string | null;
  trial_extended_count: number;
  max_lecturers: number;
  max_students: number;
  created_at: string;
  contact_email: string | null;
  phone: string | null;
  is_active: boolean;
}

interface InviteLink {
  id: string;
  institution_id: string;
  invite_code: string;
  full_link: string;
  created_at: string;
  expires_at: string;
  is_used: boolean;
  used_at: string | null;
  used_by: string | null;
  status: 'active' | 'expired' | 'used';
}

interface InstitutionCredit {
  institution_id: string;
  institution_name: string;
  balance: number;
  lifetime_used: number;
  lifetime_earned: number;
}

interface MessageWithLink {
  type: 'success' | 'error' | 'info';
  text: string;
  link?: string;
  linkLabel?: string;
}

interface EffectiveStatusRow {
  id: string;
  effective_status: 'trial' | 'active' | 'expired' | 'suspended' | 'inactive' | 'disabled';
  days_remaining: number | null;
}

interface Announcement {
  id: string;
  title: string;
  body: string;
  category: 'update' | 'maintenance' | 'feature' | 'alert';
  created_at: string;
}

type Tab = 'overview' | 'institutions' | 'invite_links' | 'subscriptions' | 'announcements' | 'audit';

// ============================================
// EFFECTIVE STATUS BADGE
// ============================================

const EffectiveStatusBadge = ({
  status,
  isActive,
}: {
  status: string;
  isActive: boolean;
}) => {
  if (!isActive) {
    return <span className="status-badge status-disabled">🚫 DISABLED</span>;
  }

  const map: Record<string, { cls: string; label: string }> = {
    trial: { cls: 'status-trial', label: '🎁 TRIAL' },
    active: { cls: 'status-active', label: '✅ ACTIVE' },
    expired: { cls: 'status-expired', label: '⏰ EXPIRED' },
    suspended: { cls: 'status-suspended', label: '🚫 SUSPENDED' },
    inactive: { cls: 'status-inactive', label: '⏸️ INACTIVE' },
    disabled: { cls: 'status-disabled', label: '🚫 DISABLED' },
  };
  const cfg = map[status] || map.inactive;
  return <span className={`status-badge ${cfg.cls}`}>{cfg.label}</span>;
};

// ============================================
// MAIN COMPONENT
// ============================================

export const PlatformAdminDashboard = () => {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();

  // ============ STATE ============
  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [institutions, setInstitutions] = useState<Institution[]>([]);
  const [inviteLinks, setInviteLinks] = useState<InviteLink[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Modals
  const [showEditModal, setShowEditModal] = useState(false);
  const [showInviteLinksModal, setShowInviteLinksModal] = useState(false);
  const [selectedInstitution, setSelectedInstitution] = useState<Institution | null>(null);
  const [selectedInstitutionInvites, setSelectedInstitutionInvites] = useState<InviteLink[]>([]);
  
  // Message
  const [message, setMessage] = useState<MessageWithLink | null>(null);
  const [messageTimeout, setMessageTimeout] = useState<ReturnType<typeof setTimeout> | null>(null);

  // Form Loading
  const [formLoading, setFormLoading] = useState(false);

  // Stats
  const [stats, setStats] = useState({
    totalInstitutions: 0,
    activeInstitutions: 0,
    trialInstitutions: 0,
    expiredInstitutions: 0,
    totalLecturers: 0,
    totalStudents: 0,
  });

  // Credits
  const [institutionCredits, setInstitutionCredits] = useState<InstitutionCredit[]>([]);
  const [selectedCreditInstitutionId, setSelectedCreditInstitutionId] = useState('all');
  const [manualCreditAmount, setManualCreditAmount] = useState(500);
  const [showManualCreditModal, setShowManualCreditModal] = useState(false);
  const [creditLoading, setCreditLoading] = useState(false);

  // Effective Status Map
  const [effectiveStatuses, setEffectiveStatuses] = useState<Record<string, EffectiveStatusRow>>({});

  // Trial Modal
  const [showTrialModal, setShowTrialModal] = useState(false);
  const [trialInstitution, setTrialInstitution] = useState<Institution | null>(null);
  const [trialDays, setTrialDays] = useState(30);
  const [trialAction, setTrialAction] = useState<'start' | 'extend' | 'cancel'>('start');
  const [trialLoading, setTrialLoading] = useState(false);

  // Announcements
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [showAnnounceModal, setShowAnnounceModal] = useState(false);
  const [announceTitle, setAnnounceTitle] = useState('');
  const [announceBody, setAnnounceBody] = useState('');
  const [announceCategory, setAnnounceCategory] = useState<'update' | 'maintenance' | 'feature' | 'alert'>('update');
  const [announceLoading, setAnnounceLoading] = useState(false);

  // ============ LIFECYCLE ============
  useEffect(() => {
    loadInstitutions();
    loadInviteLinks();
    loadStats();
    loadAnnouncements();
  }, []);

  useEffect(() => {
    if (institutions.length > 0) {
      loadInstitutionCredits();
    }
  }, [institutions, selectedCreditInstitutionId]);

  // ============ LOADERS ============

  const loadInstitutions = async () => {
    setLoading(true);
    try {
      const { data, error } = await withTimeout(
        supabase.from('institutions').select('*').order('created_at', { ascending: false }),
        15000, 'Load institutions'
      );

      if (error) {
        console.error('Error loading institutions:', error);
        showMessage('error', 'Failed to load institutions: ' + error.message);
      } else {
        setInstitutions(data || []);
        await loadEffectiveStatuses();
      }
    } catch (error) {
      console.error('Unexpected error:', error);
      showMessage('error', 'An unexpected error occurred');
    } finally {
      setLoading(false);
    }
  };

  const loadEffectiveStatuses = async () => {
    try {
      const { data, error } = await withTimeout(
        supabase.from('institution_effective_status').select('id, effective_status, days_remaining'),
        15000, 'Load effective statuses'
      );

      if (error) {
        console.warn('Could not load effective statuses (view missing?):', error.message);
        return;
      }

      const map: Record<string, EffectiveStatusRow> = {};
      (data || []).forEach((row: any) => {
        map[row.id] = {
          id: row.id,
          effective_status: row.effective_status,
          days_remaining: row.days_remaining,
        };
      });
      setEffectiveStatuses(map);
    } catch (err) {
      console.warn('loadEffectiveStatuses failed:', err);
    }
  };

  const loadInviteLinks = async () => {
    try {
      const { data, error } = await withTimeout(
        supabase.from('invite_links').select('*').order('created_at', { ascending: false }),
        15000, 'Load invite links'
      );

      if (error) {
        console.error('Error loading invite links:', error);
      } else {
        setInviteLinks(data || []);
      }
    } catch (error) {
      console.error('Error loading invite links:', error);
    }
  };

  const loadStats = async () => {
    try {
      const { data: instData } = await withTimeout(
        supabase.from('institutions').select('subscription_status, subscription_expires_at, is_active'),
        15000, 'Load inst stats'
      );

      const { data: profilesData } = await withTimeout(
        supabase.from('profiles').select('role').in('role', ['lecturer', 'teacher', 'student']),
        15000, 'Load profile stats'
      );

      const lecturers = profilesData?.filter((p) => p.role === 'lecturer' || p.role === 'teacher').length || 0;
      const students = profilesData?.filter((p) => p.role === 'student').length || 0;

      const now = Date.now();
      const isLive = (i: any) => {
        if (!i.is_active) return false;
        if (!['trial', 'active'].includes(i.subscription_status)) return false;
        if (!i.subscription_expires_at) return false;
        return new Date(i.subscription_expires_at).getTime() > now;
      };

      const activeInst = instData?.filter((i) => i.subscription_status === 'active' && isLive(i)).length || 0;
      const trialInst = instData?.filter((i) => i.subscription_status === 'trial' && isLive(i)).length || 0;
      const expiredInst = instData?.filter((i) =>
        ['trial', 'active'].includes(i.subscription_status) &&
        i.subscription_expires_at &&
        new Date(i.subscription_expires_at).getTime() <= now
      ).length || 0;

      setStats({
        totalInstitutions: instData?.length || 0,
        activeInstitutions: activeInst,
        trialInstitutions: trialInst,
        expiredInstitutions: expiredInst,
        totalLecturers: lecturers,
        totalStudents: students,
      });
    } catch (error) {
      console.error('Error loading stats:', error);
    }
  };

  const loadInstitutionCredits = async () => {
    setCreditLoading(true);
    try {
      let query = supabase.from('credits').select('institution_id, balance, lifetime_used, lifetime_earned');
      if (selectedCreditInstitutionId !== 'all') {
        query = query.eq('institution_id', selectedCreditInstitutionId);
      }

      const { data, error } = await withTimeout(query, 15000, 'Load credits');
      if (error) throw error;

      const formattedData = (data || []).map((c: any) => {
        const institution = institutions.find((i) => i.id === c.institution_id);
        return {
          institution_id: c.institution_id,
          institution_name: institution?.name || 'Unknown Institution',
          balance: c.balance || 0,
          lifetime_used: c.lifetime_used || 0,
          lifetime_earned: c.lifetime_earned || 0,
        };
      });

      setInstitutionCredits(formattedData);
    } catch (error) {
      console.error('Error loading institution credits:', error);
      showMessage('error', 'Failed to load institution credits');
    } finally {
      setCreditLoading(false);
    }
  };

  const loadAnnouncements = async () => {
    try {
      const { data, error } = await withTimeout(
        supabase.from('platform_announcements').select('*').order('created_at', { ascending: false }).limit(50),
        15000, 'Load announcements'
      );
      if (!error && data) {
        setAnnouncements(data);
      }
    } catch (error) {
      console.error('Error loading announcements:', error);
    }
  };

  // ============ MESSAGE HELPERS ============

  const showMessage = (type: 'success' | 'error' | 'info', text: string, link?: string, linkLabel?: string) => {
    if (messageTimeout) clearTimeout(messageTimeout);
    setMessage({ type, text, link, linkLabel });
    const duration = link ? 60000 : 30000;
    const timeout = setTimeout(() => {
      setMessage(null);
      setMessageTimeout(null);
    }, duration);
    setMessageTimeout(timeout);
  };

  const clearMessage = () => {
    if (messageTimeout) {
      clearTimeout(messageTimeout);
      setMessageTimeout(null);
    }
    setMessage(null);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    showMessage('success', '✅ Link copied to clipboard!');
  };

  // ============ INVITE CODE ============

  const generateInviteCode = (): string => {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let code = '';
    for (let i = 0; i < 8; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  };

  // ============ TRIAL HANDLERS ============

  const openTrialModal = (institution: Institution, action: 'start' | 'extend' | 'cancel') => {
    setTrialInstitution(institution);
    setTrialAction(action);
    setTrialDays(30);
    setShowTrialModal(true);
  };

  const handleStartTrial = async () => {
    if (!trialInstitution) return;
    setTrialLoading(true);

    try {
      const { error } = await supabase.rpc('start_institution_trial', {
        p_institution_id: trialInstitution.id,
        p_days: trialDays,
      });
      if (error) throw error;

      showMessage('success', `✅ ${trialDays}-day free trial started for "${trialInstitution.name}"`);
      setShowTrialModal(false);
      await loadInstitutions();
      await loadEffectiveStatuses();
      await loadStats();
    } catch (err: any) {
      showMessage('error', err.message || 'Failed to start trial');
    } finally {
      setTrialLoading(false);
    }
  };

  const handleExtendSubscription = async () => {
    if (!trialInstitution) return;
    setTrialLoading(true);

    try {
      const { error } = await supabase.rpc('extend_institution_subscription', {
        p_institution_id: trialInstitution.id,
        p_days: trialDays,
      });
      if (error) throw error;

      showMessage('success', `✅ Extended "${trialInstitution.name}" by ${trialDays} days`);
      setShowTrialModal(false);
      await loadInstitutions();
      await loadEffectiveStatuses();
      await loadStats();
    } catch (err: any) {
      showMessage('error', err.message || 'Failed to extend subscription');
    } finally {
      setTrialLoading(false);
    }
  };

  const handleCancelSubscription = async () => {
    if (!trialInstitution) return;
    if (!confirm(`Cancel subscription for "${trialInstitution.name}"?\n\nThe institution will lose access immediately.`)) return;

    setTrialLoading(true);

    try {
      const { error } = await supabase.rpc('cancel_institution_subscription', {
        p_institution_id: trialInstitution.id,
      });
      if (error) throw error;

      showMessage('success', `Subscription cancelled for "${trialInstitution.name}"`);
      setShowTrialModal(false);
      await loadInstitutions();
      await loadEffectiveStatuses();
      await loadStats();
    } catch (err: any) {
      showMessage('error', err.message || 'Failed to cancel subscription');
    } finally {
      setTrialLoading(false);
    }
  };

  // ============ CREDIT HANDLERS ============

  const handleManualCreditAdd = async () => {
    if (!selectedCreditInstitutionId || selectedCreditInstitutionId === 'all') {
      showMessage('error', 'Please select a specific institution to add credits to');
      return;
    }

    if (!manualCreditAmount || manualCreditAmount <= 0) {
      showMessage('error', 'Please enter a valid amount');
      return;
    }

    try {
      const { error } = await supabase.rpc('grant_institution_credits', {
        p_institution_id: selectedCreditInstitutionId,
        p_amount: manualCreditAmount,
      });

      if (error) throw error;

      showMessage('success', `✅ ${manualCreditAmount} credits added to the institution!`);
      setShowManualCreditModal(false);
      setManualCreditAmount(500);
      await loadInstitutionCredits();
    } catch (err: any) {
      console.error('Error manually adding credits:', err);
      showMessage('error', err.message || 'Failed to add credits');
    }
  };

  // ============ ANNOUNCEMENT HANDLERS ============

  const handleSendAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!announceTitle.trim() || !announceBody.trim()) {
      showMessage('error', 'Please provide both a title and a message body.');
      return;
    }

    setAnnounceLoading(true);
    try {
      const { error } = await supabase.from('platform_announcements').insert({
        title: announceTitle.trim(),
        body: announceBody.trim(),
        category: announceCategory,
      });

      if (error) throw error;

      showMessage('success', '✅ Announcement broadcasted to all institutions!');
      setShowAnnounceModal(false);
      setAnnounceTitle('');
      setAnnounceBody('');
      setAnnounceCategory('update');
      await loadAnnouncements();
    } catch (err: any) {
      console.error('Error sending announcement:', err);
      showMessage('error', err.message || 'Failed to send announcement');
    } finally {
      setAnnounceLoading(false);
    }
  };

  const handleDeleteAnnouncement = async (id: string) => {
    if (!confirm('Delete this announcement? It will disappear from all dashboards.')) return;
    try {
      const { error } = await supabase.from('platform_announcements').delete().eq('id', id);
      if (error) throw error;
      setAnnouncements((prev) => prev.filter((a) => a.id !== id));
      showMessage('success', 'Announcement deleted.');
    } catch (err: any) {
      showMessage('error', 'Failed to delete announcement.');
    }
  };

  // ============ INSTITUTION ACTIONS ============

  const handleToggleStatus = async (institutionId: string, currentStatus: boolean) => {
    if (!confirm(`Are you sure you want to ${currentStatus ? 'disable' : 'enable'} this institution?`)) return;

    try {
      const { error } = await supabase.from('institutions').update({ is_active: !currentStatus }).eq('id', institutionId);
      if (error) throw error;

      showMessage('success', `Institution ${currentStatus ? 'disabled' : 'enabled'}`);
      await loadInstitutions();
      await loadStats();
    } catch (err: any) {
      showMessage('error', err.message);
    }
  };

  const handleDeleteInstitution = async (institutionId: string) => {
    if (!confirm('WARNING: This will delete ALL data for this institution. This action cannot be undone. Are you absolutely sure?')) return;

    try {
      const { error } = await supabase.from('institutions').delete().eq('id', institutionId);
      if (error) throw error;

      showMessage('success', 'Institution deleted');
      await loadInstitutions();
      await loadStats();
    } catch (err: any) {
      showMessage('error', err.message);
    }
  };

  // ============ FORMATTERS ============

  const getInviteStatusBadgeClass = (status: string) => {
    switch (status) {
      case 'active': return 'status-active';
      case 'used': return 'status-inactive';
      case 'expired': return 'status-expired';
      default: return 'status-inactive';
    }
  };

  const getInstitutionTypeLabel = (type: string) => {
    switch (type) {
      case 'secondary': return '🏫 Secondary School';
      case 'university': return '🎓 University';
      case 'polytechnic': return '🔧 Polytechnic';
      case 'college': return '📚 College';
      default: return type;
    }
  };

  const formatDate = (date: string | null) => {
    if (!date) return 'Never';
    return new Date(date).toLocaleDateString('en-NG', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  // ============ SIDEBAR SETUP ============
  type SidebarTab = { id: Tab; label: string; icon: string };
  type SidebarGroup = { label: string; tabs: SidebarTab[] };

  const sidebarGroups: SidebarGroup[] = [
    {
      label: 'Main',
      tabs: [
        { id: 'overview', label: 'Overview', icon: '📊' },
        { id: 'announcements', label: 'Announcements', icon: '📢' },
      ],
    },
    {
      label: 'Management',
      tabs: [
        { id: 'institutions', label: 'Institutions', icon: '🏛️' },
        { id: 'invite_links', label: 'Invite Links', icon: '🔗' },
        { id: 'subscriptions', label: 'AI Credits', icon: '💳' },
      ],
    },
    {
      label: 'System',
      tabs: [
        { id: 'audit', label: 'Audit Logs', icon: '📋' },
      ],
    },
  ];

  const activeTabMeta = sidebarGroups.flatMap((g) => g.tabs).find((t) => t.id === activeTab);

  // ============ RENDER ============
  return (
    <div className="platform-admin-dashboard">
      {/* ================= HEADER ================= */}
      <header className="dashboard-header">
        <div className="dashboard-header-left">
          <button className="icon-btn" onClick={() => setSidebarOpen((o) => !o)}>☰</button>
          <div className="platform-logo-placeholder">🛡️</div>
          <div className="header-text">
            <h1>JustCBT Platform Control</h1>
            <p className="dashboard-subtitle">Master Admin Dashboard</p>
          </div>
        </div>
        <div className="dashboard-header-right">
          <div className="user-info">
            <span className="user-name">
              👤 {user?.user_metadata?.first_name || user?.email} {user?.user_metadata?.last_name || ''}
            </span>
            <span className="role-badge">Platform Admin</span>
            <button onClick={signOut} className="logout-btn">🚪 Logout</button>
          </div>
        </div>
      </header>

      {/* ================= SHELL ================= */}
      <div className="dashboard-shell">
        {/* SIDEBAR */}
        <aside className={`dashboard-sidebar ${sidebarOpen ? 'open' : ''}`}>
          {sidebarGroups.map((group) => (
            <div key={group.label} className="sidebar-group">
              <div className="sidebar-group-label">{group.label}</div>
              {group.tabs.map((tab) => (
                <button
                  key={tab.id}
                  className={`sidebar-tab ${activeTab === tab.id ? 'active' : ''}`}
                  onClick={() => {
                    setActiveTab(tab.id);
                    setSidebarOpen(false);
                  }}
                >
                  <span className="sidebar-icon">{tab.icon}</span>
                  <span>{tab.label}</span>
                </button>
              ))}
            </div>
          ))}
        </aside>

        {/* MAIN CONTENT */}
        <main className="dashboard-main">
          {/* MESSAGE ALERT */}
          {message && (
            <div className={`alert alert-${message.type}`}>
              <div className="alert-content">
                <div className="alert-text">
                  <span className="alert-icon">
                    {message.type === 'success' && '✅ '}
                    {message.type === 'error' && '❌ '}
                    {message.type === 'info' && 'ℹ️ '}
                  </span>
                  {message.text}
                </div>
                {message.link && (
                  <div className="alert-link-section">
                    <button className="btn-copy-link" onClick={() => copyToClipboard(message.link!)}>
                      📋 {message.linkLabel || 'Copy Link'}
                    </button>
                  </div>
                )}
              </div>
              <button className="alert-close" onClick={clearMessage}>✕</button>
            </div>
          )}

          {/* SUBPAGE HEADER (if not overview) */}
          {activeTab !== 'overview' && (
            <div className="subpage-header">
              <button className="subpage-back" onClick={() => setActiveTab('overview')}>
                ← Back
              </button>
              <h2 className="subpage-title">
                {activeTabMeta?.icon} {activeTabMeta?.label}
              </h2>
            </div>
          )}

          {/* ================= OVERVIEW ================= */}
          {activeTab === 'overview' && (
            <>
              <div className="stats-grid">
                <div className="stat-card">
                  <div className="stat-icon">🏛️</div>
                  <div className="stat-value">{stats.totalInstitutions}</div>
                  <div className="stat-label">Total Institutions</div>
                </div>
                <div className="stat-card">
                  <div className="stat-icon">🎁</div>
                  <div className="stat-value">{stats.trialInstitutions}</div>
                  <div className="stat-label">On Free Trial</div>
                </div>
                <div className="stat-card">
                  <div className="stat-icon">✅</div>
                  <div className="stat-value">{stats.activeInstitutions}</div>
                  <div className="stat-label">Paid Subscriptions</div>
                </div>
                <div className="stat-card">
                  <div className="stat-icon">⏰</div>
                  <div className="stat-value">{stats.expiredInstitutions}</div>
                  <div className="stat-label">Expired</div>
                </div>
                <div className="stat-card">
                  <div className="stat-icon">👩‍🏫</div>
                  <div className="stat-value">{stats.totalLecturers}</div>
                  <div className="stat-label">Total Lecturers</div>
                </div>
                <div className="stat-card">
                  <div className="stat-icon">🎓</div>
                  <div className="stat-value">{stats.totalStudents}</div>
                  <div className="stat-label">Total Students</div>
                </div>
              </div>

              <div className="dashboard-section">
                <div className="section-header-actions">
                  <h2>⚡ Quick Actions</h2>
                </div>
                <div className="overview-grid">
                  <div className="info-card">
                    <h4>🚀 Onboard</h4>
                    <button className="btn-primary" onClick={() => navigate('/platform-admin/institutions/create')}>
                      🏛️ Create Institution
                    </button>
                    <button className="btn-primary" onClick={() => setActiveTab('announcements')}>
                      📢 Broadcast Message
                    </button>
                    <button className="btn-primary" onClick={() => setActiveTab('subscriptions')}>
                      💳 Grant AI Credits
                    </button>
                  </div>
                  <div className="info-card">
                    <h4>⚡ Manage</h4>
                    <button className="btn-secondary" onClick={() => setActiveTab('institutions')}>
                      🏛️ View All Institutions
                    </button>
                    <button className="btn-secondary" onClick={() => setActiveTab('invite_links')}>
                      🔗 View Invite Links
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* ================= ANNOUNCEMENTS ================= */}
          {activeTab === 'announcements' && (
            <div className="dashboard-section">
              <div className="section-header-actions">
                <h2>📢 Platform Announcements</h2>
                <button className="btn-primary" onClick={() => setShowAnnounceModal(true)}>
                  + New Announcement
                </button>
              </div>
              <p className="text-muted" style={{ marginBottom: 16 }}>
                Messages sent here will instantly appear on the notification bells of every Teacher, Institution Admin, and Student across the platform.
              </p>
              
              {announcements.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-state-icon">📢</div>
                  <p>No announcements broadcasted yet.</p>
                </div>
              ) : (
                <div className="table-container">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Title</th>
                        <th>Category</th>
                        <th>Sent</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {announcements.map((a) => (
                        <tr key={a.id}>
                          <td>
                            <strong>{a.title}</strong>
                            <div style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
                              {a.body.length > 80 ? `${a.body.substring(0, 80)}...` : a.body}
                            </div>
                          </td>
                          <td>
                            <span className={`badge badge-${
                              a.category === 'maintenance' ? 'warning' : 
                              a.category === 'alert' ? 'danger' : 
                              a.category === 'feature' ? 'info' : 'success'
                            }`}>
                              {a.category.toUpperCase()}
                            </span>
                          </td>
                          <td>{formatDate(a.created_at)}</td>
                          <td>
                            <button className="action-btn delete" onClick={() => handleDeleteAnnouncement(a.id)}>
                              🗑️
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ================= INSTITUTIONS ================= */}
          {activeTab === 'institutions' && (
            <div className="dashboard-section">
              <div className="section-header-actions">
                <h2>🏛️ All Institutions</h2>
                <button className="btn-primary" onClick={() => navigate('/platform-admin/institutions/create')}>
                  + Create Institution
                </button>
              </div>

              {loading ? (
                <div className="loading-spinner"><div className="spinner"></div></div>
              ) : institutions.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-state-icon">🏛️</div>
                  <p>No institutions yet. Create your first institution above.</p>
                </div>
              ) : (
                <div className="table-container">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Institution</th>
                        <th>Abbr.</th>
                        <th>Type</th>
                        <th>Subscription</th>
                        <th>Days Left</th>
                        <th>Limits</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {institutions.map((inst) => {
                        const eff = effectiveStatuses[inst.id];
                        const effectiveStatus = eff?.effective_status ?? inst.subscription_status;
                        const daysLeft = eff?.days_remaining ?? null;
                        
                        return (
                          <tr key={inst.id}>
                            <td className="institution-name">
                              <strong>{inst.name}</strong>
                            </td>
                            <td>
                              <span className="institution-abbr">{inst.abbreviation}</span>
                            </td>
                            <td>{getInstitutionTypeLabel(inst.type)}</td>
                            <td>
                              <EffectiveStatusBadge status={effectiveStatus} isActive={inst.is_active} />
                            </td>
                            <td>
                              {daysLeft != null ? (
                                <span className={`days-remaining ${
                                  daysLeft <= 3 ? 'days-critical' : daysLeft <= 7 ? 'days-warning' : ''
                                }`}>
                                  {daysLeft} {daysLeft === 1 ? 'day' : 'days'}
                                </span>
                              ) : (
                                <span className="no-expiry">—</span>
                              )}
                            </td>
                            <td>
                              <span className="limit-badge">👥 {inst.max_lecturers || 50}</span>
                              <span className="limit-badge">🎓 {inst.max_students || 1000}</span>
                            </td>
                            <td>
                              <div className="action-buttons">
                                {['trial', 'active'].includes(inst.subscription_status) && (
                                  <button className="action-btn extend" title="Extend" onClick={() => openTrialModal(inst, 'extend')}>⏱️</button>
                                )}
                                {!inst.subscription_status || inst.subscription_status === 'inactive' ? (
                                  <button className="action-btn trial" title="Start Trial" onClick={() => openTrialModal(inst, 'start')}>🎁</button>
                                ) : null}
                                {['trial', 'active'].includes(inst.subscription_status) && (
                                  <button className="action-btn cancel" title="Cancel" onClick={() => openTrialModal(inst, 'cancel')}>🚫</button>
                                )}
                                <button className="action-btn" title="Edit" onClick={() => { setSelectedInstitution(inst); setShowEditModal(true); }}>✏️</button>
                                <button
                                  className={`action-btn ${inst.is_active ? 'suspend' : 'activate'}`}
                                  title={inst.is_active ? 'Disable' : 'Enable'}
                                  onClick={() => handleToggleStatus(inst.id, inst.is_active)}
                                >
                                  {inst.is_active ? '⏸️' : '▶️'}
                                </button>
                                <button className="action-btn delete" title="Delete" onClick={() => handleDeleteInstitution(inst.id)}>🗑️</button>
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
          )}

          {/* ================= INVITE LINKS ================= */}
          {activeTab === 'invite_links' && (
            <div className="dashboard-section">
              <div className="section-header-actions">
                <h2>🔗 All Invite Links</h2>
              </div>

              {inviteLinks.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-state-icon">🔗</div>
                  <p>No invite links generated yet. Create an institution to generate an invite link.</p>
                </div>
              ) : (
                <div className="table-container">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Institution</th>
                        <th>Invite Code</th>
                        <th>Status</th>
                        <th>Created</th>
                        <th>Expires</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {inviteLinks.map((link) => {
                        const institution = institutions.find((i) => i.id === link.institution_id);
                        const fullLink = `${window.location.origin}/accept-invitation?token=${link.invite_code}`;
                        return (
                          <tr key={link.id}>
                            <td>
                              <strong>{institution?.name || 'Unknown'}</strong>
                            </td>
                            <td><code className="invite-code">{link.invite_code}</code></td>
                            <td>
                              <span className={`status-badge ${getInviteStatusBadgeClass(link.status)}`}>
                                {link.status.toUpperCase()}
                              </span>
                            </td>
                            <td>{formatDate(link.created_at)}</td>
                            <td>{formatDate(link.expires_at)}</td>
                            <td>
                              <div className="action-buttons">
                                {link.status === 'active' && (
                                  <button className="action-btn" onClick={() => copyToClipboard(fullLink)}>📋</button>
                                )}
                                {link.status !== 'active' && <span className="text-muted">—</span>}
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
          )}

          {/* ================= CREDITS ================= */}
          {activeTab === 'subscriptions' && (
            <div className="dashboard-section">
              <div className="section-header-actions">
                <h2>💳 AI Credit Usage & Manual Grants</h2>
                <button className="btn-primary" onClick={() => setShowManualCreditModal(true)}>
                  + Manually Add Credits
                </button>
              </div>

              <div className="filter-bar">
                <select
                  value={selectedCreditInstitutionId}
                  onChange={(e) => setSelectedCreditInstitutionId(e.target.value)}
                  className="filter-select"
                >
                  <option value="all">All Institutions</option>
                  {institutions.map((inst) => (
                    <option key={inst.id} value={inst.id}>{inst.name}</option>
                  ))}
                </select>
                <button className="btn-secondary" onClick={loadInstitutionCredits} disabled={creditLoading}>
                  {creditLoading ? '⏳ Loading...' : '🔄 Refresh'}
                </button>
              </div>

              {institutionCredits.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-state-icon">💳</div>
                  <p>No credit usage records found for the selected institution.</p>
                </div>
              ) : (
                <div className="table-container">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Institution</th>
                        <th>Credit Balance</th>
                        <th>Lifetime Used</th>
                        <th>Lifetime Earned</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {institutionCredits.map((ic) => (
                        <tr key={ic.institution_id}>
                          <td><strong>{ic.institution_name}</strong></td>
                          <td><span className="limit-badge">🪙 {ic.balance}</span></td>
                          <td><span className="limit-badge">📉 {ic.lifetime_used}</span></td>
                          <td><span className="limit-badge">📈 {ic.lifetime_earned}</span></td>
                          <td>
                            <button
                              className="action-btn"
                              onClick={() => { setSelectedCreditInstitutionId(ic.institution_id); setShowManualCreditModal(true); }}
                            >
                              ➕
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ================= AUDIT ================= */}
          {activeTab === 'audit' && (
            <div className="dashboard-section">
              <div className="section-header-actions">
                <h2>📋 Audit Logs</h2>
              </div>
              <div className="empty-state">
                <div className="empty-state-icon">📋</div>
                <p>Audit logging system will be connected here.</p>
              </div>
            </div>
          )}

        </main>
      </div>

      {/* ============================================ */}
      {/* MODALS */}
      {/* ============================================ */}

      {/* Announcement Modal */}
      <FormModal
        isOpen={showAnnounceModal}
        onClose={() => setShowAnnounceModal(false)}
        title="📢 Broadcast Announcement"
        onSave={handleSendAnnouncement}
        onSaveLabel="Send to All Institutions"
        saveLoading={announceLoading}
        size="md"
      >
        <form onSubmit={handleSendAnnouncement}>
          <div className="form-group">
            <label>Title *</label>
            <input
              type="text"
              placeholder="e.g., New AI Grading Feature Released!"
              value={announceTitle}
              onChange={(e) => setAnnounceTitle(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label>Category *</label>
            <select
              value={announceCategory}
              onChange={(e) => setAnnounceCategory(e.target.value as any)}
            >
              <option value="update">📢 General Update</option>
              <option value="feature">✨ New Feature</option>
              <option value="maintenance">🛠️ Maintenance Notice</option>
              <option value="alert">⚠️ Critical Alert</option>
            </select>
          </div>
          <div className="form-group">
            <label>Message Body *</label>
            <textarea
              placeholder="Write your message here..."
              value={announceBody}
              onChange={(e) => setAnnounceBody(e.target.value)}
              rows={5}
              required
            />
          </div>
        </form>
      </FormModal>

      {/* Edit Institution Modal */}
      <FormModal
        isOpen={showEditModal}
        onClose={() => setShowEditModal(false)}
        title={`✏️ Edit: ${selectedInstitution?.name || ''}`}
        onSave={() => setShowEditModal(false)}
        onSaveLabel="Close"
        size="lg"
      >
        <form>
          <div className="form-group">
            <label>Subscription Status</label>
            <select
              defaultValue={selectedInstitution?.subscription_status || 'inactive'}
              onChange={(e) => {
                if (selectedInstitution) {
                  supabase.from('institutions').update({ subscription_status: e.target.value }).eq('id', selectedInstitution.id).then(() => {
                    loadInstitutions();
                    loadEffectiveStatuses();
                  });
                }
              }}
            >
              <option value="trial">🎁 Trial</option>
              <option value="active">✅ Active</option>
              <option value="inactive">⏸️ Inactive</option>
              <option value="expired">⏰ Expired</option>
              <option value="suspended">🚫 Suspended</option>
            </select>
          </div>
          <div className="form-row">
            <div className="form-group">
              <label>Max Lecturers</label>
              <input
                type="number"
                defaultValue={selectedInstitution?.max_lecturers || 50}
                onChange={(e) => {
                  if (selectedInstitution) {
                    supabase.from('institutions').update({ max_lecturers: parseInt(e.target.value) }).eq('id', selectedInstitution.id).then(() => loadInstitutions());
                  }
                }}
              />
            </div>
            <div className="form-group">
              <label>Max Students</label>
              <input
                type="number"
                defaultValue={selectedInstitution?.max_students || 1000}
                onChange={(e) => {
                  if (selectedInstitution) {
                    supabase.from('institutions').update({ max_students: parseInt(e.target.value) }).eq('id', selectedInstitution.id).then(() => loadInstitutions());
                  }
                }}
              />
            </div>
          </div>
        </form>
      </FormModal>

      {/* Manual Credit Modal */}
      <FormModal
        isOpen={showManualCreditModal}
        onClose={() => setShowManualCreditModal(false)}
        title="➕ Manually Add AI Credits"
        onSave={handleManualCreditAdd}
        onSaveLabel="Add Credits"
        saveLoading={formLoading}
        size="md"
      >
        <div className="form-group">
          <label>Select Institution</label>
          <select
            value={selectedCreditInstitutionId === 'all' ? '' : selectedCreditInstitutionId}
            onChange={(e) => setSelectedCreditInstitutionId(e.target.value)}
            required
          >
            <option value="">Select an institution...</option>
            {institutions.map((inst) => (
              <option key={inst.id} value={inst.id}>{inst.name}</option>
            ))}
          </select>
        </div>
        <div className="form-group" style={{ marginTop: '16px' }}>
          <label>Amount to Add</label>
          <input
            type="number"
            min="1"
            max="1000000"
            value={manualCreditAmount}
            onChange={(e) => setManualCreditAmount(parseInt(e.target.value) || 0)}
            required
          />
          <small className="form-hint">This bypasses the paywall and directly adds credits.</small>
        </div>
      </FormModal>

      {/* Trial Modal */}
      <FormModal
        isOpen={showTrialModal}
        onClose={() => setShowTrialModal(false)}
        title={
          trialAction === 'start' ? `🎁 Start Free Trial — ${trialInstitution?.name}` :
          trialAction === 'extend' ? `⏱️ Extend Subscription — ${trialInstitution?.name}` :
          `🚫 Cancel Subscription — ${trialInstitution?.name}`
        }
        onSave={
          trialAction === 'start' ? handleStartTrial :
          trialAction === 'extend' ? handleExtendSubscription :
          handleCancelSubscription
        }
        onSaveLabel={
          trialAction === 'start' ? `Start ${trialDays}-Day Trial` :
          trialAction === 'extend' ? `Extend by ${trialDays} days` :
          'Cancel Subscription'
        }
        saveLoading={trialLoading}
        size="md"
      >
        {trialAction !== 'cancel' && (
          <div className="form-group">
            <label>Duration (days)</label>
            <input
              type="number"
              min={1}
              max={365}
              value={trialDays}
              onChange={(e) => setTrialDays(parseInt(e.target.value) || 30)}
            />
          </div>
        )}
        {trialAction === 'cancel' && (
          <div className="alert alert-error" style={{ margin: 0 }}>
            ⚠️ Cancelling will immediately block access for all users in this institution.
          </div>
        )}
      </FormModal>

    </div>
  );
};