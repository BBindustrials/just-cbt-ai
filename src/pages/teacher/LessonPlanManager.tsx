/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, useEffect, useRef } from 'react';
import { supabase } from '../../services/supabase/supabaseClient';
import { useAuth } from '../../contexts/AuthContext';
import { MarkdownRenderer } from '../../components/common/MarkdownRenderer';
import './LessonPlanManager.css';

// Import libraries for export
import { jsPDF } from 'jspdf';
import { 
  Document, 
  Packer, 
  Paragraph, 
  TextRun, 
  AlignmentType,
  convertInchesToTwip,
} from 'docx';

interface LessonPlan {
  id: string;
  title: string;
  topic: string;
  content: string;
  duration_minutes: number;
  objectives: string[];
  materials: string[];
  resources: string[];
  ai_generated: boolean;
  is_published: boolean;
  created_at: string;
}

interface LessonPlanManagerProps {
  institutionId: string;
}

// Helper to clean markdown for PDF
const cleanForPDF = (text: string): string => {
  let cleaned = text
    // Remove markdown heading markers (#)
    .replace(/^#{1,6}\s+/gm, '')
    // Remove bold/italic markers
    .replace(/\*\*/g, '')
    .replace(/\*/g, '')
    // Remove underscores (except for LaTeX)
    .replace(/(?<![a-zA-Z])_(?![a-zA-Z])/g, '')
    // Remove LaTeX delimiters but keep the math content
    .replace(/\$\$([\s\S]*?)\$\$/g, '$1')
    .replace(/\$([^$]*?)\$/g, '$1')
    // Remove markdown links
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    // Remove markdown images
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '')
    // Replace horizontal rules with a clean separator
    .replace(/^---\s*$/gm, '────────────────────')
    // Clean up extra whitespace
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned;
};

// Parse markdown content for PDF
const parseContentForPDF = (content: string): { type: string; text: string; level?: number }[] => {
  const lines = content.split('\n');
  const result: { type: string; text: string; level?: number }[] = [];
  let currentList: string[] = [];

  const flushList = () => {
    if (currentList.length > 0) {
      result.push({ type: 'list', text: currentList.join('\n') });
      currentList = [];
    }
  };

  for (const line of lines) {
    const trimmed = line.trim();
    
    if (!trimmed) {
      flushList();
      continue;
    }

    // Check for headings
    const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)/);
    if (headingMatch) {
      flushList();
      result.push({
        type: 'heading',
        text: headingMatch[2],
        level: headingMatch[1].length,
      });
      continue;
    }

    // Check for horizontal rule
    if (trimmed === '---' || trimmed === '***' || trimmed === '___') {
      flushList();
      result.push({ type: 'hr', text: '────────────────────' });
      continue;
    }

    // Check for bullet points
    if (trimmed.match(/^[-*]\s+/)) {
      const item = trimmed.replace(/^[-*]\s+/, '');
      const cleanItem = item.replace(/\*\*/g, '').replace(/\*/g, '');
      currentList.push(cleanItem);
      continue;
    }

    // Check for numbered lists
    if (trimmed.match(/^\d+\.\s+/)) {
      const item = trimmed.replace(/^\d+\.\s+/, '');
      const cleanItem = item.replace(/\*\*/g, '').replace(/\*/g, '');
      currentList.push(cleanItem);
      continue;
    }

    // Regular paragraph
    flushList();
    const cleanText = cleanForPDF(trimmed);
    if (cleanText) {
      result.push({ type: 'paragraph', text: cleanText });
    }
  }

  flushList();
  return result;
};

export const LessonPlanManager: React.FC<LessonPlanManagerProps> = ({ institutionId }) => {
  const { user } = useAuth();
  const [plans, setPlans] = useState<LessonPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [showViewModal, setShowViewModal] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<LessonPlan | null>(null);
  const [message, setMessage] = useState<{ type: string; text: string } | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showChatbotModal, setShowChatbotModal] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    topic: '',
    duration: 45,
    content: '',
  });
  
  // Chatbot states
  const [chatMessages, setChatMessages] = useState<{ role: 'user' | 'assistant'; content: string }[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [generatedPlan, setGeneratedPlan] = useState<string | null>(null);

  const contentRef = useRef<HTMLDivElement>(null);

  const loadPlans = async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('lesson_notes')
        .select('*')
        .eq('created_by', user.id)
        .ilike('title', '%Lesson Plan%')
        .order('created_at', { ascending: false });
      if (error) throw error;
      setPlans(data || []);
    } catch (error) {
      console.error('Error loading plans:', error);
      showMessage('error', 'Failed to load lesson plans');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPlans();
  }, [user?.id]);

  const showMessage = (type: string, text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 5000);
  };

  const handleViewPlan = (plan: LessonPlan) => {
    setSelectedPlan(plan);
    setShowViewModal(true);
  };

  const handleDeletePlan = async (id: string) => {
    if (!confirm('Are you sure you want to delete this lesson plan?')) return;
    try {
      const { error } = await supabase
        .from('lesson_notes')
        .delete()
        .eq('id', id);
      if (error) throw error;
      showMessage('success', 'Lesson plan deleted successfully');
      await loadPlans();
    } catch (error: any) {
      showMessage('error', `Failed to delete: ${error.message}`);
    }
  };

  const handleTogglePublish = async (plan: LessonPlan) => {
    try {
      const { error } = await supabase
        .from('lesson_notes')
        .update({ is_published: !plan.is_published })
        .eq('id', plan.id);
      if (error) throw error;
      showMessage('success', `Lesson plan ${plan.is_published ? 'unpublished' : 'published'} successfully`);
      await loadPlans();
    } catch (error: any) {
      showMessage('error', `Failed to update: ${error.message}`);
    }
  };

  // ============================================
  // PDF EXPORT
  // ============================================

  const handleExportPDF = async (plan: LessonPlan) => {
    if (exporting) return;
    setExporting(true);
    showMessage('info', '📄 Generating PDF...');

    try {
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 25;
      const maxWidth = pageWidth - margin * 2;
      let y = margin;

      const addText = (text: string, size: number, style: 'normal' | 'bold' | 'italic' = 'normal', align: 'left' | 'center' = 'left') => {
        if (!text || text.trim() === '') return;
        
        const lines = pdf.splitTextToSize(text, maxWidth);
        const lineHeight = size * 0.45 + 1.5;
        const totalHeight = lines.length * lineHeight;
        
        if (y + totalHeight > pageHeight - margin) {
          pdf.addPage();
          y = margin;
        }
        
        pdf.setFontSize(size);
        pdf.setFont('times', style === 'bold' ? 'bold' : style === 'italic' ? 'italic' : 'normal');
        
        if (align === 'center') {
          const centerX = pageWidth / 2;
          pdf.text(lines, centerX, y, { align: 'center' });
        } else {
          pdf.text(lines, margin, y, { align: 'left' });
        }
        y += totalHeight + 1;
      };

      const addSeparator = () => {
        if (y + 5 > pageHeight - margin) {
          pdf.addPage();
          y = margin;
        }
        pdf.setDrawColor(200, 200, 200);
        pdf.setLineWidth(0.5);
        pdf.line(margin, y, pageWidth - margin, y);
        y += 8;
      };

      // Title
      const cleanTitle = plan.title.replace(/\*\*/g, '').replace(/\*/g, '');
      addText(cleanTitle, 18, 'bold', 'center');
      y += 3;

      // Metadata
      const metaText = `Topic: ${plan.topic || 'General'}  |  Duration: ${plan.duration_minutes || 45} minutes`;
      addText(metaText, 10, 'normal', 'center');
      y += 3;

      addSeparator();

      // Parse and add content
      const parsedContent = parseContentForPDF(plan.content);
      
      for (const item of parsedContent) {
        if (item.type === 'heading') {
          const size = item.level === 1 ? 14 : item.level === 2 ? 12 : 11;
          const cleanText = cleanForPDF(item.text);
          if (cleanText) {
            addText(cleanText, size, 'bold');
            y += 1;
          }
        } else if (item.type === 'hr') {
          addSeparator();
        } else if (item.type === 'list') {
          const listItems = item.text.split('\n');
          for (const li of listItems) {
            const cleanLi = cleanForPDF(li);
            if (cleanLi) {
              const indent = 8;
              const lines = pdf.splitTextToSize(`• ${cleanLi}`, maxWidth - indent);
              const lineHeight = 10 * 0.45 + 1.5;
              const totalHeight = lines.length * lineHeight;
              
              if (y + totalHeight > pageHeight - margin) {
                pdf.addPage();
                y = margin;
              }
              
              pdf.setFontSize(10);
              pdf.setFont('times', 'normal');
              pdf.text(lines, margin + indent, y);
              y += totalHeight + 0.5;
            }
          }
          y += 1;
        } else if (item.type === 'paragraph') {
          const cleanText = cleanForPDF(item.text);
          if (cleanText) {
            addText(cleanText, 10, 'normal');
          }
        }
      }

      // Footer
      y += 4;
      if (y + 20 > pageHeight - margin) {
        pdf.addPage();
        y = margin;
      }
      addSeparator();
      addText(`Generated by JUST CBT AI • ${new Date().toLocaleDateString()}`, 8, 'normal', 'center');

      const fileName = plan.title.replace(/[^a-zA-Z0-9]/g, '_') || 'lesson-plan';
      pdf.save(`${fileName}.pdf`);
      showMessage('success', '✅ PDF exported successfully!');
    } catch (error: any) {
      console.error('PDF export error:', error);
      showMessage('error', `Failed to export PDF: ${error.message}`);
    } finally {
      setExporting(false);
    }
  };

  // ============================================
  // DOCX EXPORT
  // ============================================

  const handleExportDOCX = async (plan: LessonPlan) => {
    if (exporting) return;
    setExporting(true);
    showMessage('info', '📝 Generating DOCX...');

    try {
      const children: Paragraph[] = [];

      const addParagraph = (text: string, bold: boolean = false, italic: boolean = false, size: number = 22, alignment: AlignmentType = AlignmentType.LEFT) => {
        const cleanText = text
          .replace(/\*\*/g, '')
          .replace(/\*/g, '')
          .replace(/_/g, '')
          .trim();
        if (!cleanText) return;
        
        children.push(
          new Paragraph({
            children: [
              new TextRun({
                text: cleanText,
                size: size,
                bold: bold,
                italic: italic,
                font: 'Times New Roman',
              }),
            ],
            alignment: alignment,
            spacing: { before: 100, after: 100 },
          })
        );
      };

      const addHeading = (text: string, level: number) => {
        const cleanText = text
          .replace(/\*\*/g, '')
          .replace(/\*/g, '')
          .replace(/_/g, '')
          .trim();
        if (!cleanText) return;
        const size = level === 1 ? 28 : level === 2 ? 24 : level === 3 ? 20 : 18;
        children.push(
          new Paragraph({
            children: [
              new TextRun({
                text: cleanText,
                size: size,
                bold: true,
                font: 'Times New Roman',
                color: '082f49',
              }),
            ],
            alignment: AlignmentType.LEFT,
            spacing: { before: 200, after: 100 },
          })
        );
      };

      const addListItem = (text: string) => {
        const cleanText = text
          .replace(/\*\*/g, '')
          .replace(/\*/g, '')
          .replace(/_/g, '')
          .trim();
        if (!cleanText) return;
        children.push(
          new Paragraph({
            children: [
              new TextRun({
                text: `• ${cleanText}`,
                size: 22,
                font: 'Times New Roman',
              }),
            ],
            alignment: AlignmentType.LEFT,
            spacing: { before: 50, after: 50 },
            indent: { firstLine: 360, hanging: 360 },
          })
        );
      };

      const addHR = () => {
        children.push(
          new Paragraph({
            children: [
              new TextRun({
                text: '──────────────────────────────────────────────────',
                size: 16,
                color: 'cccccc',
                font: 'Times New Roman',
              }),
            ],
            alignment: AlignmentType.CENTER,
            spacing: { before: 150, after: 150 },
          })
        );
      };

      // Title
      const cleanTitle = plan.title
        .replace(/\*\*/g, '')
        .replace(/\*/g, '')
        .replace(/_/g, '')
        .trim();
      children.push(
        new Paragraph({
          children: [
            new TextRun({
              text: cleanTitle,
              size: 32,
              bold: true,
              font: 'Times New Roman',
              color: '082f49',
            }),
          ],
          alignment: AlignmentType.CENTER,
          spacing: { before: 200, after: 150 },
        })
      );

      // Metadata
      children.push(
        new Paragraph({
          children: [
            new TextRun({
              text: `Topic: ${plan.topic || 'General'}  |  Duration: ${plan.duration_minutes || 45} minutes`,
              size: 18,
              color: '666666',
              font: 'Times New Roman',
            }),
          ],
          alignment: AlignmentType.CENTER,
          spacing: { after: 150 },
        })
      );

      addHR();

      // Parse and add content
      const parsedContent = parseContentForPDF(plan.content);
      
      for (const item of parsedContent) {
        if (item.type === 'heading') {
          addHeading(item.text, item.level || 1);
        } else if (item.type === 'hr') {
          addHR();
        } else if (item.type === 'list') {
          const listItems = item.text.split('\n');
          for (const li of listItems) {
            addListItem(li);
          }
        } else if (item.type === 'paragraph') {
          addParagraph(item.text);
        }
      }

      addHR();
      children.push(
        new Paragraph({
          children: [
            new TextRun({
              text: `Generated by JUST CBT AI • ${new Date().toLocaleDateString()}`,
              size: 16,
              color: '999999',
              font: 'Times New Roman',
            }),
          ],
          alignment: AlignmentType.CENTER,
          spacing: { before: 100, after: 100 },
        })
      );

      const doc = new Document({
        sections: [{
          properties: {
            page: {
              margin: {
                top: convertInchesToTwip(1),
                bottom: convertInchesToTwip(1),
                left: convertInchesToTwip(1.25),
                right: convertInchesToTwip(1.25),
              },
            },
          },
          children: children,
        }],
      });

      const blob = await Packer.toBlob(doc);
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `${plan.title.replace(/[^a-zA-Z0-9]/g, '_') || 'lesson-plan'}.docx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(link.href);
      
      showMessage('success', '✅ DOCX exported successfully!');
    } catch (error: any) {
      console.error('DOCX export error:', error);
      showMessage('error', `Failed to export DOCX: ${error.message}`);
    } finally {
      setExporting(false);
    }
  };

  const handleSavePlan = async () => {
    if (!formData.title || !formData.content) {
      showMessage('error', 'Title and content are required');
      return;
    }
    try {
      const insertData = {
        institution_id: institutionId,
        created_by: user?.id,
        title: formData.title,
        topic: formData.topic,
        content: formData.content,
        duration_minutes: formData.duration,
        objectives: [],
        materials: [],
        resources: [],
        ai_generated: false,
        is_published: false,
      };
      const { error } = await supabase
        .from('lesson_notes')
        .insert(insertData);
      if (error) throw error;
      showMessage('success', 'Lesson plan saved successfully!');
      setShowCreateModal(false);
      setFormData({ title: '', topic: '', duration: 45, content: '' });
      await loadPlans();
    } catch (error: any) {
      showMessage('error', `Failed to save: ${error.message}`);
    }
  };

  const handleChatbotGenerate = async () => {
    if (!chatInput.trim()) return;
    setChatLoading(true);
    try {
      setChatMessages(prev => [...prev, { role: 'user', content: chatInput }]);
      
      const prompt = `
        Generate a detailed lesson plan for:
        Topic: ${chatInput}
        Duration: 45 minutes

        Structure:
        1. Learning Objectives (SMART format)
        2. Prerequisite Knowledge
        3. Core Concepts to Cover
        4. Teaching Methodology
        5. Step-by-Step Lesson Procedure (with timing)
        6. Differentiation Strategies
        7. Resources Required
        8. Assessment Criteria
        9. Homework/Extension Activities
        10. Teacher Self-Reflection Notes

        Format in markdown.
      `;

      const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${import.meta.env.VITE_OPENROUTER_API_KEY}`,
        },
        body: JSON.stringify({
          model: 'google/gemini-2.5-flash-lite',
          messages: [
            { role: 'system', content: 'You are an expert curriculum planner. Generate detailed lesson plans.' },
            { role: 'user', content: prompt },
          ],
          temperature: 0.7,
          max_tokens: 4000,
        }),
      });

      if (!response.ok) throw new Error('API error');
      const data = await response.json();
      const content = data.choices?.[0]?.message?.content || '';

      setGeneratedPlan(content);
      setChatMessages(prev => [...prev, { role: 'assistant', content }]);
      setChatInput('');
    } catch (error: any) {
      showMessage('error', `Failed to generate: ${error.message}`);
    } finally {
      setChatLoading(false);
    }
  };

  return (
    <div className="lesson-plan-manager">
      <div className="lp-header">
        <h2>📋 Lesson Plans</h2>
        <div className="lp-actions">
          <span className="lp-count">{plans.length} Lesson Plans</span>
          <button className="btn-primary" onClick={() => { setShowChatbotModal(true); setGeneratedPlan(null); setChatMessages([]); }}>
            🤖 AI Chat Assistant
          </button>
          <button className="btn-primary" onClick={() => setShowCreateModal(true)}>
          ✏️ Manual Lesson Plan
          </button>
        </div>
      </div>

      {message && (
        <div className={`alert alert-${message.type}`}>
          {message.text}
          <button className="alert-close" onClick={() => setMessage(null)}>✕</button>
        </div>
      )}

      {loading ? (
        <div className="loading-spinner"><div className="spinner"></div></div>
      ) : plans.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">📋</div>
          <p>No lesson plans yet. Create one or use the AI Chat Assistant!</p>
        </div>
      ) : (
        <div className="plans-grid">
          {plans.map((plan) => (
            <div key={plan.id} className="plan-card">
              <div className="plan-header">
                <h3>{plan.title}</h3>
                <span className={`plan-status ${plan.is_published ? 'published' : 'draft'}`}>
                  {plan.is_published ? '✅ Published' : '📝 Draft'}
                </span>
              </div>
              <p className="plan-topic"><strong>Topic:</strong> {plan.topic || 'General'}</p>
              {plan.duration_minutes && (
                <p className="plan-duration"><strong>Duration:</strong> {plan.duration_minutes} min</p>
              )}
              {plan.ai_generated && <span className="badge badge-info">🤖 AI Generated</span>}
              <div className="plan-actions">
                <button className="btn-sm btn-primary" onClick={() => handleViewPlan(plan)}>👁️ View</button>
                <button className="btn-sm btn-secondary" onClick={() => handleTogglePublish(plan)}>
                  {plan.is_published ? '📥 Unpublish' : '📤 Publish'}
                </button>
                <button 
                  className="btn-sm btn-secondary" 
                  onClick={() => handleExportPDF(plan)}
                  disabled={exporting}
                >
                  📄 PDF
                </button>
                <button 
                  className="btn-sm btn-secondary" 
                  onClick={() => handleExportDOCX(plan)}
                  disabled={exporting}
                >
                  📝 DOCX
                </button>
                <button className="btn-sm btn-danger" onClick={() => handleDeletePlan(plan.id)}>🗑️</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* View Modal */}
      {showViewModal && selectedPlan && (
        <div className="modal-overlay" onClick={() => setShowViewModal(false)}>
          <div className="modal-content view-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{selectedPlan.title}</h3>
              <button className="modal-close" onClick={() => setShowViewModal(false)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="view-meta">
                <span><strong>Topic:</strong> {selectedPlan.topic || 'General'}</span>
                {selectedPlan.duration_minutes && (
                  <span><strong>Duration:</strong> {selectedPlan.duration_minutes} min</span>
                )}
                <span><strong>Status:</strong> {selectedPlan.is_published ? 'Published' : 'Draft'}</span>
                {selectedPlan.ai_generated && <span className="badge badge-info">🤖 AI Generated</span>}
              </div>
              <div className="view-content" ref={contentRef}>
                <MarkdownRenderer content={selectedPlan.content} />
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn-secondary" onClick={() => setShowViewModal(false)}>Close</button>
              <button 
                className="btn-primary" 
                onClick={() => {
                  navigator.clipboard.writeText(selectedPlan!.content);
                  showMessage('success', 'Copied to clipboard!');
                }}
              >
                📋 Copy
              </button>
              <button 
                className="btn-primary" 
                onClick={() => handleExportPDF(selectedPlan!)}
                disabled={exporting}
              >
                📄 PDF
              </button>
              <button 
                className="btn-primary" 
                onClick={() => handleExportDOCX(selectedPlan!)}
                disabled={exporting}
              >
                📝 DOCX
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Plan Modal */}
      {showCreateModal && (
        <div className="modal-overlay" onClick={() => setShowCreateModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>📋 Create Lesson Plan</h3>
              <button className="modal-close" onClick={() => setShowCreateModal(false)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label>Title *</label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="e.g., Lesson Plan: Quadratic Equations"
                />
              </div>
              <div className="form-group">
                <label>Topic</label>
                <input
                  type="text"
                  value={formData.topic}
                  onChange={(e) => setFormData({ ...formData, topic: e.target.value })}
                  placeholder="e.g., Solving Quadratic Equations"
                />
              </div>
              <div className="form-group">
                <label>Duration (minutes)</label>
                <input
                  type="number"
                  value={formData.duration}
                  onChange={(e) => setFormData({ ...formData, duration: parseInt(e.target.value) || 45 })}
                  min="15"
                  max="120"
                />
              </div>
              <div className="form-group">
                <label>Content *</label>
                <textarea
                  value={formData.content}
                  onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                  rows={10}
                  placeholder="Write your lesson plan content here..."
                />
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn-secondary" onClick={() => setShowCreateModal(false)}>Cancel</button>
              <button className="btn-primary" onClick={handleSavePlan}>Save Plan</button>
            </div>
          </div>
        </div>
      )}

      {/* Chatbot Modal */}
      {showChatbotModal && (
        <div className="modal-overlay" onClick={() => setShowChatbotModal(false)}>
          <div className="modal-content chatbot-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>🤖 AI Lesson Plan Assistant</h3>
              <button className="modal-close" onClick={() => setShowChatbotModal(false)}>✕</button>
            </div>
            <div className="chatbot-body">
              <div className="chat-messages">
                {chatMessages.length === 0 ? (
                  <div className="chat-empty">
                    <p>💡 Describe what lesson plan you need, and I'll generate it for you!</p>
                    <p className="chat-examples">
                      Examples:<br/>
                      "Create a lesson plan for teaching Quadratic Equations to SS2 students"<br/>
                      "Generate a lesson plan for Introduction to Programming"
                    </p>
                  </div>
                ) : (
                  chatMessages.map((msg, idx) => (
                    <div key={idx} className={`chat-message ${msg.role}`}>
                      <strong>{msg.role === 'user' ? '👤 You' : '🤖 AI'}:</strong>
                      <div className="message-content">{msg.content}</div>
                    </div>
                  ))
                )}
                {chatLoading && (
                  <div className="chat-message assistant">
                    <strong>🤖 AI:</strong>
                    <div className="message-content">Generating lesson plan... ⏳</div>
                  </div>
                )}
                {generatedPlan && (
                  <div className="chat-actions">
                    <button className="btn-primary" onClick={() => {
                      const lines = generatedPlan.split('\n');
                      const title = lines.find(l => l.includes('# '))?.replace('# ', '') || 'Generated Lesson Plan';
                      setFormData({
                        ...formData,
                        title: title,
                        content: generatedPlan,
                      });
                      setShowChatbotModal(false);
                      setShowCreateModal(true);
                      showMessage('success', 'Generated plan loaded! Edit and save.');
                    }}>
                      📝 Use This Plan
                    </button>
                    <button className="btn-secondary" onClick={() => {
                      navigator.clipboard.writeText(generatedPlan);
                      showMessage('success', 'Copied to clipboard!');
                    }}>
                      📋 Copy
                    </button>
                  </div>
                )}
              </div>
              <div className="chat-input">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Describe the lesson plan you need..."
                  onKeyPress={(e) => e.key === 'Enter' && handleChatbotGenerate()}
                />
                <button className="btn-primary" onClick={handleChatbotGenerate} disabled={chatLoading || !chatInput.trim()}>
                  {chatLoading ? '⏳' : '➤'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};