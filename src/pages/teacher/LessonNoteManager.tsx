/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, useEffect, useRef } from 'react';
import { supabase } from '../../services/supabase/supabaseClient';
import { useAuth } from '../../contexts/AuthContext';
import { MarkdownRenderer } from '../../components/common/MarkdownRenderer';
import './LessonNoteManager.css';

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

interface LessonNote {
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

interface LessonNoteManagerProps {
  institutionId: string;
  type: 'lesson_note' | 'lesson_plan';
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

export const LessonNoteManager: React.FC<LessonNoteManagerProps> = ({ institutionId, type }) => {
  const { user } = useAuth();
  const [notes, setNotes] = useState<LessonNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [showViewModal, setShowViewModal] = useState(false);
  const [selectedNote, setSelectedNote] = useState<LessonNote | null>(null);
  const [message, setMessage] = useState<{ type: string; text: string } | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    topic: '',
    duration: 45,
    content: '',
  });

  const contentRef = useRef<HTMLDivElement>(null);

  const isLessonNote = type === 'lesson_note';
  const title = isLessonNote ? '📖 Lesson Notes' : '📋 Lesson Plans';
  const icon = isLessonNote ? '📖' : '📋';
  const typeLabel = isLessonNote ? 'Manual Lesson Note' : 'Manual Lesson Plan';

  const loadNotes = async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('lesson_notes')
        .select('*')
        .eq('created_by', user.id)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      
      const filtered = (data || []).filter((item: any) => {
        if (isLessonNote) {
          return item.title?.includes('Lesson Note') || !item.title?.includes('Lesson Plan');
        } else {
          return item.title?.includes('Lesson Plan');
        }
      });
      
      setNotes(filtered);
    } catch (error) {
      console.error('Error loading notes:', error);
      showMessage('error', 'Failed to load notes');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotes();
  }, [user?.id, type]);

  const showMessage = (type: string, text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 5000);
  };

  const handleViewNote = (note: LessonNote) => {
    setSelectedNote(note);
    setShowViewModal(true);
  };

  const handleDeleteNote = async (id: string) => {
    if (!confirm(`Are you sure you want to delete this ${typeLabel}?`)) return;
    try {
      const { error } = await supabase
        .from('lesson_notes')
        .delete()
        .eq('id', id);
      if (error) throw error;
      showMessage('success', `${typeLabel} deleted successfully`);
      await loadNotes();
    } catch (error: any) {
      showMessage('error', `Failed to delete: ${error.message}`);
    }
  };

  const handleTogglePublish = async (note: LessonNote) => {
    try {
      const { error } = await supabase
        .from('lesson_notes')
        .update({ is_published: !note.is_published })
        .eq('id', note.id);
      if (error) throw error;
      showMessage('success', `${typeLabel} ${note.is_published ? 'unpublished' : 'published'} successfully`);
      await loadNotes();
    } catch (error: any) {
      showMessage('error', `Failed to update: ${error.message}`);
    }
  };

  // ============================================
  // PROPER PDF EXPORT WITH MARGINS
  // ============================================

  const handleExportPDF = async (note: LessonNote) => {
    if (exporting) return;
    setExporting(true);
    showMessage('info', '📄 Generating PDF...');

    try {
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 25; // Increased margin for safety
      const maxWidth = pageWidth - margin * 2;
      let y = margin;

      // Helper to add text with proper wrapping - FIXED
      const addText = (text: string, size: number, style: 'normal' | 'bold' | 'italic' = 'normal', align: 'left' | 'center' = 'left') => {
        if (!text || text.trim() === '') return;
        
        // Ensure text fits within margins
        const maxCharsPerLine = Math.floor(maxWidth / (size * 0.35));
        const wrappedText = text.length > maxCharsPerLine ? text : text;
        const lines = pdf.splitTextToSize(wrappedText, maxWidth);
        const lineHeight = size * 0.45 + 1.5;
        const totalHeight = lines.length * lineHeight;
        
        // Check if we need a new page
        if (y + totalHeight > pageHeight - margin) {
          pdf.addPage();
          y = margin;
        }
        
        pdf.setFontSize(size);
        pdf.setFont('times', style === 'bold' ? 'bold' : style === 'italic' ? 'italic' : 'normal');
        
        // For center alignment, use the center position
        if (align === 'center') {
          const centerX = pageWidth / 2;
          pdf.text(lines, centerX, y, { align: 'center' });
        } else {
          pdf.text(lines, margin, y, { align: 'left' });
        }
        y += totalHeight + 1;
      };

      // Add a separator line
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

      // ----- Build the PDF -----

      // Title - with proper wrapping
      const cleanTitle = note.title.replace(/\*\*/g, '').replace(/\*/g, '');
      addText(cleanTitle, 18, 'bold', 'center');
      y += 3;

      // Metadata
      const metaText = `Topic: ${note.topic || 'General'}  |  Duration: ${note.duration_minutes || 45} minutes`;
      addText(metaText, 10, 'normal', 'center');
      y += 3;

      // Separator
      addSeparator();

      // Parse and add content
      const parsedContent = parseContentForPDF(note.content);
      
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
              // Indent list items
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

      // Save the PDF
      const fileName = note.title.replace(/[^a-zA-Z0-9]/g, '_') || 'lesson-note';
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
  // PROPER DOCX EXPORT
  // ============================================

  const handleExportDOCX = async (note: LessonNote) => {
    if (exporting) return;
    setExporting(true);
    showMessage('info', '📝 Generating DOCX...');

    try {
      const children: Paragraph[] = [];

      // Helper to add a paragraph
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

      // Add a heading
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

      // Add a list item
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

      // Add a horizontal rule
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

      // ----- Build the document -----

      // Title
      const cleanTitle = note.title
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
              text: `Topic: ${note.topic || 'General'}  |  Duration: ${note.duration_minutes || 45} minutes`,
              size: 18,
              color: '666666',
              font: 'Times New Roman',
            }),
          ],
          alignment: AlignmentType.CENTER,
          spacing: { after: 150 },
        })
      );

      // Divider
      addHR();

      // Parse and add content
      const parsedContent = parseContentForPDF(note.content);
      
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

      // Footer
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

      // Create the document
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

      // Generate and download
      const blob = await Packer.toBlob(doc);
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `${note.title.replace(/[^a-zA-Z0-9]/g, '_') || 'lesson-note'}.docx`;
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

  const handleSaveNote = async () => {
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
        ai_generated: false,
        is_published: false,
      };
      const { error } = await supabase
        .from('lesson_notes')
        .insert(insertData);
      if (error) throw error;
      showMessage('success', `${typeLabel} saved successfully!`);
      setShowCreateModal(false);
      setFormData({ title: '', topic: '', duration: 45, content: '' });
      await loadNotes();
    } catch (error: any) {
      showMessage('error', `Failed to save: ${error.message}`);
    }
  };

  return (
    <div className="lesson-note-manager">
      <div className="ln-header">
        <h2>{title}</h2>
        <div className="ln-actions">
          <span className="ln-count">{notes.length} {typeLabel}s</span>
          <button className="btn-primary" onClick={() => setShowCreateModal(true)}>
            {typeLabel}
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
      ) : notes.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">{icon}</div>
          <p>No {typeLabel}s yet. Generate one using the AI tool or create manually!</p>
        </div>
      ) : (
        <div className="notes-grid">
          {notes.map((note) => (
            <div key={note.id} className="note-card">
              <div className="note-header">
                <h3>{note.title}</h3>
                <span className={`note-status ${note.is_published ? 'published' : 'draft'}`}>
                  {note.is_published ? '✅ Published' : '📝 Draft'}
                </span>
              </div>
              <p className="note-topic"><strong>Topic:</strong> {note.topic || 'General'}</p>
              {note.duration_minutes && (
                <p className="note-duration"><strong>Duration:</strong> {note.duration_minutes} min</p>
              )}
              {note.ai_generated && <span className="badge badge-info">🤖 AI Generated</span>}
              <div className="note-actions">
                <button className="btn-sm btn-primary" onClick={() => handleViewNote(note)}>👁️ View</button>
                <button className="btn-sm btn-secondary" onClick={() => handleTogglePublish(note)}>
                  {note.is_published ? '📥 Unpublish' : '📤 Publish'}
                </button>
                <button 
                  className="btn-sm btn-secondary" 
                  onClick={() => handleExportPDF(note)}
                  disabled={exporting}
                >
                  📄 PDF
                </button>
                <button 
                  className="btn-sm btn-secondary" 
                  onClick={() => handleExportDOCX(note)}
                  disabled={exporting}
                >
                  📝 DOCX
                </button>
                <button className="btn-sm btn-danger" onClick={() => handleDeleteNote(note.id)}>🗑️</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* View Modal */}
      {showViewModal && selectedNote && (
        <div className="modal-overlay" onClick={() => setShowViewModal(false)}>
          <div className="modal-content view-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{selectedNote.title}</h3>
              <button className="modal-close" onClick={() => setShowViewModal(false)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="view-meta">
                <span><strong>Topic:</strong> {selectedNote.topic || 'General'}</span>
                {selectedNote.duration_minutes && (
                  <span><strong>Duration:</strong> {selectedNote.duration_minutes} min</span>
                )}
                <span><strong>Status:</strong> {selectedNote.is_published ? 'Published' : 'Draft'}</span>
                {selectedNote.ai_generated && <span className="badge badge-info">🤖 AI Generated</span>}
              </div>
              <div className="view-content" ref={contentRef}>
                <MarkdownRenderer content={selectedNote.content} />
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn-secondary" onClick={() => setShowViewModal(false)}>Close</button>
              <button 
                className="btn-primary" 
                onClick={() => {
                  navigator.clipboard.writeText(selectedNote!.content);
                  showMessage('success', 'Copied to clipboard!');
                }}
              >
                📋 Copy
              </button>
              <button 
                className="btn-primary" 
                onClick={() => handleExportPDF(selectedNote!)}
                disabled={exporting}
              >
                📄 PDF
              </button>
              <button 
                className="btn-primary" 
                onClick={() => handleExportDOCX(selectedNote!)}
                disabled={exporting}
              >
                📝 DOCX
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Modal */}
      {showCreateModal && (
        <div className="modal-overlay" onClick={() => setShowCreateModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>📝 Create New {typeLabel}</h3>
              <button className="modal-close" onClick={() => setShowCreateModal(false)}>✕</button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label>Title *</label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder={`e.g., Introduction to Algebra (${typeLabel})`}
                />
              </div>
              <div className="form-group">
                <label>Topic</label>
                <input
                  type="text"
                  value={formData.topic}
                  onChange={(e) => setFormData({ ...formData, topic: e.target.value })}
                  placeholder="e.g., Solving Linear Equations"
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
                  placeholder={`Write your ${typeLabel} content here...`}
                />
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn-secondary" onClick={() => setShowCreateModal(false)}>Cancel</button>
              <button className="btn-primary" onClick={handleSaveNote}>Save {typeLabel}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};