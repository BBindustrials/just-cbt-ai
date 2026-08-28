/* eslint-disable react-hooks/exhaustive-deps */
import { useState, useEffect } from 'react';
import { supabase } from '../../services/supabase/supabaseClient';
import { useAuth } from '../../contexts/AuthContext';
import './ResultTemplateConfig.css';

interface GradingScale {
  min: number;
  max: number;
  grade: string;
  label: string;
  remark: string;
  gpa?: number;
}

interface CAConfiguration {
  numberOfCAs: number;
  totalCAWeight: number;
  examWeight: number;
  distributionType: 'uniform' | 'custom';
  caWeights: number[];
  examSplitEnabled?: boolean;
  examMcqWeight?: number;
  examTheoryWeight?: number;
}

interface ResultTemplate {
  id: string;
  name: string;
  institution_id: string;
  grading_system: 'american' | 'uk' | 'waec' | 'nigerian' | 'custom';
  grading_scale: GradingScale[];
  ca_config: CAConfiguration;
  gpa_enabled: boolean;
  theme: {
    primaryColor: string;
    secondaryColor: string;
    accentColor: string;
    fontFamily: string;
    logoPosition: 'top' | 'left' | 'center';
    showSchoolLogo: boolean;
    showStudentPhoto: boolean;
  };
  layout: {
    showSubjectPosition: boolean;
    showClassAverage: boolean;
    showAttendance: boolean;
    showConduct: boolean;
    remarksSection: 'teacher' | 'principal' | 'both';
  };
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

// ============================================
// GRADING SYSTEM PRESETS
// ============================================

const GRADING_PRESETS = {
  american: {
    name: 'American GPA System',
    grading_system: 'american' as const,
    gpa_enabled: true,
    grading_scale: [
      { min: 97, max: 100, grade: 'A+', label: 'Excellent', gpa: 4.0, remark: 'Outstanding performance!' },
      { min: 93, max: 96, grade: 'A', label: 'Excellent', gpa: 4.0, remark: 'Excellent performance!' },
      { min: 90, max: 92, grade: 'A-', label: 'Excellent', gpa: 3.7, remark: 'Excellent performance!' },
      { min: 87, max: 89, grade: 'B+', label: 'Good', gpa: 3.3, remark: 'Very good performance!' },
      { min: 83, max: 86, grade: 'B', label: 'Good', gpa: 3.0, remark: 'Good performance!' },
      { min: 80, max: 82, grade: 'B-', label: 'Good', gpa: 2.7, remark: 'Good performance!' },
      { min: 77, max: 79, grade: 'C+', label: 'Satisfactory', gpa: 2.3, remark: 'Satisfactory performance.' },
      { min: 73, max: 76, grade: 'C', label: 'Satisfactory', gpa: 2.0, remark: 'Satisfactory performance.' },
      { min: 70, max: 72, grade: 'C-', label: 'Satisfactory', gpa: 1.7, remark: 'Satisfactory performance.' },
      { min: 67, max: 69, grade: 'D+', label: 'Poor', gpa: 1.3, remark: 'Below average. Needs improvement.' },
      { min: 63, max: 66, grade: 'D', label: 'Poor', gpa: 1.0, remark: 'Below average. Needs improvement.' },
      { min: 60, max: 62, grade: 'D-', label: 'Poor', gpa: 0.7, remark: 'Below average. Needs improvement.' },
      { min: 0, max: 59, grade: 'F', label: 'Failing', gpa: 0.0, remark: 'Failing. Urgent intervention needed.' },
    ]
  },
  uk: {
    name: 'UK Grading System',
    grading_system: 'uk' as const,
    gpa_enabled: true,
    grading_scale: [
      { min: 90, max: 100, grade: 'A*', label: 'Excellent', gpa: 4.0, remark: 'Outstanding performance!' },
      { min: 80, max: 89, grade: 'A', label: 'Very Good', gpa: 3.7, remark: 'Excellent performance!' },
      { min: 70, max: 79, grade: 'B', label: 'Good', gpa: 3.3, remark: 'Good performance!' },
      { min: 60, max: 69, grade: 'C', label: 'Average', gpa: 2.7, remark: 'Average performance.' },
      { min: 50, max: 59, grade: 'D', label: 'Below Average', gpa: 2.3, remark: 'Below average. Needs improvement.' },
      { min: 40, max: 49, grade: 'E', label: 'Poor', gpa: 2.0, remark: 'Poor performance. Needs significant improvement.' },
      { min: 0, max: 39, grade: 'F', label: 'Fail', gpa: 1.0, remark: 'Failing. Urgent intervention needed.' },
    ]
  },
  waec: {
    name: 'WAEC Grading System',
    grading_system: 'waec' as const,
    gpa_enabled: true,
    grading_scale: [
      { min: 75, max: 100, grade: 'A1', label: 'Excellent', gpa: 4.0, remark: 'Outstanding performance!' },
      { min: 70, max: 74, grade: 'B2', label: 'Very Good', gpa: 3.6, remark: 'Excellent performance!' },
      { min: 65, max: 69, grade: 'B3', label: 'Good', gpa: 3.2, remark: 'Good performance!' },
      { min: 60, max: 64, grade: 'C4', label: 'Credit', gpa: 2.8, remark: 'Credit performance.' },
      { min: 55, max: 59, grade: 'C5', label: 'Credit', gpa: 2.4, remark: 'Credit performance.' },
      { min: 50, max: 54, grade: 'C6', label: 'Credit', gpa: 2.0, remark: 'Credit performance.' },
      { min: 45, max: 49, grade: 'D7', label: 'Pass', gpa: 1.6, remark: 'Pass. Needs improvement.' },
      { min: 40, max: 44, grade: 'E8', label: 'Pass', gpa: 1.2, remark: 'Pass. Needs significant improvement.' },
      { min: 0, max: 39, grade: 'F9', label: 'Fail', gpa: 0.0, remark: 'Failing. Urgent intervention needed.' },
    ]
  },
  nigerian: {
    name: 'Nigerian University System',
    grading_system: 'nigerian' as const,
    gpa_enabled: true,
    grading_scale: [
      { min: 70, max: 100, grade: 'A', label: 'Excellent', gpa: 5.0, remark: 'Outstanding performance!' },
      { min: 60, max: 69, grade: 'B', label: 'Very Good', gpa: 4.0, remark: 'Excellent performance!' },
      { min: 50, max: 59, grade: 'C', label: 'Good', gpa: 3.0, remark: 'Good performance!' },
      { min: 45, max: 49, grade: 'D', label: 'Fair', gpa: 2.0, remark: 'Fair performance.' },
      { min: 40, max: 44, grade: 'E', label: 'Pass', gpa: 1.0, remark: 'Pass. Needs improvement.' },
      { min: 0, max: 39, grade: 'F', label: 'Fail', gpa: 0.0, remark: 'Failing. Urgent intervention needed.' },
    ]
  }
};

export const ResultTemplateConfig = () => {
  const { user, userProfile } = useAuth();
  const [templates, setTemplates] = useState<ResultTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTemplate, setSelectedTemplate] = useState<ResultTemplate | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);
  const [institutionId, setInstitutionId] = useState<string | null>(null);
  const [showPresetModal, setShowPresetModal] = useState(false);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [previewTemplate, setPreviewTemplate] = useState<ResultTemplate | null>(null);

  useEffect(() => {
    if (user) {
      loadInstitutionId();
    }
  }, [user]);

  useEffect(() => {
    if (institutionId) {
      loadTemplates();
    }
  }, [institutionId]);

  const loadInstitutionId = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        showMessage('error', 'Please log in first');
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('institution_id, role')
        .eq('id', user.id)
        .single();

      if (profileError) {
        console.error('❌ Profile error:', profileError);
        showMessage('error', `Failed to get profile: ${profileError.message}`);
        return;
      }

      if (!profile?.institution_id) {
        showMessage('error', 'You are not associated with any institution.');
        return;
      }

      console.log('🏛️ Institution ID loaded:', profile.institution_id);
      console.log('👤 User role:', profile.role);

      if (!['institution_admin', 'platform_admin'].includes(profile.role)) {
        showMessage('error', 'You do not have permission to manage result templates.');
        return;
      }

      setInstitutionId(profile.institution_id);
    } catch (error: any) {
      console.error('❌ Error loading institution:', error);
      showMessage('error', `Failed to load institution: ${error.message}`);
    }
  };

  const loadTemplates = async () => {
    if (!institutionId) return;

    try {
      setLoading(true);
      
      const { data, error } = await supabase
        .from('result_templates')
        .select('*')
        .eq('institution_id', institutionId)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('❌ Error loading templates:', error);
        showMessage('error', `Failed to load templates: ${error.message}`);
        return;
      }

      console.log('📚 Templates loaded:', data?.length || 0);
      setTemplates(data || []);
      
      if (data?.length === 0) {
        showMessage('info', 'No templates found. Create a template from a preset to get started.');
      }
    } catch (error: any) {
      console.error('❌ Error loading templates:', error);
      showMessage('error', `Unexpected error: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const showMessage = (type: 'success' | 'error' | 'info', text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 5000);
  };

  const createTemplateFromPreset = async (presetKey: keyof typeof GRADING_PRESETS) => {
    if (!institutionId) {
      showMessage('error', 'No institution found.');
      return;
    }

    try {
      setLoading(true);
      const preset = GRADING_PRESETS[presetKey];

      const { data, error } = await supabase
        .from('result_templates')
        .insert({
          name: preset.name,
          institution_id: institutionId,
          grading_system: preset.grading_system,
          grading_scale: preset.grading_scale,
          gpa_enabled: preset.gpa_enabled,
          ca_config: {
            numberOfCAs: 3,
            totalCAWeight: 40,
            examWeight: 60,
            distributionType: 'uniform',
            caWeights: [13.33, 13.33, 13.34],
            examSplitEnabled: false,
            examMcqWeight: 0,
            examTheoryWeight: 0,
          },
          theme: {
            primaryColor: '#1a365d',
            secondaryColor: '#2b6cb0',
            accentColor: '#ecc94b',
            fontFamily: 'Times New Roman',
            logoPosition: 'top',
            showSchoolLogo: true,
            showStudentPhoto: true,
          },
          layout: {
            showSubjectPosition: true,
            showClassAverage: true,
            showAttendance: true,
            showConduct: true,
            remarksSection: 'both',
          },
          is_default: templates.length === 0,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .select()
        .single();

      if (error) {
        console.error('❌ Error creating template:', error);
        showMessage('error', `Failed to create template: ${error.message}`);
        return;
      }

      console.log('✅ Template created:', data);
      setTemplates([data, ...templates]);
      setShowPresetModal(false);
      showMessage('success', `✅ "${preset.name}" template created successfully!`);
    } catch (error: any) {
      console.error('❌ Error creating template:', error);
      showMessage('error', `Failed to create template: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const createAllPresets = async () => {
    if (!institutionId) {
      showMessage('error', 'No institution found.');
      return;
    }

    try {
      setLoading(true);
      let createdCount = 0;
      const errors: string[] = [];
      const newTemplates: ResultTemplate[] = [];

      for (const [key, preset] of Object.entries(GRADING_PRESETS)) {
        const exists = templates.some(t => t.grading_system === key);
        if (exists) {
          console.log(`⏭️ ${preset.name} already exists, skipping...`);
          continue;
        }

        try {
          const { data, error } = await supabase
            .from('result_templates')
            .insert({
              name: preset.name,
              institution_id: institutionId,
              grading_system: preset.grading_system,
              grading_scale: preset.grading_scale,
              gpa_enabled: preset.gpa_enabled,
              ca_config: {
                numberOfCAs: 3,
                totalCAWeight: 40,
                examWeight: 60,
                distributionType: 'uniform',
                caWeights: [13.33, 13.33, 13.34],
                examSplitEnabled: false,
                examMcqWeight: 0,
                examTheoryWeight: 0,
              },
              theme: {
                primaryColor: '#1a365d',
                secondaryColor: '#2b6cb0',
                accentColor: '#ecc94b',
                fontFamily: 'Times New Roman',
                logoPosition: 'top',
                showSchoolLogo: true,
                showStudentPhoto: true,
              },
              layout: {
                showSubjectPosition: true,
                showClassAverage: true,
                showAttendance: true,
                showConduct: true,
                remarksSection: 'both',
              },
              is_default: createdCount === 0 && templates.length === 0,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            })
            .select()
            .single();

          if (error) {
            errors.push(`${preset.name}: ${error.message}`);
          } else {
            createdCount++;
            newTemplates.push(data);
          }
        } catch (err: any) {
          errors.push(`${preset.name}: ${err.message}`);
        }
      }

      if (newTemplates.length > 0) {
        setTemplates(prev => [...newTemplates, ...prev]);
      }

      if (createdCount > 0) {
        showMessage('success', `✅ Created ${createdCount} new template(s)!`);
      }
      if (errors.length > 0) {
        showMessage('error', `⚠️ Some templates failed: ${errors.join('; ')}`);
      }
      if (createdCount === 0 && errors.length === 0) {
        showMessage('info', 'All presets already exist!');
      }
    } catch (error: any) {
      console.error('❌ Error creating presets:', error);
      showMessage('error', `Failed to create presets: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveTemplate = async (templateData: Partial<ResultTemplate>) => {
    if (!institutionId) {
      showMessage('error', 'No institution found');
      return;
    }

    try {
      setLoading(true);

      const { data, error } = await supabase
        .from('result_templates')
        .update({
          ...templateData,
          updated_at: new Date().toISOString(),
        })
        .eq('id', selectedTemplate?.id)
        .eq('institution_id', institutionId)
        .select()
        .single();

      if (error) {
        console.error('❌ Error updating template:', error);
        showMessage('error', `Failed to save template: ${error.message}`);
        return;
      }

      console.log('✅ Template updated:', data);
      setTemplates(prev => prev.map(t => t.id === data.id ? data : t));
      showMessage('success', '✅ Template saved successfully!');
      setIsEditing(false);
      setSelectedTemplate(null);
    } catch (error: any) {
      console.error('❌ Error saving template:', error);
      showMessage('error', `Failed to save template: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteTemplate = async (templateId: string) => {
    if (!confirm('Are you sure you want to delete this template? This action cannot be undone.')) return;
    if (!institutionId) {
      showMessage('error', 'No institution found');
      return;
    }

    try {
      setLoading(true);

      const { error } = await supabase
        .from('result_templates')
        .delete()
        .eq('id', templateId)
        .eq('institution_id', institutionId);

      if (error) {
        console.error('❌ Error deleting template:', error);
        showMessage('error', `Failed to delete template: ${error.message}`);
        return;
      }

      setTemplates(prev => prev.filter(t => t.id !== templateId));
      showMessage('success', '✅ Template deleted successfully!');
    } catch (error: any) {
      console.error('❌ Error deleting template:', error);
      showMessage('error', `Failed to delete template: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleSetDefault = async (templateId: string) => {
    if (!institutionId) return;

    try {
      setLoading(true);

      await supabase
        .from('result_templates')
        .update({ is_default: false })
        .eq('institution_id', institutionId);

      const { error } = await supabase
        .from('result_templates')
        .update({ is_default: true })
        .eq('id', templateId)
        .eq('institution_id', institutionId);

      if (error) throw error;

      setTemplates(prev => prev.map(t => ({
        ...t,
        is_default: t.id === templateId
      })));
      showMessage('success', '✅ Default template updated!');
    } catch (error: any) {
      console.error('❌ Error setting default:', error);
      showMessage('error', `Failed to set default: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handlePreviewTemplate = (template: ResultTemplate) => {
    setPreviewTemplate(template);
    setShowPreviewModal(true);
  };

  if (!institutionId) {
    return (
      <div className="template-config-container">
        <div className="config-header">
          <h1>📋 Result Template Configuration</h1>
          <p>Loading your institution information...</p>
        </div>
        <div className="loading-spinner">
          <div className="spinner"></div>
          <p>Please wait...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="template-config-container">
      <div className="config-header">
        <h1>📋 Result Template Configuration</h1>
        <p>Configure grading systems, CA weights, and report card themes for your institution</p>
        {institutionId && (
          <span className="institution-badge">🏛️ Institution ID: {institutionId.substring(0, 8)}...</span>
        )}
      </div>

      {message && (
        <div className={`alert alert-${message.type}`}>
          {message.text}
          <button className="alert-close" onClick={() => setMessage(null)}>✕</button>
        </div>
      )}

      <div className="config-actions">
        <button className="btn-primary" onClick={() => setShowPresetModal(true)} disabled={loading}>
          🚀 Create from Preset
        </button>
        <button className="btn-success" onClick={createAllPresets} disabled={loading}>
          📚 Create All Presets
        </button>
        <button 
          className="btn-secondary" 
          onClick={() => window.open('https://supabase.com/dashboard', '_blank')}
        >
          🔧 Open Supabase
        </button>
      </div>

      {/* Preset Selection Modal */}
      {showPresetModal && (
        <div className="modal-overlay" onClick={() => setShowPresetModal(false)}>
          <div className="modal-content preset-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>📋 Select Grading System</h2>
              <button className="modal-close" onClick={() => setShowPresetModal(false)}>✕</button>
            </div>
            <div className="modal-body">
              <p className="preset-description">Choose a pre-configured grading system template:</p>
              <div className="preset-grid">
                {(Object.keys(GRADING_PRESETS) as Array<keyof typeof GRADING_PRESETS>).map((key) => {
                  const preset = GRADING_PRESETS[key];
                  const exists = templates.some(t => t.grading_system === key);
                  return (
                    <div key={key} className={`preset-card ${exists ? 'exists' : ''}`} onClick={() => createTemplateFromPreset(key)}>
                      <div className="preset-icon">
                        {key === 'american' && '🇺🇸'}
                        {key === 'uk' && '🇬🇧'}
                        {key === 'waec' && '🌍'}
                        {key === 'nigerian' && '🇳🇬'}
                      </div>
                      <h3>{preset.name}</h3>
                      <p>{preset.grading_scale.length} grade levels</p>
                      <p>GPA: {preset.gpa_enabled ? '✅ Enabled' : '❌ Disabled'}</p>
                      {exists && <span className="preset-exists">✅ Already exists</span>}
                      <div className="preset-preview">
                        {preset.grading_scale.slice(0, 3).map((scale, i) => (
                          <span key={i} className="preset-grade">{scale.grade}</span>
                        ))}
                        <span className="preset-more">...</span>
                      </div>
                      <button className="btn-preset-select" disabled={exists}>
                        {exists ? 'Already Created' : 'Select'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {loading && templates.length === 0 ? (
        <div className="loading-spinner">
          <div className="spinner"></div>
          <p>Loading templates...</p>
        </div>
      ) : (
        <div className="templates-grid">
          {templates.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">📋</div>
              <p>No templates found</p>
              <p className="empty-sub">Click "Create from Preset" or "Create All Presets" to get started</p>
            </div>
          ) : (
            templates.map((template) => (
              <div key={template.id} className="template-card">
                <div className="template-header">
                  <h3>{template.name}</h3>
                  {template.is_default && <span className="badge-default">⭐ Default</span>}
                </div>
                <div className="template-badges">
                  <span className={`badge-system ${template.grading_system || 'custom'}`}>
                    {template.grading_system ? template.grading_system.toUpperCase() : 'CUSTOM'}
                  </span>
                  {template.gpa_enabled && <span className="badge-gpa">📊 GPA</span>}
                  <span className="badge-grades">{template.grading_scale?.length || 0} grades</span>
                  {template.ca_config?.examSplitEnabled && (
                    <span className="badge-split">📝 Split Exam</span>
                  )}
                </div>
                <div className="template-preview">
                  <div className="grade-scale-preview">
                    <h4>Grading Scale</h4>
                    {template.grading_scale?.slice(0, 5).map((scale) => (
                      <div key={scale.grade} className="scale-item">
                        <span className="grade-label">{scale.grade}</span>
                        <span className="grade-range">{scale.min} - {scale.max}</span>
                        <span className="grade-label-text">{scale.label}</span>
                        {scale.gpa !== undefined && (
                          <span className="grade-gpa">GPA: {scale.gpa}</span>
                        )}
                      </div>
                    ))}
                    {template.grading_scale?.length > 5 && (
                      <div className="scale-more">+ {template.grading_scale.length - 5} more</div>
                    )}
                  </div>
                  <div className="ca-config-preview">
                    <h4>CA Configuration</h4>
                    <p>Number of CAs: <strong>{template.ca_config?.numberOfCAs || 0}</strong></p>
                    <p>CA Weight: <strong>{template.ca_config?.totalCAWeight || 0}%</strong></p>
                    <p>Exam Weight: <strong>{template.ca_config?.examWeight || 0}%</strong></p>
                    {template.ca_config?.examSplitEnabled && (
                      <>
                        <p className="split-info">MCQ: <strong>{template.ca_config?.examMcqWeight || 0}%</strong></p>
                        <p className="split-info">Theory: <strong>{template.ca_config?.examTheoryWeight || 0}%</strong></p>
                      </>
                    )}
                    <p>Distribution: <strong>{template.ca_config?.distributionType || 'uniform'}</strong></p>
                  </div>
                </div>
                <div className="template-actions">
                  <button 
                    className="btn-edit" 
                    onClick={() => {
                      setSelectedTemplate(template);
                      setIsEditing(true);
                    }}
                  >
                    ✏️ Edit
                  </button>
                  <button 
                    className="btn-preview"
                    onClick={() => handlePreviewTemplate(template)}
                  >
                    👁️ Preview Report Card
                  </button>
                  <button 
                    className="btn-default" 
                    onClick={() => handleSetDefault(template.id)}
                    disabled={template.is_default}
                  >
                    ⭐ Set Default
                  </button>
                  <button 
                    className="btn-delete" 
                    onClick={() => handleDeleteTemplate(template.id)}
                    disabled={template.is_default}
                    title={template.is_default ? "Cannot delete default template" : ""}
                  >
                    🗑️ Delete
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Edit Modal */}
      {isEditing && selectedTemplate && (
        <TemplateEditModal 
          template={selectedTemplate}
          onClose={() => {
            setIsEditing(false);
            setSelectedTemplate(null);
          }}
          onSave={handleSaveTemplate}
          loading={loading}
        />
      )}

      {/* Report Card Preview Modal */}
      {showPreviewModal && previewTemplate && (
        <ReportCardPreview 
          template={previewTemplate}
          onClose={() => setShowPreviewModal(false)}
        />
      )}
    </div>
  );
};

// ============================================
// REPORT CARD PREVIEW - CLEAN & SIMPLIFIED
// ============================================

const ReportCardPreview = ({ template, onClose }: any) => {
  const [schoolSettings, setSchoolSettings] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [selectedColor, setSelectedColor] = useState(template.theme?.primaryColor || '#1a365d');
  const [isPrinting, setIsPrinting] = useState(false);

  useEffect(() => {
    loadSchoolSettings();
  }, []);

  const loadSchoolSettings = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: profile } = await supabase
        .from('profiles')
        .select('institution_id')
        .eq('id', user.id)
        .single();

      if (profile?.institution_id) {
        const { data } = await supabase
          .from('school_settings')
          .select('*')
          .eq('institution_id', profile.institution_id)
          .maybeSingle();
        setSchoolSettings(data);
      }
    } catch (error) {
      console.error('Error loading school settings:', error);
    } finally {
      setLoading(false);
    }
  };

  const handlePrint = () => {
    setIsPrinting(true);
    setTimeout(() => {
      window.print();
      setTimeout(() => {
        setIsPrinting(false);
      }, 1000);
    }, 300);
  };

  // Sample student data
  const sampleStudent = {
    name: 'NNADI VICTORIA AKUCHUKWU',
    student_id: '6934/1188572',
    class: 'Year 1 AMAZONITE',
    gender: 'F',
    session: '2025/2026',
    term: '2nd Term',
    subjects: [
      { name: 'Mathematics', ca: 32, exam: 45, total: 77, grade: 'A' },
      { name: 'English Language', ca: 28, exam: 40, total: 68, grade: 'B' },
      { name: 'Basic Science', ca: 35, exam: 50, total: 85, grade: 'A' },
      { name: 'Social Studies', ca: 30, exam: 42, total: 72, grade: 'A' },
      { name: 'CRS', ca: 25, exam: 38, total: 63, grade: 'B' },
      { name: 'Agriculture', ca: 20, exam: 30, total: 50, grade: 'C' },
      { name: 'French', ca: 22, exam: 28, total: 50, grade: 'C' },
      { name: 'History', ca: 18, exam: 25, total: 43, grade: 'D' },
      { name: 'Geography', ca: 15, exam: 20, total: 35, grade: 'E' },
    ],
    total: 543,
    average: 60.3,
    position: 2,
    total_students: 25,
    class_average: 58.5,
    grade: 'B',
    teacher_remark: 'The learner demonstrates exceptional understanding and analytical ability.',
    principal_remark: 'An extraordinary accomplishment. I commend the learner for outstanding excellence.',
  };

  const numCAs = template.ca_config?.numberOfCAs || 3;
  const caWeights = template.ca_config?.caWeights || [];
  const examSplitEnabled = template.ca_config?.examSplitEnabled || false;
  const examMcqWeight = template.ca_config?.examMcqWeight || 0;
  const examTheoryWeight = template.ca_config?.examTheoryWeight || 0;

  const getGradeColor = (grade: string) => {
    const colors: Record<string, string> = {
      'A+': '#166534', 'A': '#166534', 'A-': '#1a7a3a',
      'B+': '#1a7a3a', 'B': '#1a7a3a', 'B-': '#92400e',
      'C+': '#92400e', 'C': '#92400e', 'C-': '#92400e',
      'D+': '#991b1b', 'D': '#991b1b', 'D-': '#991b1b',
      'E': '#991b1b', 'F': '#991b1b',
      'A1': '#166534', 'B2': '#1a7a3a', 'B3': '#92400e',
      'C4': '#92400e', 'C5': '#92400e', 'C6': '#92400e',
      'D7': '#991b1b', 'E8': '#991b1b', 'F9': '#991b1b',
    };
    return colors[grade] || '#475569';
  };

  const getPerformanceLabel = (average: number) => {
    if (average >= 70) return { label: 'Excellent', color: '#166534' };
    if (average >= 60) return { label: 'Good', color: '#1a7a3a' };
    if (average >= 50) return { label: 'Average', color: '#92400e' };
    if (average >= 40) return { label: 'Below Average', color: '#991b1b' };
    return { label: 'Fail', color: '#991b1b' };
  };

  const performance = getPerformanceLabel(sampleStudent.average);

  if (loading) {
    return (
      <div className="modal-overlay" onClick={onClose}>
        <div className="modal-content preview-modal" onClick={(e) => e.stopPropagation()}>
          <div className="loading-spinner">
            <div className="spinner"></div>
            <p>Loading preview...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content preview-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>📄 Report Card Preview - {template.name}</h2>
          <div className="color-picker-wrapper">
            <label>Color Theme:</label>
            <input 
              type="color" 
              value={selectedColor}
              onChange={(e) => setSelectedColor(e.target.value)}
              className="color-picker"
            />
          </div>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body preview-body" id="preview-body">
          <div className="report-card-preview" style={{ 
            fontFamily: template.theme?.fontFamily || 'Times New Roman',
            color: '#1a2332'
          }}>
            {/* ===== SCHOOL HEADER ===== */}
            <div className="report-header" style={{ 
              borderBottom: `3px solid ${selectedColor}`,
              paddingBottom: '8px',
              marginBottom: '10px'
            }}>
              <div className="report-header-content">
                {schoolSettings?.logo_url && (
                  <img src={schoolSettings.logo_url} alt="School Logo" className="report-logo" />
                )}
                <div className="report-school-info">
                  <h1 style={{ color: selectedColor, fontSize: '20px' }}>
                    {schoolSettings?.school_name || 'THE BROADOAK SCHOOLS'}
                  </h1>
                  {schoolSettings?.motto && (
                    <p className="report-motto" style={{ color: selectedColor, fontSize: '12px' }}>
                      {schoolSettings.motto}
                    </p>
                  )}
                  <p className="report-address" style={{ fontSize: '10px' }}>
                    {schoolSettings?.address || 'Address: Port of Edenia Housing Estate, off MCC, Utnita Road, Owerri'}
                  </p>
                  <div className="report-contact" style={{ fontSize: '10px' }}>
                    {schoolSettings?.phone && <span>📞 {schoolSettings.phone}</span>}
                    {schoolSettings?.email && <span>✉️ {schoolSettings.email}</span>}
                  </div>
                </div>
              </div>
              <div className="report-title" style={{ 
                backgroundColor: selectedColor, 
                color: 'white',
                padding: '5px 12px',
                borderRadius: '4px',
                fontSize: '13px',
                textAlign: 'center'
              }}>
                {sampleStudent.term} EXAM RECORD - {sampleStudent.class} ({sampleStudent.session})
              </div>
            </div>

            {/* ===== STUDENT INFO ===== */}
            <div className="student-info-section">
              <div className="info-grid">
                <div className="info-row">
                  <span className="info-label">Name of Student</span>
                  <span className="info-value"><strong>{sampleStudent.name}</strong></span>
                </div>
                <div className="info-row">
                  <span className="info-label">Reg. No.</span>
                  <span className="info-value">{sampleStudent.student_id}</span>
                </div>
                <div className="info-row">
                  <span className="info-label">Class</span>
                  <span className="info-value">{sampleStudent.class}</span>
                </div>
                <div className="info-row">
                  <span className="info-label">Session</span>
                  <span className="info-value">{sampleStudent.session}</span>
                </div>
                <div className="info-row">
                  <span className="info-label">Term</span>
                  <span className="info-value">{sampleStudent.term}</span>
                </div>
                <div className="info-row">
                  <span className="info-label">Gender</span>
                  <span className="info-value">{sampleStudent.gender}</span>
                </div>
              </div>
            </div>

            {/* ===== PERFORMANCE SUMMARY ===== */}
            <div className="performance-summary" style={{ 
              display: 'grid',
              gridTemplateColumns: 'repeat(5, 1fr)',
              gap: '6px',
              padding: '8px 12px',
              background: `linear-gradient(135deg, ${selectedColor}10, ${selectedColor}05)`,
              borderRadius: '6px',
              marginBottom: '10px',
              border: `1px solid ${selectedColor}30`
            }}>
              <div className="perf-item">
                <span className="perf-label">Total Score</span>
                <span className="perf-value" style={{ color: selectedColor, fontSize: '16px' }}>{sampleStudent.total}</span>
              </div>
              <div className="perf-item">
                <span className="perf-label">Average</span>
                <span className="perf-value" style={{ color: selectedColor, fontSize: '16px' }}>{sampleStudent.average}%</span>
              </div>
              <div className="perf-item">
                <span className="perf-label">Position</span>
                <span className="perf-value" style={{ color: selectedColor, fontSize: '16px' }}>{sampleStudent.position}/{sampleStudent.total_students}</span>
              </div>
              <div className="perf-item">
                <span className="perf-label">Grade</span>
                <span className="perf-value" style={{ color: sampleStudent.grade === 'A' ? '#166534' : sampleStudent.grade === 'B' ? '#1a7a3a' : '#92400e', fontSize: '16px' }}>
                  {sampleStudent.grade}
                </span>
              </div>
              <div className="perf-item">
                <span className="perf-label">Performance</span>
                <span className="perf-value" style={{ color: performance.color, fontSize: '14px', fontWeight: 'bold' }}>
                  {performance.label}
                </span>
              </div>
            </div>

            {/* ===== SUBJECTS TABLE ===== */}
            <div className="results-table-section">
              <table className="preview-results-table">
                <thead style={{ backgroundColor: selectedColor, color: 'white' }}>
                  <tr>
                    <th style={{ padding: '5px 8px', textAlign: 'left', fontSize: '10px' }}>Subject</th>
                    {Array.from({ length: numCAs }, (_, i) => (
                      <th key={i} style={{ padding: '5px 8px', textAlign: 'center', fontSize: '9px' }}>
                        CA{i+1}
                      </th>
                    ))}
                    <th style={{ padding: '5px 8px', textAlign: 'center', fontSize: '9px' }}>Total CA</th>
                    {examSplitEnabled ? (
                      <>
                        <th style={{ padding: '5px 8px', textAlign: 'center', fontSize: '9px' }}>MCQ</th>
                        <th style={{ padding: '5px 8px', textAlign: 'center', fontSize: '9px' }}>Theory</th>
                      </>
                    ) : (
                      <th style={{ padding: '5px 8px', textAlign: 'center', fontSize: '9px' }}>Exam</th>
                    )}
                    <th style={{ padding: '5px 8px', textAlign: 'center', fontSize: '10px' }}>Total</th>
                    <th style={{ padding: '5px 8px', textAlign: 'center', fontSize: '10px' }}>Grade</th>
                    <th style={{ padding: '5px 8px', textAlign: 'center', fontSize: '9px' }}>Pos</th>
                  </tr>
                </thead>
                <tbody>
                  {sampleStudent.subjects.map((subject, idx) => {
                    const gradeColor = getGradeColor(subject.grade);
                    return (
                      <tr key={idx} style={{ borderBottom: '1px solid #e5e7eb' }}>
                        <td style={{ padding: '4px 8px', fontWeight: '600', fontSize: '10px' }}>{subject.name}</td>
                        {Array.from({ length: numCAs }, (_, i) => (
                          <td key={i} style={{ padding: '4px 8px', textAlign: 'center', fontSize: '10px' }}>
                            {Math.round(subject.ca * (caWeights[i] || 0) / 100)}
                          </td>
                        ))}
                        <td style={{ padding: '4px 8px', textAlign: 'center', fontWeight: '600', fontSize: '10px' }}>
                          {subject.ca}
                        </td>
                        {examSplitEnabled ? (
                          <>
                            <td style={{ padding: '4px 8px', textAlign: 'center', fontSize: '10px' }}>
                              {Math.round(subject.exam * (examMcqWeight || 50) / 100)}
                            </td>
                            <td style={{ padding: '4px 8px', textAlign: 'center', fontSize: '10px' }}>
                              {Math.round(subject.exam * (examTheoryWeight || 50) / 100)}
                            </td>
                          </>
                        ) : (
                          <td style={{ padding: '4px 8px', textAlign: 'center', fontSize: '10px' }}>{subject.exam}</td>
                        )}
                        <td style={{ padding: '4px 8px', textAlign: 'center', fontWeight: '700', color: selectedColor, fontSize: '10px' }}>
                          {subject.total}
                        </td>
                        <td style={{ padding: '4px 8px', textAlign: 'center' }}>
                          <span className="preview-grade" style={{ 
                            color: gradeColor,
                            fontWeight: 'bold',
                            fontSize: '10px'
                          }}>
                            {subject.grade}
                          </span>
                        </td>
                        <td style={{ padding: '4px 8px', textAlign: 'center', fontSize: '10px' }}>{idx + 1}</td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr style={{ backgroundColor: '#f8fafc', fontWeight: 'bold' }}>
                    <td style={{ padding: '5px 8px', fontSize: '10px' }} colSpan={numCAs + 1}>
                      <strong>SUMMARY</strong>
                    </td>
                    <td style={{ padding: '5px 8px', textAlign: 'center', color: selectedColor, fontSize: '10px' }}>
                      {sampleStudent.total}
                    </td>
                    {examSplitEnabled ? (
                      <>
                        <td style={{ padding: '5px 8px', textAlign: 'center', fontSize: '10px' }}></td>
                        <td style={{ padding: '5px 8px', textAlign: 'center', fontSize: '10px' }}></td>
                      </>
                    ) : (
                      <td style={{ padding: '5px 8px', textAlign: 'center', fontSize: '10px' }}></td>
                    )}
                    <td style={{ padding: '5px 8px', textAlign: 'center', color: selectedColor, fontSize: '10px' }}>
                      {sampleStudent.average}%
                    </td>
                    <td style={{ padding: '5px 8px', textAlign: 'center', color: selectedColor, fontSize: '10px' }}>
                      {sampleStudent.grade}
                    </td>
                    <td style={{ padding: '5px 8px', textAlign: 'center', fontSize: '10px' }}>{sampleStudent.position}</td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* ===== TRAITS (optional) ===== */}
            {template.layout?.showConduct && (
              <div className="traits-section">
                <div className="traits-grid" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
                  {['Punctuality', 'Mental Alertness', 'Behaviour', 'Reliability', 'Attentiveness', 'Respect', 'Politeness', 'Initiative', 'Organizational ability'].map((trait, idx) => (
                    <div key={idx} className="trait-item">
                      <span style={{ fontSize: '9px' }}>{trait}</span>
                      <div className="rating-stars">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <span key={star} className={star <= 4 ? 'filled' : ''}>★</span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ===== REMARKS ===== */}
            <div className="remarks-section" style={{ 
              display: 'grid', 
              gridTemplateColumns: template.layout?.remarksSection === 'both' ? '1fr 1fr' : '1fr',
              gap: '8px',
              marginTop: '8px'
            }}>
              {(template.layout?.remarksSection === 'teacher' || template.layout?.remarksSection === 'both') && (
                <div className="remark-block teacher-remark" style={{ 
                  borderLeft: `3px solid ${selectedColor}`,
                  padding: '6px 10px',
                  background: '#f8fafc',
                  borderRadius: '4px'
                }}>
                  <h4 style={{ color: selectedColor, fontSize: '10px', margin: '0 0 2px 0' }}>👨‍🏫 Teacher's Comment</h4>
                  <p style={{ fontSize: '9px', margin: '0', lineHeight: '1.4' }}>{sampleStudent.teacher_remark}</p>
                </div>
              )}
              {(template.layout?.remarksSection === 'principal' || template.layout?.remarksSection === 'both') && (
                <div className="remark-block principal-remark" style={{ 
                  borderLeft: `3px solid ${selectedColor}`,
                  padding: '6px 10px',
                  background: '#f8fafc',
                  borderRadius: '4px'
                }}>
                  <h4 style={{ color: selectedColor, fontSize: '10px', margin: '0 0 2px 0' }}>👨‍🎓 Principal's Comment</h4>
                  <p style={{ fontSize: '9px', margin: '0', lineHeight: '1.4' }}>{sampleStudent.principal_remark}</p>
                </div>
              )}
            </div>

            {/* ===== FOOTER ===== */}
            <div className="preview-footer" style={{ marginTop: '8px', paddingTop: '6px', borderTop: '1px solid #e5e7eb' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
                <p style={{ fontSize: '8px', color: '#6b7a8f', margin: '0' }}>
                  📌 Template: <strong>{template.name}</strong> | Preview - actual data used in production
                </p>
                <span style={{ fontSize: '8px', color: '#94a3b8' }}>
                  Generated: {new Date().toLocaleDateString()}
                </span>
              </div>
            </div>
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn-secondary" onClick={onClose}>Close</button>
          <button className="btn-primary" onClick={handlePrint} disabled={isPrinting}>
            {isPrinting ? '🖨️ Printing...' : '🖨️ Print Report Card'}
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================
// TEMPLATE EDIT MODAL (Previous code - kept for completeness)
// ============================================

const TemplateEditModal = ({ template, onClose, onSave, loading }: any) => {
  const [config, setConfig] = useState(template);
  const [activeTab, setActiveTab] = useState('grading');

  const tabs = [
    { id: 'grading', label: '📊 Grading Scale' },
    { id: 'ca', label: '📝 CA Configuration' },
    { id: 'theme', label: '🎨 Theme & Layout' },
    { id: 'remarks', label: '💬 Remarks' },
  ];

  const handleSave = () => {
    if (!config.name || config.name.trim() === '') {
      alert('Please enter a template name');
      return;
    }
    
    if (!config.grading_scale || config.grading_scale.length === 0) {
      alert('Please add at least one grade level');
      return;
    }

    for (const scale of config.grading_scale) {
      if (!scale.grade || !scale.label) {
        alert('Please fill in all grading scale fields');
        return;
      }
      if (scale.min > scale.max) {
        alert(`Invalid range for grade ${scale.grade}: min cannot be greater than max`);
        return;
      }
    }

    const totalCA = config.ca_config?.caWeights?.reduce((a: number, b: number) => a + (b || 0), 0) || 0;
    if (Math.abs(totalCA - (config.ca_config?.totalCAWeight || 0)) > 0.01) {
      alert(`CA weights (${totalCA.toFixed(2)}%) do not match total CA weight (${config.ca_config?.totalCAWeight || 0}%)`);
      return;
    }

    if (config.ca_config?.examSplitEnabled) {
      const mcq = config.ca_config?.examMcqWeight || 0;
      const theory = config.ca_config?.examTheoryWeight || 0;
      if (mcq + theory !== (config.ca_config?.examWeight || 0)) {
        alert(`MCQ (${mcq}%) + Theory (${theory}%) must equal Exam Weight (${config.ca_config?.examWeight || 0}%)`);
        return;
      }
    }

    onSave(config);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Edit Template: {template.name}</h2>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>

        <div className="modal-body">
          <div className="form-group">
            <label>Template Name</label>
            <input
              type="text"
              value={config.name || ''}
              onChange={(e) => setConfig({ ...config, name: e.target.value })}
              placeholder="Enter template name"
              className="input-full"
            />
          </div>

          <div className="form-group">
            <label>
              <input
                type="checkbox"
                checked={config.gpa_enabled || false}
                onChange={(e) => setConfig({ ...config, gpa_enabled: e.target.checked })}
              />
              Enable GPA Calculation
            </label>
          </div>

          <div className="modal-tabs">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                className={`tab-btn ${activeTab === tab.id ? 'active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="tab-content">
            {activeTab === 'grading' && (
              <GradingScaleEditor 
                scales={config.grading_scale || []}
                gpaEnabled={config.gpa_enabled || false}
                onChange={(scales) => setConfig({ ...config, grading_scale: scales })}
              />
            )}
            {activeTab === 'ca' && (
              <CAConfigEditor 
                config={config.ca_config || { numberOfCAs: 3, totalCAWeight: 40, examWeight: 60, distributionType: 'uniform', caWeights: [13.33, 13.33, 13.34], examSplitEnabled: false, examMcqWeight: 0, examTheoryWeight: 0 }}
                onChange={(caConfig) => setConfig({ ...config, ca_config: caConfig })}
              />
            )}
            {activeTab === 'theme' && (
              <ThemeEditor 
                theme={config.theme || { primaryColor: '#1a365d', secondaryColor: '#2b6cb0', accentColor: '#ecc94b', fontFamily: 'Times New Roman', logoPosition: 'top', showSchoolLogo: true, showStudentPhoto: true }}
                onChange={(theme) => setConfig({ ...config, theme })}
              />
            )}
            {activeTab === 'remarks' && (
              <RemarksEditor 
                layout={config.layout || { showSubjectPosition: true, showClassAverage: true, showAttendance: true, showConduct: true, remarksSection: 'both' }}
                onChange={(layout) => setConfig({ ...config, layout })}
              />
            )}
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn-secondary" onClick={onClose} disabled={loading}>Cancel</button>
          <button className="btn-primary" onClick={handleSave} disabled={loading}>
            {loading ? 'Saving...' : '💾 Save Template'}
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================
// GRADING SCALE EDITOR
// ============================================

const GradingScaleEditor = ({ scales, gpaEnabled, onChange }: any) => {
  const [items, setItems] = useState(scales || []);

  const updateItems = (newItems: any[]) => {
    setItems(newItems);
    onChange(newItems);
  };

  const handleNumberChange = (index: number, field: string, value: string) => {
    const newItems = [...items];
    if (value === '') {
      newItems[index][field] = '';
    } else {
      const num = parseFloat(value);
      if (!isNaN(num)) {
        newItems[index][field] = num;
      }
    }
    updateItems(newItems);
  };

  const handleTextChange = (index: number, field: string, value: string) => {
    const newItems = [...items];
    newItems[index][field] = value;
    updateItems(newItems);
  };

  return (
    <div className="grading-scale-editor">
      <h3>Grading Scale Configuration</h3>
      <div className="scale-table">
        <div className="scale-header">
          <span>Grade</span>
          <span>Min</span>
          <span>Max</span>
          <span>Label</span>
          {gpaEnabled && <span>GPA</span>}
          <span>Remark</span>
          <span>Actions</span>
        </div>
        {items.map((item: any, index: number) => (
          <div key={index} className="scale-row">
            <input 
              value={item.grade || ''} 
              onChange={(e) => handleTextChange(index, 'grade', e.target.value)}
              className="input-sm"
              placeholder="e.g., A"
            />
            <input 
              type="number" 
              value={item.min !== undefined && item.min !== '' ? item.min : ''}
              onChange={(e) => handleNumberChange(index, 'min', e.target.value)}
              className="input-sm"
              min="0"
              max="100"
              placeholder="0"
            />
            <input 
              type="number" 
              value={item.max !== undefined && item.max !== '' ? item.max : ''}
              onChange={(e) => handleNumberChange(index, 'max', e.target.value)}
              className="input-sm"
              min="0"
              max="100"
              placeholder="100"
            />
            <input 
              value={item.label || ''}
              onChange={(e) => handleTextChange(index, 'label', e.target.value)}
              className="input-sm"
              placeholder="e.g., Excellent"
            />
            {gpaEnabled && (
              <input 
                type="number" 
                value={item.gpa !== undefined && item.gpa !== '' ? item.gpa : ''}
                onChange={(e) => handleNumberChange(index, 'gpa', e.target.value)}
                className="input-sm"
                step="0.1"
                min="0"
                max="5"
                placeholder="0.0"
              />
            )}
            <input 
              value={item.remark || ''}
              onChange={(e) => handleTextChange(index, 'remark', e.target.value)}
              className="input-sm"
              placeholder="e.g., Outstanding"
            />
            <button 
              className="btn-remove"
              onClick={() => {
                const newItems = items.filter((_: any, i: number) => i !== index);
                updateItems(newItems);
              }}
              disabled={items.length <= 1}
            >
              ✕
            </button>
          </div>
        ))}
      </div>
      <button 
        className="btn-add"
        onClick={() => {
          const newItem: any = { 
            grade: '', 
            min: '', 
            max: '', 
            label: '', 
            remark: '' 
          };
          if (gpaEnabled) newItem.gpa = '';
          const newItems = [...items, newItem];
          updateItems(newItems);
        }}
      >
        ➕ Add Grade Level
      </button>
    </div>
  );
};

// ============================================
// CA CONFIG EDITOR WITH EXAM SPLIT
// ============================================

const CAConfigEditor = ({ config, onChange }: any) => {
  const handleNumberChange = (field: string, value: string) => {
    if (value === '') {
      onChange({ ...config, [field]: '' });
    } else {
      const num = parseFloat(value);
      if (!isNaN(num)) {
        onChange({ ...config, [field]: num });
      }
    }
  };

  const handleWeightChange = (index: number, value: string) => {
    const newWeights = [...(config.caWeights || [])];
    if (value === '') {
      newWeights[index] = '';
    } else {
      const num = parseFloat(value);
      if (!isNaN(num)) {
        newWeights[index] = num;
      }
    }
    onChange({ ...config, caWeights: newWeights });
  };

  const totalCA = (config.caWeights || []).reduce((a: number, b: number) => a + (b || 0), 0);

  return (
    <div className="ca-config-editor">
      <h3>CA & Exam Weight Configuration</h3>
      
      <div className="config-group">
        <label>Number of CAs</label>
        <input 
          type="number" 
          value={config.numberOfCAs || ''}
          onChange={(e) => {
            const value = e.target.value;
            if (value === '') {
              onChange({ ...config, numberOfCAs: '' });
            } else {
              const num = parseInt(value) || 1;
              const newWeights = Array(num).fill('');
              onChange({
                ...config,
                numberOfCAs: num,
                caWeights: newWeights,
              });
            }
          }}
          min="1"
          max="10"
        />
      </div>

      <div className="config-group">
        <label>Total CA Weight (%)</label>
        <input 
          type="number" 
          value={config.totalCAWeight || ''}
          onChange={(e) => {
            const value = e.target.value;
            if (value === '') {
              onChange({ ...config, totalCAWeight: '' });
            } else {
              const val = parseFloat(value) || 0;
              onChange({ ...config, totalCAWeight: Math.min(val, 100) });
            }
          }}
          min="0"
          max="100"
          step="0.1"
        />
        <small>Total CA and Exam weights must add up to 100%</small>
      </div>

      <div className="config-group">
        <label>Exam Weight (%)</label>
        <input 
          type="number" 
          value={config.examWeight || ''}
          onChange={(e) => {
            const value = e.target.value;
            if (value === '') {
              onChange({ ...config, examWeight: '' });
            } else {
              const val = parseFloat(value) || 0;
              onChange({ ...config, examWeight: Math.min(val, 100) });
            }
          }}
          min="0"
          max="100"
          step="0.1"
        />
        <small>Current total: {(config.totalCAWeight || 0) + (config.examWeight || 0)}%</small>
        {(config.totalCAWeight || 0) + (config.examWeight || 0) !== 100 && (
          <span className="warning-text">⚠️ Total must equal 100%</span>
        )}
      </div>

      {/* Exam Split Option */}
      <div className="config-group exam-split-group">
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={config.examSplitEnabled || false}
            onChange={(e) => {
              const checked = e.target.checked;
              const examWeight = config.examWeight || 60;
              onChange({
                ...config,
                examSplitEnabled: checked,
                examMcqWeight: checked ? Math.round(examWeight * 0.5) : 0,
                examTheoryWeight: checked ? Math.round(examWeight * 0.5) : 0,
              });
            }}
          />
          <span>Split Exam into MCQ and Theory</span>
        </label>
        <small>Enable this if your school takes MCQ and Theory exams separately</small>
      </div>

      {config.examSplitEnabled && (
        <div className="exam-split-config">
          <div className="form-row">
            <div className="form-group">
              <label>MCQ Exam Weight (%)</label>
              <input 
                type="number" 
                value={config.examMcqWeight || ''}
                onChange={(e) => {
                  const value = e.target.value;
                  if (value === '') {
                    onChange({ ...config, examMcqWeight: '' });
                  } else {
                    const val = parseFloat(value) || 0;
                    onChange({ ...config, examMcqWeight: Math.min(val, config.examWeight || 60) });
                  }
                }}
                min="0"
                max={config.examWeight || 60}
                step="0.1"
              />
              <small>Percentage of exam allocated to MCQ</small>
            </div>
            <div className="form-group">
              <label>Theory Exam Weight (%)</label>
              <input 
                type="number" 
                value={config.examTheoryWeight || ''}
                onChange={(e) => {
                  const value = e.target.value;
                  if (value === '') {
                    onChange({ ...config, examTheoryWeight: '' });
                  } else {
                    const val = parseFloat(value) || 0;
                    onChange({ ...config, examTheoryWeight: Math.min(val, config.examWeight || 60) });
                  }
                }}
                min="0"
                max={config.examWeight || 60}
                step="0.1"
              />
              <small>Percentage of exam allocated to Theory</small>
            </div>
          </div>
          <div className={`weight-total ${(config.examMcqWeight || 0) + (config.examTheoryWeight || 0) !== (config.examWeight || 0) ? 'warning' : ''}`}>
            Total: {(config.examMcqWeight || 0) + (config.examTheoryWeight || 0)}% 
            {(config.examMcqWeight || 0) + (config.examTheoryWeight || 0) !== (config.examWeight || 0) && 
              `⚠️ Must equal Exam Weight (${config.examWeight || 0}%)`
            }
          </div>
        </div>
      )}

      <div className="config-group">
        <label>CA Distribution Type</label>
        <select 
          value={config.distributionType || 'uniform'}
          onChange={(e) => {
            const type = e.target.value as 'uniform' | 'custom';
            const numCAs = config.numberOfCAs || 3;
            let weights;
            if (type === 'uniform') {
              const uniformWeight = (config.totalCAWeight || 40) / numCAs;
              weights = Array(numCAs).fill(Number(uniformWeight.toFixed(2)));
            } else {
              weights = Array(numCAs).fill('');
            }
            onChange({ ...config, distributionType: type, caWeights: weights });
          }}
        >
          <option value="uniform">Uniform Distribution</option>
          <option value="custom">Custom Distribution</option>
        </select>
      </div>

      {config.distributionType === 'custom' && (
        <div className="custom-weights">
          <h4>CA Weights</h4>
          {config.caWeights.map((weight: number, index: number) => (
            <div key={index} className="weight-input">
              <label>CA {index + 1} (%)</label>
              <input 
                type="number" 
                value={weight !== undefined && weight !== '' ? weight : ''}
                onChange={(e) => handleWeightChange(index, e.target.value)}
                step="0.01"
                min="0"
                max="100"
                placeholder="0"
              />
            </div>
          ))}
          <div className="weight-total">
            Total: {totalCA.toFixed(2)}%
            {totalCA !== (config.totalCAWeight || 0) && (
              <span className="warning-text"> ⚠️ Must equal {config.totalCAWeight || 0}%</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================
// THEME EDITOR
// ============================================

const ThemeEditor = ({ theme, onChange }: any) => {
  return (
    <div className="theme-editor">
      <h3>Theme & Layout Configuration</h3>
      
      <div className="theme-preview" style={{ 
        backgroundColor: theme.primaryColor || '#1a365d',
        color: 'white',
        padding: '20px',
        borderRadius: '8px',
        marginBottom: '20px'
      }}>
        <h4>Live Preview</h4>
        <div style={{ 
          background: 'white', 
          color: '#333', 
          padding: '15px',
          borderRadius: '4px',
          fontFamily: theme.fontFamily || 'Times New Roman'
        }}>
          <p style={{ color: theme.primaryColor || '#1a365d' }}>Sample Report Card Preview</p>
          <div style={{ borderLeft: `4px solid ${theme.accentColor || '#ecc94b'}`, paddingLeft: '12px' }}>
            <p>Student: John Doe</p>
            <p>Score: 85% - Excellent</p>
          </div>
        </div>
      </div>

      <div className="theme-controls">
        <div className="control-group">
          <label>Primary Color</label>
          <input 
            type="color" 
            value={theme.primaryColor || '#1a365d'}
            onChange={(e) => onChange({ ...theme, primaryColor: e.target.value })}
          />
        </div>
        <div className="control-group">
          <label>Secondary Color</label>
          <input 
            type="color" 
            value={theme.secondaryColor || '#2b6cb0'}
            onChange={(e) => onChange({ ...theme, secondaryColor: e.target.value })}
          />
        </div>
        <div className="control-group">
          <label>Accent Color</label>
          <input 
            type="color" 
            value={theme.accentColor || '#ecc94b'}
            onChange={(e) => onChange({ ...theme, accentColor: e.target.value })}
          />
        </div>
        <div className="control-group">
          <label>Font Family</label>
          <select 
            value={theme.fontFamily || 'Times New Roman'}
            onChange={(e) => onChange({ ...theme, fontFamily: e.target.value })}
          >
            <option value="Times New Roman">Times New Roman</option>
            <option value="Arial">Arial</option>
            <option value="Georgia">Georgia</option>
            <option value="Verdana">Verdana</option>
            <option value="Calibri">Calibri</option>
          </select>
        </div>
        <div className="control-group checkbox">
          <label>
            <input 
              type="checkbox" 
              checked={theme.showSchoolLogo !== false}
              onChange={(e) => onChange({ ...theme, showSchoolLogo: e.target.checked })}
            />
            Show School Logo
          </label>
        </div>
        <div className="control-group checkbox">
          <label>
            <input 
              type="checkbox" 
              checked={theme.showStudentPhoto !== false}
              onChange={(e) => onChange({ ...theme, showStudentPhoto: e.target.checked })}
            />
            Show Student Photo
          </label>
        </div>
      </div>
    </div>
  );
};

// ============================================
// REMARKS EDITOR
// ============================================

const RemarksEditor = ({ layout, onChange }: any) => {
  return (
    <div className="remarks-editor">
      <h3>Remarks Configuration</h3>
      
      <div className="control-group checkbox">
        <label>
          <input 
            type="checkbox" 
            checked={layout.showSubjectPosition !== false}
            onChange={(e) => onChange({ ...layout, showSubjectPosition: e.target.checked })}
          />
          Show Subject Position
        </label>
      </div>
      <div className="control-group checkbox">
        <label>
          <input 
            type="checkbox" 
            checked={layout.showClassAverage !== false}
            onChange={(e) => onChange({ ...layout, showClassAverage: e.target.checked })}
          />
          Show Class Average
        </label>
      </div>
      <div className="control-group checkbox">
        <label>
          <input 
            type="checkbox" 
            checked={layout.showAttendance !== false}
            onChange={(e) => onChange({ ...layout, showAttendance: e.target.checked })}
          />
          Show Attendance
        </label>
      </div>
      <div className="control-group checkbox">
        <label>
          <input 
            type="checkbox" 
            checked={layout.showConduct !== false}
            onChange={(e) => onChange({ ...layout, showConduct: e.target.checked })}
          />
          Show Conduct
        </label>
      </div>
      <div className="control-group">
        <label>Remarks Section</label>
        <select 
          value={layout.remarksSection || 'both'}
          onChange={(e) => onChange({ ...layout, remarksSection: e.target.value as any })}
        >
          <option value="teacher">Teacher Only</option>
          <option value="principal">Principal Only</option>
          <option value="both">Both Teacher & Principal</option>
        </select>
      </div>
    </div>
  );
};