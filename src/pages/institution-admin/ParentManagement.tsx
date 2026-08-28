/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, useEffect, useRef } from 'react';
import { supabase } from '../../services/supabase/supabaseClient';
import './ParentManagement.css';

interface Parent {
  id: string;
  institution_id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  relationship: string;
  address: string;
  occupation: string;
  access_code: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  children_count?: number;
  children?: StudentLink[];
}

interface StudentLink {
  id: string;
  student_id: string;
  student_name: string;
  class_name: string;
  relationship: string;
  student_parent_id: string;
}

interface Student {
  id: string;
  student_id: string;
  first_name: string;
  last_name: string;
  class_id?: string;
  class_name?: string;
}

interface Class {
  id: string;
  name: string;
}

export const ParentManagement = ({ institutionId, classes, students }: any) => {
  const [loading, setLoading] = useState(true);
  const [parents, setParents] = useState<Parent[]>([]);
  const [filteredParents, setFilteredParents] = useState<Parent[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedParent, setSelectedParent] = useState<Parent | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [showChildrenModal, setShowChildrenModal] = useState(false);
  const [message, setMessage] = useState<{ type: string; text: string } | null>(null);
  const [formLoading, setFormLoading] = useState(false);
  const [schoolAbbreviation, setSchoolAbbreviation] = useState('SCH');

  // Student search state for linking
  const [studentSearchTerm, setStudentSearchTerm] = useState('');
  const [expandedClasses, setExpandedClasses] = useState<Set<string>>(new Set());

  // Form state
  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    relationship: 'guardian',
    address: '',
    occupation: '',
  });

  // Link form state
  const [linkFormData, setLinkFormData] = useState({
    studentIds: [] as string[],
    relationship: 'guardian',
  });

  // Stats
  const [stats, setStats] = useState({
    totalParents: 0,
    activeParents: 0,
    totalChildren: 0,
    parentsWithChildren: 0,
  });

  // Load school abbreviation on mount
  useEffect(() => {
    if (institutionId) {
      loadSchoolAbbreviation();
      loadParents();
    }
  }, [institutionId]);

  // Filter parents when search changes
  useEffect(() => {
    filterParents();
  }, [searchTerm, parents]);

  const loadSchoolAbbreviation = async () => {
    try {
      const { data, error } = await supabase
        .from('institutions')
        .select('abbreviation')
        .eq('id', institutionId)
        .single();

      if (error) {
        console.error('Error loading school abbreviation:', error);
        setSchoolAbbreviation('SCH');
        return;
      }

      if (data?.abbreviation) {
        setSchoolAbbreviation(data.abbreviation.toUpperCase());
      } else {
        setSchoolAbbreviation('SCH');
      }
    } catch (error) {
      console.error('Error loading school abbreviation:', error);
      setSchoolAbbreviation('SCH');
    }
  };

  const loadParents = async () => {
    if (!institutionId) return;

    setLoading(true);
    try {
      const { data: parentsData, error: parentsError } = await supabase
        .from('parents')
        .select('*')
        .eq('institution_id', institutionId)
        .order('created_at', { ascending: false });

      if (parentsError) throw parentsError;

      const { data: linksData, error: linksError } = await supabase
        .from('student_parents')
        .select('parent_id, student_id, relationship')
        .in('parent_id', parentsData?.map(p => p.id) || []);

      if (linksError) throw linksError;

      const childCounts: Record<string, number> = {};
      linksData?.forEach((link: any) => {
        childCounts[link.parent_id] = (childCounts[link.parent_id] || 0) + 1;
      });

      const parentsWithCount = parentsData?.map((parent: any) => ({
        ...parent,
        children_count: childCounts[parent.id] || 0,
      })) || [];

      setParents(parentsWithCount);
      setFilteredParents(parentsWithCount);

      const activeParents = parentsWithCount.filter(p => p.is_active !== false);
      const parentsWithChildren = parentsWithCount.filter(p => (p.children_count || 0) > 0);
      const totalChildren = linksData?.length || 0;

      setStats({
        totalParents: parentsWithCount.length,
        activeParents: activeParents.length,
        totalChildren: totalChildren,
        parentsWithChildren: parentsWithChildren.length,
      });

    } catch (error: any) {
      console.error('Error loading parents:', error);
      showMessage('error', `Failed to load parents: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const filterParents = () => {
    if (!searchTerm.trim()) {
      setFilteredParents(parents);
      return;
    }

    const term = searchTerm.toLowerCase();
    const filtered = parents.filter(p => 
      p.first_name.toLowerCase().includes(term) ||
      p.last_name.toLowerCase().includes(term) ||
      (p.email && p.email.toLowerCase().includes(term)) ||
      (p.phone && p.phone.includes(term)) ||
      (p.access_code && p.access_code.toLowerCase().includes(term))
    );
    setFilteredParents(filtered);
  };

  // ============================================
  // GENERATE ACCESS CODE - Phone-based
  // ============================================
  const generateAccessCode = (phone: string): string => {
    const cleanPhone = phone.replace(/\D/g, '');
    const lastFour = cleanPhone.slice(-4);
    
    if (lastFour.length < 4) {
      const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
      return `${schoolAbbreviation}-${random}`;
    }
    
    return `${schoolAbbreviation}-${lastFour}`;
  };

  // ============================================
  // GROUP STUDENTS BY CLASS
  // ============================================
  const getGroupedStudents = () => {
    if (!students || students.length === 0) return {};

    // Filter students by search term
    const filtered = students.filter((s: any) => {
      if (!studentSearchTerm.trim()) return true;
      const term = studentSearchTerm.toLowerCase();
      const fullName = `${s.first_name} ${s.last_name}`.toLowerCase();
      return fullName.includes(term) || 
             (s.student_id && s.student_id.toLowerCase().includes(term));
    });

    // Group by class
    const grouped: Record<string, any[]> = {};
    filtered.forEach((student: any) => {
      const className = student.class_name || 'Unassigned';
      if (!grouped[className]) {
        grouped[className] = [];
      }
      grouped[className].push(student);
    });

    return grouped;
  };

  // ============================================
  // TOGGLE CLASS EXPANSION
  // ============================================
  const toggleClassExpansion = (className: string) => {
    const newExpanded = new Set(expandedClasses);
    if (newExpanded.has(className)) {
      newExpanded.delete(className);
    } else {
      newExpanded.add(className);
    }
    setExpandedClasses(newExpanded);
  };

  // ============================================
  // EXPAND ALL CLASSES
  // ============================================
  const expandAllClasses = () => {
    const grouped = getGroupedStudents();
    const allClassNames = Object.keys(grouped);
    setExpandedClasses(new Set(allClassNames));
  };

  // ============================================
  // COLLAPSE ALL CLASSES
  // ============================================
  const collapseAllClasses = () => {
    setExpandedClasses(new Set());
  };

  const handleAddParent = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormLoading(true);

    try {
      if (!formData.phone || formData.phone.replace(/\D/g, '').length < 10) {
        showMessage('error', 'Please enter a valid phone number (minimum 10 digits)');
        setFormLoading(false);
        return;
      }

      const accessCode = generateAccessCode(formData.phone);

      const { data: existingParent, error: checkError } = await supabase
        .from('parents')
        .select('id')
        .eq('access_code', accessCode)
        .maybeSingle();

      if (checkError && checkError.code !== 'PGRST116') {
        throw checkError;
      }

      if (existingParent) {
        showMessage('error', `Access code "${accessCode}" already exists. Please check the phone number.`);
        setFormLoading(false);
        return;
      }

      const { data: parentData, error: parentError } = await supabase
        .from('parents')
        .insert({
          institution_id: institutionId,
          first_name: formData.first_name.trim(),
          last_name: formData.last_name.trim(),
          email: formData.email.trim() || null,
          phone: formData.phone.trim(),
          relationship: formData.relationship,
          address: formData.address.trim() || null,
          occupation: formData.occupation.trim() || null,
          access_code: accessCode,
          is_active: true,
          updated_at: new Date().toISOString(),
        })
        .select()
        .single();

      if (parentError) {
        console.error('Parent insert error:', parentError);
        throw parentError;
      }

      showMessage('success', `✅ Parent "${formData.first_name} ${formData.last_name}" added successfully!`);
      showMessage('info', `🔑 Access Code: ${accessCode} (Share with parent)`);

      setFormData({
        first_name: '',
        last_name: '',
        email: '',
        phone: '',
        relationship: 'guardian',
        address: '',
        occupation: '',
      });
      setShowAddModal(false);
      await loadParents();

    } catch (error: any) {
      console.error('Error adding parent:', error);
      showMessage('error', `Failed to add parent: ${error.message}`);
    } finally {
      setFormLoading(false);
    }
  };

  const handleEditParent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedParent) return;

    setFormLoading(true);

    try {
      let accessCode = selectedParent.access_code;
      if (formData.phone !== selectedParent.phone) {
        accessCode = generateAccessCode(formData.phone);
        
        const { data: existingParent, error: checkError } = await supabase
          .from('parents')
          .select('id')
          .eq('access_code', accessCode)
          .neq('id', selectedParent.id)
          .maybeSingle();

        if (checkError && checkError.code !== 'PGRST116') {
          throw checkError;
        }

        if (existingParent) {
          showMessage('error', `Access code "${accessCode}" already exists. Please check the phone number.`);
          setFormLoading(false);
          return;
        }
      }

      const { error } = await supabase
        .from('parents')
        .update({
          first_name: formData.first_name.trim(),
          last_name: formData.last_name.trim(),
          email: formData.email.trim() || null,
          phone: formData.phone.trim(),
          relationship: formData.relationship,
          address: formData.address.trim() || null,
          occupation: formData.occupation.trim() || null,
          access_code: accessCode,
          updated_at: new Date().toISOString(),
        })
        .eq('id', selectedParent.id);

      if (error) throw error;

      showMessage('success', `✅ Parent updated successfully!`);
      if (accessCode !== selectedParent.access_code) {
        showMessage('info', `🔑 New Access Code: ${accessCode}`);
      }
      setShowEditModal(false);
      setSelectedParent(null);
      await loadParents();

    } catch (error: any) {
      console.error('Error updating parent:', error);
      showMessage('error', `Failed to update parent: ${error.message}`);
    } finally {
      setFormLoading(false);
    }
  };

  const handleLinkStudents = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedParent || linkFormData.studentIds.length === 0) {
      showMessage('error', 'Please select at least one student');
      return;
    }

    setFormLoading(true);

    try {
      const { data: existingLinks } = await supabase
        .from('student_parents')
        .select('student_id')
        .eq('parent_id', selectedParent.id)
        .in('student_id', linkFormData.studentIds);

      const existingStudentIds = existingLinks?.map(l => l.student_id) || [];
      const newStudentIds = linkFormData.studentIds.filter(id => !existingStudentIds.includes(id));

      if (newStudentIds.length === 0) {
        showMessage('info', 'All selected students are already linked to this parent');
        setFormLoading(false);
        return;
      }

      const links = newStudentIds.map(studentId => ({
        student_id: studentId,
        parent_id: selectedParent.id,
        relationship: linkFormData.relationship,
        can_view_results: true,
        can_receive_notifications: true,
      }));

      const { error } = await supabase
        .from('student_parents')
        .insert(links);

      if (error) throw error;

      showMessage('success', `✅ Linked ${links.length} student(s) to ${selectedParent.first_name} ${selectedParent.last_name}`);
      setShowLinkModal(false);
      setLinkFormData({ studentIds: [], relationship: 'guardian' });
      setStudentSearchTerm('');
      await loadParents();

    } catch (error: any) {
      console.error('Error linking students:', error);
      showMessage('error', `Failed to link students: ${error.message}`);
    } finally {
      setFormLoading(false);
    }
  };

  const handleUnlinkStudent = async (studentParentId: string) => {
    if (!confirm('Remove this student from the parent\'s list?')) return;

    try {
      const { error } = await supabase
        .from('student_parents')
        .delete()
        .eq('id', studentParentId);

      if (error) throw error;

      showMessage('success', '✅ Student unlinked successfully');
      await loadParents();
      if (selectedParent) {
        await loadChildrenForParent(selectedParent.id);
      }

    } catch (error: any) {
      console.error('Error unlinking student:', error);
      showMessage('error', `Failed to unlink student: ${error.message}`);
    }
  };

  const loadChildrenForParent = async (parentId: string) => {
    try {
      const { data, error } = await supabase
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
            class:class_id (name)
          )
        `)
        .eq('parent_id', parentId);

      if (error) throw error;

      const children = data?.map((item: any) => ({
        id: item.student?.id,
        student_id: item.student?.student_id,
        student_name: `${item.student?.first_name || ''} ${item.student?.last_name || ''}`.trim(),
        class_name: item.student?.class?.name || 'N/A',
        relationship: item.relationship,
        student_parent_id: item.id,
      })) || [];

      setSelectedParent(prev => prev ? { ...prev, children } : prev);
      setShowChildrenModal(true);

    } catch (error: any) {
      console.error('Error loading children:', error);
      showMessage('error', `Failed to load children: ${error.message}`);
    }
  };

  const handleToggleActive = async (parentId: string, currentStatus: boolean) => {
    try {
      const { error } = await supabase
        .from('parents')
        .update({ 
          is_active: !currentStatus,
          updated_at: new Date().toISOString()
        })
        .eq('id', parentId);

      if (error) throw error;

      showMessage('success', `Parent ${!currentStatus ? 'activated' : 'deactivated'} successfully`);
      await loadParents();

    } catch (error: any) {
      console.error('Error toggling parent status:', error);
      showMessage('error', `Failed to update parent status: ${error.message}`);
    }
  };

  const handleResendAccessCode = async (parentId: string) => {
    try {
      const { data: parent, error: fetchError } = await supabase
        .from('parents')
        .select('phone')
        .eq('id', parentId)
        .single();

      if (fetchError) throw fetchError;

      if (!parent?.phone) {
        showMessage('error', 'Parent has no phone number. Please update their phone first.');
        return;
      }

      const newCode = generateAccessCode(parent.phone);

      const { error } = await supabase
        .from('parents')
        .update({ 
          access_code: newCode,
          updated_at: new Date().toISOString()
        })
        .eq('id', parentId);

      if (error) throw error;

      showMessage('success', `✅ New access code generated: ${newCode}`);
      showMessage('info', '📋 Share this code with the parent');
      await loadParents();

    } catch (error: any) {
      console.error('Error generating access code:', error);
      showMessage('error', `Failed to generate access code: ${error.message}`);
    }
  };

  const showMessage = (type: string, text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 5000);
  };

  const openAddModal = () => {
    setFormData({
      first_name: '',
      last_name: '',
      email: '',
      phone: '',
      relationship: 'guardian',
      address: '',
      occupation: '',
    });
    setShowAddModal(true);
  };

  const openEditModal = (parent: Parent) => {
    setSelectedParent(parent);
    setFormData({
      first_name: parent.first_name,
      last_name: parent.last_name,
      email: parent.email || '',
      phone: parent.phone || '',
      relationship: parent.relationship || 'guardian',
      address: parent.address || '',
      occupation: parent.occupation || '',
    });
    setShowEditModal(true);
  };

  const openLinkModal = (parent: Parent) => {
    setSelectedParent(parent);
    setLinkFormData({ studentIds: [], relationship: 'guardian' });
    setStudentSearchTerm('');
    setExpandedClasses(new Set());
    setShowLinkModal(true);
  };

  if (loading) {
    return (
      <div className="parent-management-loading">
        <div className="spinner"></div>
        <p>Loading parents...</p>
      </div>
    );
  }

  return (
    <div className="parent-management-container">
      {/* Header */}
      <div className="parent-management-header">
        <div className="header-left">
          <h2>👪 Parent Management</h2>
          <p>Manage parents/guardians and link them to students</p>
          <p className="access-code-info">
            🔑 Access Code Format: <strong>{schoolAbbreviation}-XXXX</strong> (Last 4 digits of phone number)
          </p>
        </div>
        <button className="btn-primary" onClick={openAddModal}>
          ➕ Add Parent
        </button>
      </div>

      {/* Message */}
      {message && (
        <div className={`alert alert-${message.type}`}>
          {message.text}
          <button className="alert-close" onClick={() => setMessage(null)}>✕</button>
        </div>
      )}

      {/* Stats */}
      <div className="parent-stats">
        <div className="stat-card">
          <span className="stat-value">{stats.totalParents}</span>
          <span className="stat-label">👪 Total Parents</span>
        </div>
        <div className="stat-card">
          <span className="stat-value">{stats.activeParents}</span>
          <span className="stat-label">✅ Active Parents</span>
        </div>
        <div className="stat-card">
          <span className="stat-value">{stats.totalChildren}</span>
          <span className="stat-label">👨‍🎓 Children Linked</span>
        </div>
        <div className="stat-card">
          <span className="stat-value">{stats.parentsWithChildren}</span>
          <span className="stat-label">👪 Parents with Children</span>
        </div>
      </div>

      {/* Search & Filter */}
      <div className="parent-filters">
        <input
          type="text"
          placeholder="🔍 Search parents by name, email, phone, or access code..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="search-input"
        />
        <span className="result-count">{filteredParents.length} parents found</span>
      </div>

      {/* Parent Grid */}
      <div className="parent-grid">
        {filteredParents.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">👪</div>
            <p>No parents found</p>
            <p className="empty-sub">Click "Add Parent" to create your first parent record</p>
          </div>
        ) : (
          filteredParents.map((parent) => (
            <div key={parent.id} className={`parent-card ${parent.is_active === false ? 'inactive' : ''}`}>
              <div className="parent-card-header">
                <div className="parent-avatar">
                  {parent.first_name.charAt(0)}{parent.last_name.charAt(0)}
                </div>
                <div className="parent-info">
                  <h3>{parent.first_name} {parent.last_name}</h3>
                  <span className={`status-badge ${parent.is_active !== false ? 'active' : 'inactive'}`}>
                    {parent.is_active !== false ? '✅ Active' : '⭕ Inactive'}
                  </span>
                </div>
                <div className="parent-actions">
                  <button 
                    className="action-btn" 
                    onClick={() => loadChildrenForParent(parent.id)}
                    title="View Children"
                  >
                    👨‍👩‍👧‍👦
                  </button>
                  <button 
                    className="action-btn" 
                    onClick={() => openEditModal(parent)}
                    title="Edit Parent"
                  >
                    ✏️
                  </button>
                  <button 
                    className="action-btn link-btn" 
                    onClick={() => openLinkModal(parent)}
                    title="Link Students"
                  >
                    🔗
                  </button>
                </div>
              </div>

              <div className="parent-card-body">
                <div className="parent-details">
                  {parent.email && <span>📧 {parent.email}</span>}
                  {parent.phone && <span>📞 {parent.phone}</span>}
                  {parent.relationship && (
                    <span className="relationship-badge">
                      {parent.relationship === 'father' ? '👨 Father' :
                       parent.relationship === 'mother' ? '👩 Mother' :
                       parent.relationship === 'both' ? '👨‍👩 Both' :
                       parent.relationship === 'guardian' ? '👤 Guardian' :
                       parent.relationship}
                    </span>
                  )}
                </div>
                <div className="parent-children-info">
                  <span className="children-count">
                    👨‍🎓 {parent.children_count || 0} child{parent.children_count !== 1 ? 'ren' : ''}
                  </span>
                  {parent.access_code && (
                    <span className="access-code" title="Parent Access Code">
                      🔑 {parent.access_code}
                    </span>
                  )}
                </div>
              </div>

              <div className="parent-card-footer">
                <button 
                  className="btn-sm btn-secondary"
                  onClick={() => handleResendAccessCode(parent.id)}
                >
                  🔑 Generate New Code
                </button>
                <button 
                  className={`btn-sm ${parent.is_active !== false ? 'btn-danger' : 'btn-success'}`}
                  onClick={() => handleToggleActive(parent.id, parent.is_active !== false)}
                >
                  {parent.is_active !== false ? '🚫 Deactivate' : '✅ Activate'}
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* ============================================ */}
      {/* ADD PARENT MODAL */}
      {/* ============================================ */}
      {showAddModal && (
        <div className="modal-overlay" onClick={() => setShowAddModal(false)}>
          <div className="modal-content parent-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>➕ Add Parent / Guardian</h3>
              <button className="modal-close" onClick={() => setShowAddModal(false)}>✕</button>
            </div>
            <form onSubmit={handleAddParent}>
              <div className="modal-body">
                <div className="form-row">
                  <div className="form-group">
                    <label>First Name *</label>
                    <input
                      type="text"
                      value={formData.first_name}
                      onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                      required
                      placeholder="e.g., John"
                    />
                  </div>
                  <div className="form-group">
                    <label>Last Name *</label>
                    <input
                      type="text"
                      value={formData.last_name}
                      onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                      required
                      placeholder="e.g., Doe"
                    />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label>Phone Number *</label>
                    <input
                      type="tel"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      required
                      placeholder="e.g., 08012345678"
                    />
                    <small className="form-hint">
                      📱 Last 4 digits will be used for the access code: <strong>{schoolAbbreviation}-XXXX</strong>
                    </small>
                  </div>
                  <div className="form-group">
                    <label>Email</label>
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="parent@email.com"
                    />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label>Relationship</label>
                    <select
                      value={formData.relationship}
                      onChange={(e) => setFormData({ ...formData, relationship: e.target.value })}
                    >
                      <option value="father">👨 Father</option>
                      <option value="mother">👩 Mother</option>
                      <option value="both">👨‍👩 Both</option>
                      <option value="guardian">👤 Guardian</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Occupation</label>
                    <input
                      type="text"
                      value={formData.occupation}
                      onChange={(e) => setFormData({ ...formData, occupation: e.target.value })}
                      placeholder="e.g., Engineer"
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label>Address</label>
                  <input
                    type="text"
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    placeholder="Full address"
                  />
                </div>

                <div className="form-hint" style={{ background: '#f0f9ff', border: '1px solid #bae6fd' }}>
                  💡 <strong>Access Code:</strong> {formData.phone ? (
                    <span style={{ color: '#0284c7', fontWeight: 'bold' }}>
                      {schoolAbbreviation}-{formData.phone.replace(/\D/g, '').slice(-4) || 'XXXX'}
                    </span>
                  ) : (
                    <span style={{ color: '#94a3b8' }}>Enter phone number to see preview</span>
                  )}
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-secondary" onClick={() => setShowAddModal(false)}>Cancel</button>
                <button type="submit" className="btn-primary" disabled={formLoading}>
                  {formLoading ? 'Adding...' : '➕ Add Parent'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================ */}
      {/* EDIT PARENT MODAL */}
      {/* ============================================ */}
      {showEditModal && selectedParent && (
        <div className="modal-overlay" onClick={() => setShowEditModal(false)}>
          <div className="modal-content parent-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>✏️ Edit Parent - {selectedParent.first_name} {selectedParent.last_name}</h3>
              <button className="modal-close" onClick={() => setShowEditModal(false)}>✕</button>
            </div>
            <form onSubmit={handleEditParent}>
              <div className="modal-body">
                <div className="form-row">
                  <div className="form-group">
                    <label>First Name *</label>
                    <input
                      type="text"
                      value={formData.first_name}
                      onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>Last Name *</label>
                    <input
                      type="text"
                      value={formData.last_name}
                      onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                      required
                    />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label>Phone Number *</label>
                    <input
                      type="tel"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      required
                    />
                    <small className="form-hint">
                      📱 Access Code: <strong>{schoolAbbreviation}-{formData.phone.replace(/\D/g, '').slice(-4) || 'XXXX'}</strong>
                    </small>
                  </div>
                  <div className="form-group">
                    <label>Email</label>
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    />
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label>Relationship</label>
                    <select
                      value={formData.relationship}
                      onChange={(e) => setFormData({ ...formData, relationship: e.target.value })}
                    >
                      <option value="father">👨 Father</option>
                      <option value="mother">👩 Mother</option>
                      <option value="both">👨‍👩 Both</option>
                      <option value="guardian">👤 Guardian</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Occupation</label>
                    <input
                      type="text"
                      value={formData.occupation}
                      onChange={(e) => setFormData({ ...formData, occupation: e.target.value })}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label>Address</label>
                  <input
                    type="text"
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  />
                </div>

                {selectedParent.access_code && (
                  <div className="form-hint" style={{ background: '#fef3c7', border: '1px solid #fcd34d' }}>
                    🔑 Current Access Code: <strong>{selectedParent.access_code}</strong>
                    {selectedParent.phone !== formData.phone && (
                      <span style={{ color: '#92400e', marginLeft: '8px' }}>
                        (Will update to <strong>{schoolAbbreviation}-{formData.phone.replace(/\D/g, '').slice(-4) || 'XXXX'}</strong>)
                      </span>
                    )}
                  </div>
                )}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-secondary" onClick={() => setShowEditModal(false)}>Cancel</button>
                <button type="submit" className="btn-primary" disabled={formLoading}>
                  {formLoading ? 'Saving...' : '💾 Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================ */}
      {/* LINK STUDENTS MODAL - GROUPED BY CLASS */}
      {/* ============================================ */}
      {showLinkModal && selectedParent && (
        <div className="modal-overlay" onClick={() => setShowLinkModal(false)}>
          <div className="modal-content link-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>🔗 Link Students to {selectedParent.first_name} {selectedParent.last_name}</h3>
              <button className="modal-close" onClick={() => setShowLinkModal(false)}>✕</button>
            </div>
            <form onSubmit={handleLinkStudents}>
              <div className="modal-body">
                {/* Search Bar */}
                <div className="link-search-bar">
                  <input
                    type="text"
                    placeholder="🔍 Search students by name or ID..."
                    value={studentSearchTerm}
                    onChange={(e) => setStudentSearchTerm(e.target.value)}
                    className="search-input"
                  />
                  <div className="link-actions">
                    <button type="button" className="btn-sm btn-secondary" onClick={expandAllClasses}>
                      📂 Expand All
                    </button>
                    <button type="button" className="btn-sm btn-secondary" onClick={collapseAllClasses}>
                      📁 Collapse All
                    </button>
                  </div>
                </div>

                <div className="form-group">
                  <label>Select Students *</label>
                  <div className="student-select-list grouped">
                    {students && students.length > 0 ? (
                      (() => {
                        const groupedStudents = getGroupedStudents();
                        const classNames = Object.keys(groupedStudents);

                        if (classNames.length === 0) {
                          return (
                            <div className="no-students">
                              <p>No students found matching your search.</p>
                            </div>
                          );
                        }

                        return classNames.map((className) => {
                          const studentsInClass = groupedStudents[className];
                          const isExpanded = expandedClasses.has(className);
                          const selectedCount = studentsInClass.filter((s: any) => 
                            linkFormData.studentIds.includes(s.id)
                          ).length;

                          return (
                            <div key={className} className="class-group">
                              <div 
                                className="class-group-header"
                                onClick={() => toggleClassExpansion(className)}
                              >
                                <span className="class-group-toggle">
                                  {isExpanded ? '▼' : '▶'}
                                </span>
                                <span className="class-group-name">📚 {className}</span>
                                <span className="class-group-count">
                                  ({studentsInClass.length} students)
                                </span>
                                {selectedCount > 0 && (
                                  <span className="class-group-selected">
                                    ✓ {selectedCount} selected
                                  </span>
                                )}
                              </div>
                              {isExpanded && (
                                <div className="class-group-students">
                                  {studentsInClass.map((student: any) => (
                                    <label key={student.id} className="student-checkbox">
                                      <input
                                        type="checkbox"
                                        value={student.id}
                                        checked={linkFormData.studentIds.includes(student.id)}
                                        onChange={(e) => {
                                          const id = e.target.value;
                                          setLinkFormData(prev => ({
                                            ...prev,
                                            studentIds: prev.studentIds.includes(id)
                                              ? prev.studentIds.filter(s => s !== id)
                                              : [...prev.studentIds, id]
                                          }));
                                        }}
                                      />
                                      <span className="student-name">
                                        {student.first_name} {student.last_name}
                                      </span>
                                      <span className="student-id">
                                        {student.student_id}
                                      </span>
                                    </label>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        });
                      })()
                    ) : (
                      <div className="no-students">
                        <p>No students available. Please add students first.</p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="form-group">
                  <label>Relationship</label>
                  <select
                    value={linkFormData.relationship}
                    onChange={(e) => setLinkFormData({ ...linkFormData, relationship: e.target.value })}
                  >
                    <option value="father">👨 Father</option>
                    <option value="mother">👩 Mother</option>
                    <option value="both">👨‍👩 Both</option>
                    <option value="guardian">👤 Guardian</option>
                  </select>
                </div>

                <div className="form-hint">
                  💡 Selected students will be linked to this parent. 
                  <strong> {linkFormData.studentIds.length} student(s)</strong> selected.
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-secondary" onClick={() => setShowLinkModal(false)}>Cancel</button>
                <button 
                  type="submit" 
                  className="btn-primary" 
                  disabled={formLoading || linkFormData.studentIds.length === 0}
                >
                  {formLoading ? 'Linking...' : `🔗 Link ${linkFormData.studentIds.length} Student(s)`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================ */}
      {/* VIEW CHILDREN MODAL */}
      {/* ============================================ */}
      {showChildrenModal && selectedParent && (
        <div className="modal-overlay" onClick={() => setShowChildrenModal(false)}>
          <div className="modal-content children-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>👨‍👩‍👧‍👦 Children of {selectedParent.first_name} {selectedParent.last_name}</h3>
              <button className="modal-close" onClick={() => setShowChildrenModal(false)}>✕</button>
            </div>
            <div className="modal-body">
              {selectedParent.children && selectedParent.children.length > 0 ? (
                <div className="children-list">
                  {selectedParent.children.map((child: any) => (
                    <div key={child.id} className="child-item">
                      <div className="child-info">
                        <span className="child-name">{child.student_name}</span>
                        <span className="child-id">{child.student_id}</span>
                        <span className="child-class">📚 {child.class_name}</span>
                        <span className="child-relationship">
                          {child.relationship === 'father' ? '👨 Father' :
                           child.relationship === 'mother' ? '👩 Mother' :
                           child.relationship === 'both' ? '👨‍👩 Both' :
                           '👤 Guardian'}
                        </span>
                      </div>
                      <button
                        className="btn-sm btn-danger"
                        onClick={() => handleUnlinkStudent(child.student_parent_id)}
                      >
                        🚫 Unlink
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="empty-state">
                  <div className="empty-icon">👨‍🎓</div>
                  <p>No children linked to this parent</p>
                  <button className="btn-primary btn-sm" onClick={() => {
                    setShowChildrenModal(false);
                    openLinkModal(selectedParent);
                  }}>
                    🔗 Link Students
                  </button>
                </div>
              )}
            </div>
            <div className="modal-footer">
              <button className="btn-secondary" onClick={() => setShowChildrenModal(false)}>Close</button>
              {selectedParent.children && selectedParent.children.length > 0 && (
                <button className="btn-primary" onClick={() => {
                  setShowChildrenModal(false);
                  openLinkModal(selectedParent);
                }}>
                  🔗 Link More
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};