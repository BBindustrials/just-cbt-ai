/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable react-hooks/immutability */
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../services/supabase/supabaseClient';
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
  const [institutions, setInstitutions] = useState<Institution[]>([]);
  const [inviteLinks, setInviteLinks] = useState<InviteLink[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showInviteLinksModal, setShowInviteLinksModal] = useState(false);
  const [selectedInstitution, setSelectedInstitution] = useState<Institution | null>(null);
  const [selectedInstitutionInvites, setSelectedInstitutionInvites] = useState<InviteLink[]>([]);
  const [message, setMessage] = useState<MessageWithLink | null>(null);
  const [messageTimeout, setMessageTimeout] = useState<ReturnType<typeof setTimeout> | null>(null);

  // Create form state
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
  const [formLoading, setFormLoading] = useState(false);

  // Stats
  const [stats, setStats] = useState({
    totalInstitutions: 0,
    activeInstitutions: 0,
    trialInstitutions: 0,
    expiredInstitutions: 0,
    totalLecturers: 0,
    totalStudents: 0,
    monthlyRevenue: 0,
  });

  // Credits
  const [institutionCredits, setInstitutionCredits] = useState<InstitutionCredit[]>([]);
  const [selectedCreditInstitutionId, setSelectedCreditInstitutionId] = useState('all');
  const [manualCreditAmount, setManualCreditAmount] = useState(500);
  const [showManualCreditModal, setShowManualCreditModal] = useState(false);
  const [creditLoading, setCreditLoading] = useState(false);

  // Active tab
  const [activeTab, setActiveTab] = useState<
    'institutions' | 'invite_links' | 'subscriptions' | 'support' | 'audit'
  >('institutions');

  // ============ EFFECTIVE STATUS MAP ============
  const [effectiveStatuses, setEffectiveStatuses] = useState<
    Record<string, EffectiveStatusRow>
  >({});

  // ============ TRIAL MODAL STATE ============
  const [showTrialModal, setShowTrialModal] = useState(false);
  const [trialInstitution, setTrialInstitution] = useState<Institution | null>(null);
  const [trialDays, setTrialDays] = useState(30);
  const [trialAction, setTrialAction] = useState<'start' | 'extend' | 'cancel'>('start');
  const [trialLoading, setTrialLoading] = useState(false);

  // ============ LIFECYCLE ============
  useEffect(() => {
    loadInstitutions();
    loadInviteLinks();
    loadStats();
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
      const { data, error } = await supabase
        .from('institutions')
        .select('*')
        .order('created_at', { ascending: false });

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

  /**
   * Fetches the computed effective_status + days_remaining for every institution.
   * Falls back gracefully if the view doesn't exist yet.
   */
  const loadEffectiveStatuses = async () => {
    try {
      const { data, error } = await supabase
        .from('institution_effective_status')
        .select('id, effective_status, days_remaining');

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
      const { data, error } = await supabase
        .from('invite_links')
        .select('*')
        .order('created_at', { ascending: false });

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
      const { data: instData } = await supabase
        .from('institutions')
        .select('subscription_status, subscription_expires_at, is_active');

      const { data: profilesData } = await supabase
        .from('profiles')
        .select('role')
        .in('role', ['lecturer', 'teacher', 'student']);

      const lecturers =
        profilesData?.filter((p) => p.role === 'lecturer' || p.role === 'teacher')
          .length || 0;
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
        monthlyRevenue: 0,
      });
    } catch (error) {
      console.error('Error loading stats:', error);
    }
  };

  const loadInstitutionCredits = async () => {
    setCreditLoading(true);
    try {
      let query = supabase
        .from('credits')
        .select('institution_id, balance, lifetime_used, lifetime_earned');

      if (selectedCreditInstitutionId !== 'all') {
        query = query.eq('institution_id', selectedCreditInstitutionId);
      }

      const { data, error } = await query;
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

  // ============ MESSAGE HELPERS ============

  const showMessage = (
    type: 'success' | 'error' | 'info',
    text: string,
    link?: string,
    linkLabel?: string
  ) => {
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

  // ============ CREATE INSTITUTION ============

  const handleCreateInstitution = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormLoading(true);
    clearMessage();

    try {
      const nowIso = new Date().toISOString();
      const expiresAt = new Date(
        Date.now() + 30 * 24 * 60 * 60 * 1000
      ).toISOString();

      const institutionData = {
        name: institutionName.trim(),
        abbreviation: institutionAbbreviation.trim().toUpperCase(),
        type: institutionType,
        // 30-day free trial by default
        subscription_plan: 'trial',
        subscription_status: 'trial',
        subscription_expires_at: expiresAt,
        trial_started_at: nowIso,
        trial_extended_count: 0,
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
        console.error('Institution creation error:', instError);
        throw new Error(`Failed to create institution: ${instError.message}`);
      }
      if (!institution) {
        throw new Error('Institution creation returned no data');
      }

      const inviteCode = generateInviteCode();
      const fullLink = `justcbt-institution-admin-invite-${inviteCode}`;
      const inviteLinkFull = `${window.location.origin}/accept-invitation?token=${inviteCode}`;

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
        })
        .select()
        .single();

      if (inviteError) {
        console.warn('Invite link creation failed:', inviteError.message);
      }

      // Grant 500 starting credits
      const { error: creditError } = await supabase.rpc(
        'grant_institution_credits',
        {
          p_institution_id: institution.id,
          p_amount: 500,
        }
      );

      if (creditError) {
        console.warn('Could not grant 500 institution credits:', creditError.message);
      }

      // Reset form
      setInstitutionName('');
      setInstitutionAbbreviation('');
      setAdminEmail('');
      setAdminFirstName('');
      setAdminLastName('');
      setInstitutionEmail('');
      setInstitutionPhone('');
      setMaxLecturers(50);
      setMaxStudents(1000);
      setShowCreateModal(false);

      showMessage(
        'info',
        `✅ Institution "${institutionName}" created with 30-day trial and 500 AI credits.`,
        inviteLinkFull,
        '📋 Copy invitation link (send to admin)'
      );

      await loadInstitutions();
      await loadInviteLinks();
      await loadStats();
    } catch (err: any) {
      console.error('Error creating institution:', err);
      showMessage('error', err.message || 'Failed to create institution');
    } finally {
      setFormLoading(false);
    }
  };

  // ============ TRIAL HANDLERS ============

  const openTrialModal = (
    institution: Institution,
    action: 'start' | 'extend' | 'cancel'
  ) => {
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

      showMessage(
        'success',
        `✅ ${trialDays}-day free trial started for "${trialInstitution.name}"`
      );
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

      showMessage(
        'success',
        `✅ Extended "${trialInstitution.name}" by ${trialDays} days`
      );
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
    if (
      !confirm(
        `Cancel subscription for "${trialInstitution.name}"?\n\nThe institution will lose access immediately.`
      )
    )
      return;

    setTrialLoading(true);

    try {
      const { error } = await supabase.rpc('cancel_institution_subscription', {
        p_institution_id: trialInstitution.id,
      });
      if (error) throw error;

      showMessage(
        'success',
        `Subscription cancelled for "${trialInstitution.name}"`
      );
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

  // ============ INVITE HANDLERS ============

  const handleGenerateNewInvite = async (institutionId: string) => {
    try {
      const inviteCode = generateInviteCode();
      const fullLink = `justcbt-institution-admin-invite-${inviteCode}`;
      const inviteLinkFull = `${window.location.origin}/accept-invitation?token=${inviteCode}`;

      const { data: inviteLink, error: inviteError } = await supabase
        .from('invite_links')
        .insert({
          institution_id: institutionId,
          invite_code: inviteCode,
          full_link: fullLink,
          created_by: user?.id,
          expires_at: new Date(
            Date.now() + 7 * 24 * 60 * 60 * 1000
          ).toISOString(),
          status: 'active',
        })
        .select()
        .single();

      if (inviteError) throw inviteError;

      await loadInviteLinks();

      if (showInviteLinksModal && selectedInstitution) {
        const filtered = inviteLinks.filter(
          (link) => link.institution_id === selectedInstitution.id
        );
        setSelectedInstitutionInvites([...filtered, inviteLink]);
      }

      showMessage(
        'success',
        '✅ New invite link generated successfully!',
        inviteLinkFull,
        '📋 Copy invite link'
      );
    } catch (err: any) {
      showMessage('error', err.message || 'Failed to generate invite link');
    }
  };

  const handleRevokeInvite = async (inviteId: string) => {
    if (
      !confirm(
        'Are you sure you want to revoke this invite link? It will no longer work.'
      )
    )
      return;

    try {
      const { error } = await supabase
        .from('invite_links')
        .update({ status: 'expired' })
        .eq('id', inviteId);

      if (error) throw error;

      showMessage('success', '✅ Invite link revoked successfully');
      await loadInviteLinks();

      if (showInviteLinksModal && selectedInstitution) {
        const filtered = inviteLinks.filter(
          (link) => link.institution_id === selectedInstitution.id
        );
        setSelectedInstitutionInvites(filtered);
      }
    } catch (err: any) {
      showMessage('error', err.message || 'Failed to revoke invite link');
    }
  };

  const handleViewInviteLinks = (institution: Institution) => {
    setSelectedInstitution(institution);
    const filtered = inviteLinks.filter(
      (link) => link.institution_id === institution.id
    );
    setSelectedInstitutionInvites(filtered);
    setShowInviteLinksModal(true);
  };

  // ============ INSTITUTION ACTIONS ============

  const handleToggleStatus = async (institutionId: string, currentStatus: boolean) => {
    if (
      !confirm(
        `Are you sure you want to ${currentStatus ? 'disable' : 'enable'} this institution?`
      )
    )
      return;

    try {
      const { error } = await supabase
        .from('institutions')
        .update({ is_active: !currentStatus })
        .eq('id', institutionId);

      if (error) throw error;

      showMessage(
        'success',
        `Institution ${currentStatus ? 'disabled' : 'enabled'}`
      );
      await loadInstitutions();
      await loadStats();
    } catch (err: any) {
      showMessage('error', err.message);
    }
  };

  const handleDeleteInstitution = async (institutionId: string) => {
    if (
      !confirm(
        'WARNING: This will delete ALL data for this institution. This action cannot be undone. Are you absolutely sure?'
      )
    )
      return;

    try {
      const { error } = await supabase
        .from('institutions')
        .delete()
        .eq('id', institutionId);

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

  // ============ RENDER: CREATE INSTITUTION FORM ============

  const renderCreateInstitutionForm = () => (
    <form onSubmit={handleCreateInstitution}>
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
        <small className="form-hint">Used for student IDs (e.g., AIS-JS1A-0001)</small>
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

      <hr />

      <h4 style={{ margin: '12px 0 10px', color: '#082f49', fontSize: '0.95rem' }}>
        👤 Institution Admin Account
      </h4>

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
        <small className="form-hint">
          This email will receive the invitation link and 500 free credits.
        </small>
      </div>

      <hr />

      <h4 style={{ margin: '12px 0 10px', color: '#082f49', fontSize: '0.95rem' }}>
        📞 Contact Information (Optional)
      </h4>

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

      <h4 style={{ margin: '12px 0 10px', color: '#082f49', fontSize: '0.95rem' }}>
        ⚙️ Institution Limits
      </h4>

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
          <small className="form-hint">Default: 50 lecturers</small>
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
          <small className="form-hint">Default: 1,000 students</small>
        </div>
      </div>

      <div
        style={{
          marginTop: 16,
          padding: 12,
          background: '#e0f2fe',
          borderRadius: 8,
          fontSize: '0.85rem',
          color: '#0369a1',
        }}
      >
        🎁 A <strong>30-day free trial</strong> will be started automatically.
        After it expires, you can extend it or convert to a paid plan from the
        institutions table.
      </div>
    </form>
  );

  // ============ RENDER: INVITE LINKS ============

  const renderInviteLinksContent = () => (
    <>
      <div
        style={{
          marginBottom: '16px',
          display: 'flex',
          gap: '12px',
          flexWrap: 'wrap',
        }}
      >
        <button
          className="btn-primary"
          onClick={() =>
            selectedInstitution && handleGenerateNewInvite(selectedInstitution.id)
          }
        >
          + Generate New Invite
        </button>
        <span
          style={{
            fontSize: '0.85rem',
            color: '#6b7a8f',
            alignSelf: 'center',
          }}
        >
          {selectedInstitutionInvites.filter((l) => l.status === 'active').length}{' '}
          active invites
        </span>
      </div>

      {selectedInstitutionInvites.length === 0 ? (
        <div className="empty-state" style={{ padding: '20px' }}>
          <div className="empty-state-icon">🔗</div>
          <p>No invite links found for this institution.</p>
        </div>
      ) : (
        <div className="institutions-table-container">
          <table className="institutions-table">
            <thead>
              <tr>
                <th>Invite Code</th>
                <th>Status</th>
                <th>Created</th>
                <th>Expires</th>
                <th>Used</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {selectedInstitutionInvites.map((link) => {
                const fullLink = `${window.location.origin}/accept-invitation?token=${link.invite_code}`;
                return (
                  <tr key={link.id}>
                    <td>
                      <code className="invite-code">{link.invite_code}</code>
                    </td>
                    <td>
                      <span
                        className={`status-badge ${getInviteStatusBadgeClass(
                          link.status
                        )}`}
                      >
                        {link.status.toUpperCase()}
                      </span>
                    </td>
                    <td>{formatDate(link.created_at)}</td>
                    <td>{formatDate(link.expires_at)}</td>
                    <td>{link.is_used ? formatDate(link.used_at) : 'Not used'}</td>
                    <td>
                      <div className="action-buttons">
                        {link.status === 'active' && (
                          <>
                            <button
                              className="action-btn"
                              title="Copy Link"
                              onClick={() => copyToClipboard(fullLink)}
                            >
                              📋
                            </button>
                            <button
                              className="action-btn delete"
                              title="Revoke Link"
                              onClick={() => handleRevokeInvite(link.id)}
                            >
                              🚫
                            </button>
                          </>
                        )}
                        {link.status === 'expired' && (
                          <span className="text-muted">Expired</span>
                        )}
                        {link.status === 'used' && (
                          <span className="text-muted">
                            Used on {formatDate(link.used_at)}
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );

  // ============ RENDER: EDIT INSTITUTION ============

  const renderEditInstitutionForm = () => (
    <form>
      <div className="form-group">
        <label>Subscription Status</label>
        <select
          defaultValue={selectedInstitution?.subscription_status || 'inactive'}
          onChange={(e) => {
            if (selectedInstitution) {
              supabase
                .from('institutions')
                .update({ subscription_status: e.target.value })
                .eq('id', selectedInstitution.id)
                .then(() => {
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
                supabase
                  .from('institutions')
                  .update({ max_lecturers: parseInt(e.target.value) })
                  .eq('id', selectedInstitution.id)
                  .then(() => loadInstitutions());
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
                supabase
                  .from('institutions')
                  .update({ max_students: parseInt(e.target.value) })
                  .eq('id', selectedInstitution.id)
                  .then(() => loadInstitutions());
              }
            }}
          />
        </div>
      </div>
    </form>
  );

  // ============ RENDER ============

  return (
    <div className="platform-admin-dashboard">
      <div className="dashboard-container">
        {/* Header */}
        <div className="dashboard-header">
          <div>
            <h1>🏛️ Platform Admin Dashboard</h1>
            <p className="dashboard-subtitle">
              Manage institutions, trials, subscriptions, and platform-wide settings
            </p>
          </div>
          <div className="user-info">
            <span className="user-name">
              👤 {user?.user_metadata?.first_name || user?.email}{' '}
              {user?.user_metadata?.last_name || ''}
            </span>
            <span className="role-badge">Platform Admin</span>
            <button onClick={signOut} className="logout-btn">
              🚪 Logout
            </button>
          </div>
        </div>

        {/* Message Alert */}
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
                  <button
                    className="btn-copy-link"
                    onClick={() => copyToClipboard(message.link!)}
                  >
                    📋 {message.linkLabel || 'Copy Link'}
                  </button>
                </div>
              )}
            </div>
            <button className="alert-close" onClick={clearMessage}>
              ✕
            </button>
          </div>
        )}

        {/* Stats Grid */}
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

        {/* Tab Navigation */}
        <div className="tab-navigation">
          <button
            className={`tab-btn ${activeTab === 'institutions' ? 'active' : ''}`}
            onClick={() => setActiveTab('institutions')}
          >
            🏛️ Institutions
          </button>
          <button
            className={`tab-btn ${activeTab === 'invite_links' ? 'active' : ''}`}
            onClick={() => setActiveTab('invite_links')}
          >
            🔗 Invite Links
          </button>
          <button
            className={`tab-btn ${activeTab === 'subscriptions' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('subscriptions');
              loadInstitutionCredits();
            }}
          >
            💳 AI Credits
          </button>
          <button
            className={`tab-btn ${activeTab === 'support' ? 'active' : ''}`}
            onClick={() => setActiveTab('support')}
          >
            🎫 Support Tickets
          </button>
          <button
            className={`tab-btn ${activeTab === 'audit' ? 'active' : ''}`}
            onClick={() => setActiveTab('audit')}
          >
            📋 Audit Logs
          </button>
        </div>

        {/* ============ INSTITUTIONS TAB ============ */}
        {activeTab === 'institutions' && (
          <div className="dashboard-section">
            <div className="section-header-actions">
              <div className="section-title">
                <span>🏛️</span> All Institutions
              </div>
              <button
                className="btn-primary"
                onClick={() => navigate('/platform-admin/institutions/create')}
              >
                + Create New Institution
              </button>
            </div>

            {loading ? (
              <div className="loading-spinner">
                <div className="spinner"></div>
              </div>
            ) : institutions.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-icon">🏛️</div>
                <p>No institutions yet. Create your first institution above.</p>
              </div>
            ) : (
              <div className="institutions-table-container">
                <table className="institutions-table">
                  <thead>
                    <tr>
                      <th>Institution</th>
                      <th>Abbr.</th>
                      <th>Type</th>
                      <th>Subscription</th>
                      <th>Days Left</th>
                      <th>Limits</th>
                      <th>Created</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {institutions.map((inst) => {
                      const eff = effectiveStatuses[inst.id];
                      const effectiveStatus =
                        eff?.effective_status ?? inst.subscription_status;
                      const daysLeft = eff?.days_remaining ?? null;
                      const isCancellable = ['trial', 'active'].includes(
                        inst.subscription_status
                      );
                      const isExtendable = ['trial', 'active', 'expired'].includes(
                        inst.subscription_status
                      );
                      const isStartable =
                        !inst.subscription_status ||
                        inst.subscription_status === 'inactive';

                      return (
                        <tr key={inst.id}>
                          <td className="institution-name">
                            <strong>{inst.name}</strong>
                          </td>
                          <td>
                            <span className="institution-abbr">
                              {inst.abbreviation}
                            </span>
                          </td>
                          <td>{getInstitutionTypeLabel(inst.type)}</td>
                          <td>
                            <EffectiveStatusBadge
                              status={effectiveStatus}
                              isActive={inst.is_active}
                            />
                          </td>
                          <td>
                            {daysLeft != null ? (
                              <span
                                className={`days-remaining ${
                                  daysLeft <= 3
                                    ? 'days-critical'
                                    : daysLeft <= 7
                                    ? 'days-warning'
                                    : ''
                                }`}
                              >
                                {daysLeft} {daysLeft === 1 ? 'day' : 'days'}
                              </span>
                            ) : (
                              <span className="no-expiry">—</span>
                            )}
                          </td>
                          <td>
                            <span className="limit-badge">
                              👥 {inst.max_lecturers || 50}
                            </span>
                            <span className="limit-badge">
                              🎓 {inst.max_students || 1000}
                            </span>
                          </td>
                          <td>{formatDate(inst.created_at)}</td>
                          <td>
                            <div className="action-buttons">
                              {/* Trial actions */}
                              {isStartable && (
                                <button
                                  className="action-btn trial"
                                  title="Start Free Trial"
                                  onClick={() => openTrialModal(inst, 'start')}
                                >
                                  🎁
                                </button>
                              )}
                              {isExtendable && (
                                <button
                                  className="action-btn extend"
                                  title="Extend Subscription"
                                  onClick={() => openTrialModal(inst, 'extend')}
                                >
                                  ⏱️
                                </button>
                              )}
                              {isCancellable && (
                                <button
                                  className="action-btn cancel"
                                  title="Cancel Subscription"
                                  onClick={() => openTrialModal(inst, 'cancel')}
                                >
                                  🚫
                                </button>
                              )}

                              {/* Existing actions */}
                              <button
                                className="action-btn"
                                title="View Invite Links"
                                onClick={() => handleViewInviteLinks(inst)}
                              >
                                🔗
                              </button>
                              <button
                                className="action-btn"
                                title="Edit Institution"
                                onClick={() => {
                                  setSelectedInstitution(inst);
                                  setShowEditModal(true);
                                }}
                              >
                                ✏️
                              </button>
                              <button
                                className={`action-btn ${
                                  inst.is_active ? 'suspend' : 'activate'
                                }`}
                                title={
                                  inst.is_active
                                    ? 'Disable Institution (kill switch)'
                                    : 'Enable Institution'
                                }
                                onClick={() =>
                                  handleToggleStatus(inst.id, inst.is_active)
                                }
                              >
                                {inst.is_active ? '⏸️' : '▶️'}
                              </button>
                              <button
                                className="action-btn delete"
                                title="Delete Institution (IRREVERSIBLE)"
                                onClick={() => handleDeleteInstitution(inst.id)}
                              >
                                🗑️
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
        )}

        {/* ============ INVITE LINKS TAB ============ */}
        {activeTab === 'invite_links' && (
          <div className="dashboard-section">
            <div className="section-header-actions">
              <div className="section-title">
                <span>🔗</span> All Invite Links
              </div>
            </div>

            {inviteLinks.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-icon">🔗</div>
                <p>
                  No invite links generated yet. Create an institution to
                  generate an invite link.
                </p>
              </div>
            ) : (
              <div className="institutions-table-container">
                <table className="institutions-table">
                  <thead>
                    <tr>
                      <th>Institution</th>
                      <th>Invite Code</th>
                      <th>Status</th>
                      <th>Created</th>
                      <th>Expires</th>
                      <th>Used</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inviteLinks.map((link) => {
                      const institution = institutions.find(
                        (i) => i.id === link.institution_id
                      );
                      const fullLink = `${window.location.origin}/accept-invitation?token=${link.invite_code}`;
                      return (
                        <tr key={link.id}>
                          <td>
                            <strong>
                              {institution?.name || 'Unknown Institution'}
                            </strong>
                            <br />
                            <span className="institution-abbr">
                              {institution?.abbreviation || ''}
                            </span>
                          </td>
                          <td>
                            <code className="invite-code">
                              {link.invite_code}
                            </code>
                          </td>
                          <td>
                            <span
                              className={`status-badge ${getInviteStatusBadgeClass(
                                link.status
                              )}`}
                            >
                              {link.status.toUpperCase()}
                            </span>
                          </td>
                          <td>{formatDate(link.created_at)}</td>
                          <td>{formatDate(link.expires_at)}</td>
                          <td>
                            {link.is_used ? formatDate(link.used_at) : 'Not used'}
                          </td>
                          <td>
                            <div className="action-buttons">
                              {link.status === 'active' && (
                                <>
                                  <button
                                    className="action-btn"
                                    title="Copy Link"
                                    onClick={() => copyToClipboard(fullLink)}
                                  >
                                    📋
                                  </button>
                                  <button
                                    className="action-btn delete"
                                    title="Revoke Link"
                                    onClick={() => handleRevokeInvite(link.id)}
                                  >
                                    🚫
                                  </button>
                                </>
                              )}
                              {link.status === 'expired' && (
                                <span className="text-muted">Expired</span>
                              )}
                              {link.status === 'used' && (
                                <span className="text-muted">Used</span>
                              )}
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

        {/* ============ SUBSCRIPTIONS TAB ============ */}
        {activeTab === 'subscriptions' && (
          <div className="dashboard-section">
            <div className="section-header-actions">
              <div className="section-title">
                <span>💳</span> Institution AI Credit Usage & Manual Grants
              </div>
              <button
                className="btn-primary"
                onClick={() => setShowManualCreditModal(true)}
                style={{
                  background: 'linear-gradient(135deg, #7c3aed, #8b5cf6)',
                }}
              >
                + Manually Add Credits
              </button>
            </div>

            <div
              className="filter-bar"
              style={{
                marginBottom: '16px',
                display: 'flex',
                gap: '12px',
                alignItems: 'center',
              }}
            >
              <select
                value={selectedCreditInstitutionId}
                onChange={(e) => setSelectedCreditInstitutionId(e.target.value)}
                className="filter-select"
                style={{
                  padding: '10px 14px',
                  border: '2px solid #e2e8f0',
                  borderRadius: '8px',
                  minWidth: '200px',
                }}
              >
                <option value="all">All Institutions</option>
                {institutions.map((inst) => (
                  <option key={inst.id} value={inst.id}>
                    {inst.name}
                  </option>
                ))}
              </select>
              <button
                className="btn-secondary"
                onClick={loadInstitutionCredits}
                disabled={creditLoading}
              >
                {creditLoading ? '⏳ Loading...' : '🔄 Refresh Credits'}
              </button>
            </div>

            {institutionCredits.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-icon">💳</div>
                <p>No credit usage records found for the selected institution.</p>
              </div>
            ) : (
              <div className="institutions-table-container">
                <table className="institutions-table">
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
                        <td className="institution-name">
                          <strong>{ic.institution_name}</strong>
                        </td>
                        <td>
                          <span className="limit-badge">🪙 {ic.balance}</span>
                        </td>
                        <td>
                          <span className="limit-badge">
                            📉 {ic.lifetime_used}
                          </span>
                        </td>
                        <td>
                          <span className="limit-badge">
                            📈 {ic.lifetime_earned}
                          </span>
                        </td>
                        <td>
                          <button
                            className="action-btn"
                            title="Manually Add Credits to this Institution"
                            onClick={() => {
                              setSelectedCreditInstitutionId(ic.institution_id);
                              setShowManualCreditModal(true);
                            }}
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

        {/* ============ SUPPORT TAB ============ */}
        {activeTab === 'support' && (
          <div className="dashboard-section">
            <div className="section-title">
              <span>🎫</span> Support Tickets
            </div>
            <div className="support-info">
              <div className="info-card">
                <h4>Ticket System</h4>
                <p>Support ticket system will be integrated here.</p>
              </div>
            </div>
          </div>
        )}

        {/* ============ AUDIT TAB ============ */}
        {activeTab === 'audit' && (
          <div className="dashboard-section">
            <div className="section-title">
              <span>📋</span> Audit Logs
            </div>
            <div className="audit-info">
              <div className="info-card">
                <h4>System Audit Trail</h4>
                <p>Every action is logged for compliance.</p>
              </div>
            </div>
          </div>
        )}

        {/* ============================================ */}
        {/* MODALS */}
        {/* ============================================ */}

        {/* Create Institution Modal */}
        <FormModal
          isOpen={showCreateModal}
          onClose={() => setShowCreateModal(false)}
          title="🏛️ Create New Institution"
          onSave={() => {}}
          onSaveLabel="Create Institution"
          saveLoading={formLoading}
          size="xl"
        >
          {renderCreateInstitutionForm()}
        </FormModal>

        {/* Edit Institution Modal */}
        <FormModal
          isOpen={showEditModal}
          onClose={() => setShowEditModal(false)}
          title={`✏️ Edit Institution: ${selectedInstitution?.name || ''}`}
          onSave={() => setShowEditModal(false)}
          onSaveLabel="Close"
          size="lg"
        >
          {renderEditInstitutionForm()}
        </FormModal>

        {/* Invite Links Modal */}
        <FormModal
          isOpen={showInviteLinksModal}
          onClose={() => setShowInviteLinksModal(false)}
          title={`🔗 Invite Links - ${selectedInstitution?.name || ''}`}
          onSave={() => setShowInviteLinksModal(false)}
          onSaveLabel="Close"
          size="xl"
        >
          {renderInviteLinksContent()}
        </FormModal>

        {/* Manual Credit Modal */}
        <FormModal
          isOpen={showManualCreditModal}
          onClose={() => setShowManualCreditModal(false)}
          title="➕ Manually Add AI Credits to Institution"
          onSave={handleManualCreditAdd}
          onSaveLabel="Add Credits"
          saveLoading={formLoading}
          size="md"
        >
          <div className="form-group">
            <label>Select Institution</label>
            <select
              value={
                selectedCreditInstitutionId === 'all'
                  ? institutionCredits[0]?.institution_id || ''
                  : selectedCreditInstitutionId
              }
              onChange={(e) => setSelectedCreditInstitutionId(e.target.value)}
              className="form-control"
              style={{
                width: '100%',
                padding: '12px',
                borderRadius: '8px',
                border: '1px solid #e2e8f0',
              }}
            >
              <option value="">Select an institution...</option>
              {institutions.map((inst) => (
                <option key={inst.id} value={inst.id}>
                  {inst.name}
                </option>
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
              onChange={(e) =>
                setManualCreditAmount(parseInt(e.target.value) || 0)
              }
              style={{
                width: '100%',
                padding: '12px',
                borderRadius: '8px',
                border: '1px solid #e2e8f0',
              }}
            />
            <small className="form-hint">
              This bypasses the paywall and directly adds credits.
            </small>
          </div>
        </FormModal>

        {/* ============================================ */}
        {/* TRIAL / SUBSCRIPTION MODAL */}
        {/* ============================================ */}
        <FormModal
          isOpen={showTrialModal}
          onClose={() => setShowTrialModal(false)}
          title={
            trialAction === 'start'
              ? `🎁 Start Free Trial — ${trialInstitution?.name || ''}`
              : trialAction === 'extend'
              ? `⏱️ Extend Subscription — ${trialInstitution?.name || ''}`
              : `🚫 Cancel Subscription — ${trialInstitution?.name || ''}`
          }
          onSave={
            trialAction === 'start'
              ? handleStartTrial
              : trialAction === 'extend'
              ? handleExtendSubscription
              : handleCancelSubscription
          }
          onSaveLabel={
            trialAction === 'start'
              ? `Start ${trialDays}-Day Trial`
              : trialAction === 'extend'
              ? `Extend by ${trialDays} days`
              : 'Cancel Subscription'
          }
          saveLoading={trialLoading}
          size="md"
        >
          {trialAction !== 'cancel' && (
            <>
              <div className="form-group">
                <label>Duration (days)</label>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={trialDays}
                  onChange={(e) =>
                    setTrialDays(parseInt(e.target.value) || 30)
                  }
                  style={{
                    width: '100%',
                    padding: '12px',
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                  }}
                />
                <small className="form-hint">
                  {trialAction === 'start'
                    ? 'Standard trial is 30 days. Change only for special cases.'
                    : 'Extends from the current expiry date (or today if already expired).'}
                </small>
              </div>

              <div
                style={{
                  marginTop: 12,
                  padding: 12,
                  background: '#e0f2fe',
                  borderRadius: 8,
                  fontSize: '0.85rem',
                  color: '#0369a1',
                }}
              >
                {trialAction === 'start' && (
                  <>
                    Starting the trial will:
                    <ul style={{ margin: '8px 0 0 20px', padding: 0 }}>
                      <li>
                        Set <code>subscription_status = 'trial'</code>
                      </li>
                      <li>
                        Set <code>subscription_expires_at</code> to now +{' '}
                        {trialDays} days
                      </li>
                      <li>
                        Set <code>subscription_plan = 'trial'</code>
                      </li>
                      <li>Enable full institution access immediately</li>
                    </ul>
                  </>
                )}
                {trialAction === 'extend' && (
                  <>
                    Extending will add <strong>{trialDays} days</strong> to the
                    current expiry date and increment the extension counter.
                  </>
                )}
              </div>
            </>
          )}

          {trialAction === 'cancel' && (
            <div
              style={{
                padding: 12,
                background: '#fee2e2',
                borderRadius: 8,
                color: '#991b1b',
                fontSize: '0.85rem',
              }}
            >
              ⚠️ <strong>Cancelling will immediately:</strong>
              <ul style={{ margin: '8px 0 0 20px', padding: 0 }}>
                <li>
                  Set <code>subscription_status = 'inactive'</code>
                </li>
                <li>
                  Clear <code>subscription_expires_at</code>
                </li>
                <li>Block new exam assignments for this institution</li>
                <li>Prevent students and lecturers from logging in</li>
              </ul>
              This can be reversed by starting a new trial or setting the status
              manually.
            </div>
          )}
        </FormModal>
      </div>
    </div>
  );
};