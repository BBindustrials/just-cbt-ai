/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, useEffect, useRef, forwardRef, useImperativeHandle } from 'react';
import { supabase, withTimeout } from '../../services/supabase/supabaseClient';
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
  Table,
  TableRow,
  TableCell,
  WidthType,
  BorderStyle,
  ShadingType,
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

export interface LessonNoteManagerRef {
  deductCredits: (amount: number, description: string) => Promise<boolean>;
  checkCredits: (amount: number) => Promise<boolean>;
  refreshCreditBalance: () => Promise<void>;
  refreshNotes: () => Promise<void>;
}

const CREDIT_COST_PER_GENERATION = 1;

// ============================================
// HELPER: Clean markdown for PDF
// ============================================
const cleanForPDF = (text: string): string => {
  return text
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*/g, '')
    .replace(/\*/g, '')
    .replace(/(?<![a-zA-Z])_(?![a-zA-Z])/g, '')
    .replace(/\$\$([\s\S]*?)\$\$/g, '$1')
    .replace(/\$([^$]*?)\$/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '')
    .replace(/^---\s*$/gm, '────────────────────')
    .replace(/\s+/g, ' ')
    .trim();
};

// ============================================
// PARSE MARKDOWN FOR PDF (WITH TABLE SUPPORT)
// ============================================
interface ParsedItem {
  type: 'heading' | 'paragraph' | 'list' | 'hr' | 'table';
  text: string;
  level?: number;
  rows?: string[][];
}

const parseContentForPDF = (content: string): ParsedItem[] => {
  const lines = content.split('\n');
  const result: ParsedItem[] = [];
  let currentList: string[] = [];
  let currentTable: string[][] = [];
  let inTable = false;

  const flushList = () => {
    if (currentList.length > 0) {
      result.push({ type: 'list', text: currentList.join('\n') });
      currentList = [];
    }
  };

  const flushTable = () => {
    if (currentTable.length > 0) {
      result.push({ type: 'table', text: '', rows: currentTable });
      currentTable = [];
    }
    inTable = false;
  };

  for (const line of lines) {
    const trimmed = line.trim();

    if (!trimmed) {
      flushList();
      flushTable();
      continue;
    }

    // TABLE DETECTION
    const isTableRow = /^\|.*\|$/.test(trimmed);
    const isSeparatorRow = /^\|[\s\-:|]+\|$/.test(trimmed);

    if (isTableRow) {
      if (isSeparatorRow) {
        inTable = true;
        continue;
      }

      const cells = trimmed
        .slice(1, -1)
        .split('|')
        .map((cell) => cell.trim().replace(/\*\*/g, '').replace(/\*/g, ''));

      currentTable.push(cells);
      inTable = true;
      continue;
    } else if (inTable) {
      flushTable();
    }

    // Headings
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

    // Horizontal rule
    if (trimmed === '---' || trimmed === '***' || trimmed === '___') {
      flushList();
      result.push({ type: 'hr', text: '────────────────────' });
      continue;
    }

    // Bullet points
    if (trimmed.match(/^[-*]\s+/)) {
      const item = trimmed.replace(/^[-*]\s+/, '');
      const cleanItem = item.replace(/\*\*/g, '').replace(/\*/g, '');
      currentList.push(cleanItem);
      continue;
    }

    // Numbered lists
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
  flushTable();
  return result;
};

// ============================================
// COMPONENT
// ============================================
export const LessonNoteManager = forwardRef<LessonNoteManagerRef, LessonNoteManagerProps>(
  ({ institutionId, type }, ref) => {
    const { user } = useAuth();
    const [notes, setNotes] = useState<LessonNote[]>([]);
    const [loading, setLoading] = useState(true);
    const [showViewModal, setShowViewModal] = useState(false);
    const [selectedNote, setSelectedNote] = useState<LessonNote | null>(null);
    const [message, setMessage] = useState<{ type: string; text: string } | null>(null);
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [exporting, setExporting] = useState(false);
    const [creditBalance, setCreditBalance] = useState<number>(0);
    const [loadingBalance, setLoadingBalance] = useState(false);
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

    // ============================================
    // CREDIT MANAGEMENT — all wrapped with withTimeout
    // ============================================
    const loadCreditBalance = async () => {
      if (!institutionId) return;
      setLoadingBalance(true);
      try {
        const { data, error } = await withTimeout(
          supabase
            .from('credits')
            .select('balance')
            .eq('institution_id', institutionId)
            .maybeSingle(),
          15000,
          'Load credit balance'
        );

        if (error && error.code !== 'PGRST116') throw error;
        setCreditBalance(data?.balance || 0);
      } catch (error) {
        console.error('Error loading credit balance:', error);
      } finally {
        setLoadingBalance(false);
      }
    };

    const checkCredits = async (amount: number): Promise<boolean> => {
      if (!institutionId) return false;
      try {
        const { data, error } = await withTimeout(
          supabase
            .from('credits')
            .select('balance')
            .eq('institution_id', institutionId)
            .maybeSingle(),
          15000,
          'Check credits'
        );

        if (error) throw error;
        const balance = data?.balance || 0;
        setCreditBalance(balance);

        if (balance < amount) {
          showMessage(
            'error',
            `❌ Insufficient credits. You need ${amount} credit(s). Institution balance: ${balance}`
          );
          return false;
        }
        return true;
      } catch (error) {
        console.error('Error checking credits:', error);
        return false;
      }
    };

    const deductCredits = async (
      amount: number,
      description: string
    ): Promise<boolean> => {
      if (!institutionId || !user?.id) return false;

      try {
        const { data: creditData, error: fetchError } = await withTimeout(
          supabase
            .from('credits')
            .select('balance, lifetime_used')
            .eq('institution_id', institutionId)
            .maybeSingle(),
          15000,
          'Fetch credit record'
        );

        if (fetchError) throw fetchError;
        if (!creditData) {
          showMessage('error', 'No credit record found for your institution.');
          return false;
        }

        if (creditData.balance < amount) {
          showMessage(
            'error',
            `❌ Insufficient credits. Need ${amount}. Balance: ${creditData.balance}`
          );
          return false;
        }

        const newBalance = creditData.balance - amount;
        const newLifetimeUsed = (creditData.lifetime_used || 0) + amount;

        const { error: updateError } = await withTimeout(
          supabase
            .from('credits')
            .update({
              balance: newBalance,
              lifetime_used: newLifetimeUsed,
              updated_at: new Date().toISOString(),
            })
            .eq('institution_id', institutionId),
          15000,
          'Update credit balance'
        );

        if (updateError) throw updateError;

        await withTimeout(
          supabase.from('credit_transactions').insert({
            institution_id: institutionId,
            user_id: user.id,
            amount: -amount,
            balance_after: newBalance,
            type: 'usage',
            description,
          }),
          15000,
          'Log credit transaction'
        );

        setCreditBalance(newBalance);
        return true;
      } catch (error) {
        console.error('Error deducting credits:', error);
        showMessage('error', 'Failed to deduct credits.');
        return false;
      }
    };

    useImperativeHandle(ref, () => ({
      deductCredits,
      checkCredits,
      refreshCreditBalance: loadCreditBalance,
      refreshNotes: loadNotes,
    }));

    // ============================================
    // LOAD NOTES — wrapped with withTimeout
    // ============================================
    const loadNotes = async () => {
      if (!user?.id) return;
      setLoading(true);
      try {
        const { data, error } = await withTimeout(
          supabase
            .from('lesson_notes')
            .select('*')
            .eq('created_by', user.id)
            .order('created_at', { ascending: false }),
          15000,
          'Load lesson notes'
        );

        if (error) throw error;

        const filtered = (data || []).filter((item: any) => {
          if (isLessonNote) {
            return (
              item.title?.includes('Lesson Note') ||
              !item.title?.includes('Lesson Plan')
            );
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
      if (institutionId) {
        loadCreditBalance();
      }
    }, [user?.id, type, institutionId]);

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
        const { error } = await withTimeout(
          supabase.from('lesson_notes').delete().eq('id', id),
          15000,
          'Delete note'
        );
        if (error) throw error;
        showMessage('success', `${typeLabel} deleted successfully`);
        await loadNotes();
      } catch (error: any) {
        showMessage('error', `Failed to delete: ${error.message}`);
      }
    };

    const handleTogglePublish = async (note: LessonNote) => {
      try {
        const { error } = await withTimeout(
          supabase
            .from('lesson_notes')
            .update({ is_published: !note.is_published })
            .eq('id', note.id),
          15000,
          'Toggle publish state'
        );
        if (error) throw error;
        showMessage(
          'success',
          `${typeLabel} ${note.is_published ? 'unpublished' : 'published'} successfully`
        );
        await loadNotes();
      } catch (error: any) {
        showMessage('error', `Failed to update: ${error.message}`);
      }
    };

    // ============================================
    // PDF EXPORT (WITH TABLES)
    // ============================================
    const handleExportPDF = async (note: LessonNote) => {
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

        const addText = (
          text: string,
          size: number,
          style: 'normal' | 'bold' | 'italic' = 'normal',
          align: 'left' | 'center' = 'left'
        ) => {
          if (!text || text.trim() === '') return;
          const lines = pdf.splitTextToSize(text, maxWidth);
          const lineHeight = size * 0.45 + 1.5;
          const totalHeight = lines.length * lineHeight;

          if (y + totalHeight > pageHeight - margin) {
            pdf.addPage();
            y = margin;
          }

          pdf.setFontSize(size);
          pdf.setFont(
            'times',
            style === 'bold' ? 'bold' : style === 'italic' ? 'italic' : 'normal'
          );

          if (align === 'center') {
            pdf.text(lines, pageWidth / 2, y, { align: 'center' });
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

        const addTable = (rows: string[][]) => {
          if (!rows || rows.length === 0) return;

          const numCols = rows[0].length;
          const cellPadding = 2;
          const fontSize = 9;
          const lineHeight = fontSize * 0.45 + 2;
          const colWidth = maxWidth / numCols;

          const getRowHeight = (row: string[]): number => {
            let maxLines = 1;
            row.forEach((cell) => {
              const lines = pdf.splitTextToSize(
                cell || '',
                colWidth - cellPadding * 2
              );
              maxLines = Math.max(maxLines, lines.length);
            });
            return maxLines * lineHeight + cellPadding * 2;
          };

          const tableHeight = rows.reduce(
            (sum, row) => sum + getRowHeight(row),
            0
          );
          if (y + tableHeight > pageHeight - margin) {
            pdf.addPage();
            y = margin;
          }

          const headerHeight = getRowHeight(rows[0]);
          pdf.setFillColor(26, 54, 93);
          pdf.rect(margin, y, maxWidth, headerHeight, 'F');

          pdf.setTextColor(255, 255, 255);
          pdf.setFontSize(fontSize);
          pdf.setFont('times', 'bold');

          rows[0].forEach((cell, i) => {
            const x = margin + i * colWidth + cellPadding;
            const lines = pdf.splitTextToSize(
              cell || '',
              colWidth - cellPadding * 2
            );
            pdf.text(lines, x, y + cellPadding + fontSize * 0.35);
          });
          y += headerHeight;

          pdf.setTextColor(0, 0, 0);
          pdf.setFont('times', 'normal');

          for (let r = 1; r < rows.length; r++) {
            const rowHeight = getRowHeight(rows[r]);

            if (y + rowHeight > pageHeight - margin) {
              pdf.addPage();
              y = margin;
            }

            if (r % 2 === 0) {
              pdf.setFillColor(248, 250, 252);
              pdf.rect(margin, y, maxWidth, rowHeight, 'F');
            }

            pdf.setDrawColor(200, 200, 200);
            pdf.setLineWidth(0.3);
            pdf.rect(margin, y, maxWidth, rowHeight);

            rows[r].forEach((cell, i) => {
              const x = margin + i * colWidth + cellPadding;
              const lines = pdf.splitTextToSize(
                cell || '',
                colWidth - cellPadding * 2
              );
              pdf.text(lines, x, y + cellPadding + fontSize * 0.35);
            });

            for (let i = 1; i < numCols; i++) {
              const x = margin + i * colWidth;
              pdf.line(x, y, x, y + rowHeight);
            }

            y += rowHeight;
          }

          y += 5;
        };

        const cleanTitle = note.title.replace(/\*\*/g, '').replace(/\*/g, '');
        addText(cleanTitle, 18, 'bold', 'center');
        y += 3;

        const metaText = `Topic: ${note.topic || 'General'}  |  Duration: ${
          note.duration_minutes || 45
        } minutes`;
        addText(metaText, 10, 'normal', 'center');
        y += 3;

        addSeparator();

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
                const indent = 8;
                const lines = pdf.splitTextToSize(
                  `• ${cleanLi}`,
                  maxWidth - indent
                );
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
          } else if (item.type === 'table' && item.rows) {
            addTable(item.rows);
          }
        }

        y += 4;
        if (y + 20 > pageHeight - margin) {
          pdf.addPage();
          y = margin;
        }
        addSeparator();
        addText(
          `Generated by JustCBT • ${new Date().toLocaleDateString()}`,
          8,
          'normal',
          'center'
        );

        const fileName =
          note.title.replace(/[^a-zA-Z0-9]/g, '_') || 'lesson-note';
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
    // DOCX EXPORT (WITH TABLES)
    // ============================================
    const handleExportDOCX = async (note: LessonNote) => {
      if (exporting) return;
      setExporting(true);
      showMessage('info', '📝 Generating DOCX...');

      try {
        const children: (Paragraph | Table)[] = [];

        const addParagraph = (
          text: string,
          bold: boolean = false,
          italic: boolean = false,
          size: number = 22,
          alignment: AlignmentType = AlignmentType.LEFT
        ) => {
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
                  size,
                  bold,
                  italic,
                  font: 'Times New Roman',
                }),
              ],
              alignment,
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
          const size =
            level === 1 ? 28 : level === 2 ? 24 : level === 3 ? 20 : 18;
          children.push(
            new Paragraph({
              children: [
                new TextRun({
                  text: cleanText,
                  size,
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

        const addTable = (rows: string[][]) => {
          if (!rows || rows.length === 0) return;

          const numCols = rows[0].length;

          const tableRows = rows.map((row, rowIndex) => {
            const isHeader = rowIndex === 0;

            return new TableRow({
              tableHeader: isHeader,
              children: row.map(
                (cell) =>
                  new TableCell({
                    width: {
                      size: Math.floor(100 / numCols),
                      type: WidthType.PERCENTAGE,
                    },
                    shading: isHeader
                      ? {
                          type: ShadingType.CLEAR,
                          color: 'auto',
                          fill: '1a365d',
                        }
                      : rowIndex % 2 === 0
                      ? {
                          type: ShadingType.CLEAR,
                          color: 'auto',
                          fill: 'f8fafc',
                        }
                      : undefined,
                    children: [
                      new Paragraph({
                        children: [
                          new TextRun({
                            text: cell || '',
                            size: 20,
                            bold: isHeader,
                            color: isHeader ? 'ffffff' : '000000',
                            font: 'Times New Roman',
                          }),
                        ],
                        spacing: { before: 50, after: 50 },
                      }),
                    ],
                    borders: {
                      top: {
                        style: BorderStyle.SINGLE,
                        size: 4,
                        color: 'd0d0d0',
                      },
                      bottom: {
                        style: BorderStyle.SINGLE,
                        size: 4,
                        color: 'd0d0d0',
                      },
                      left: {
                        style: BorderStyle.SINGLE,
                        size: 4,
                        color: 'd0d0d0',
                      },
                      right: {
                        style: BorderStyle.SINGLE,
                        size: 4,
                        color: 'd0d0d0',
                      },
                    },
                  })
              ),
            });
          });

          children.push(
            new Table({
              rows: tableRows,
              width: { size: 100, type: WidthType.PERCENTAGE },
              borders: {
                top: {
                  style: BorderStyle.SINGLE,
                  size: 4,
                  color: 'd0d0d0',
                },
                bottom: {
                  style: BorderStyle.SINGLE,
                  size: 4,
                  color: 'd0d0d0',
                },
                left: {
                  style: BorderStyle.SINGLE,
                  size: 4,
                  color: 'd0d0d0',
                },
                right: {
                  style: BorderStyle.SINGLE,
                  size: 4,
                  color: 'd0d0d0',
                },
                insideHorizontal: {
                  style: BorderStyle.SINGLE,
                  size: 4,
                  color: 'd0d0d0',
                },
                insideVertical: {
                  style: BorderStyle.SINGLE,
                  size: 4,
                  color: 'd0d0d0',
                },
              },
            })
          );

          children.push(
            new Paragraph({
              children: [new TextRun({ text: '', size: 20 })],
              spacing: { before: 100, after: 200 },
            })
          );
        };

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

        children.push(
          new Paragraph({
            children: [
              new TextRun({
                text: `Topic: ${note.topic || 'General'}  |  Duration: ${
                  note.duration_minutes || 45
                } minutes`,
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
          } else if (item.type === 'table' && item.rows) {
            addTable(item.rows);
          }
        }

        addHR();
        children.push(
          new Paragraph({
            children: [
              new TextRun({
                text: `Generated by JustCBT • ${new Date().toLocaleDateString()}`,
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
          sections: [
            {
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
            },
          ],
        });

        const blob = await Packer.toBlob(doc);
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `${
          note.title.replace(/[^a-zA-Z0-9]/g, '_') || 'lesson-note'
        }.docx`;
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

    // ============================================
    // SAVE NOTE — wrapped with withTimeout
    // ============================================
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
        const { error } = await withTimeout(
          supabase.from('lesson_notes').insert(insertData),
          15000,
          'Save lesson note'
        );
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
        {/* Credit Badge */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            marginBottom: '12px',
          }}
        >
          <span
            style={{
              padding: '8px 16px',
              background: 'linear-gradient(135deg, #fef3c7, #fde68a)',
              color: '#92400e',
              borderRadius: '999px',
              fontWeight: 800,
              fontSize: '0.9rem',
              boxShadow: '0 4px 10px rgba(245, 158, 11, 0.15)',
            }}
          >
            🪙 {loadingBalance ? '...' : creditBalance.toFixed(2)} AI Credits
          </span>
        </div>

        <div className="ln-header">
          <h2>{title}</h2>
          <div className="ln-actions">
            <span className="ln-count">
              {notes.length} {typeLabel}s
            </span>
            <button
              className="btn-primary"
              onClick={() => setShowCreateModal(true)}
            >
              {typeLabel}
            </button>
          </div>
        </div>

        {message && (
          <div className={`alert alert-${message.type}`}>
            {message.text}
            <button
              className="alert-close"
              onClick={() => setMessage(null)}
            >
              ✕
            </button>
          </div>
        )}

        {loading ? (
          <div className="loading-spinner">
            <div className="spinner"></div>
          </div>
        ) : notes.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">{icon}</div>
            <p>
              No {typeLabel}s yet. Generate one using the AI tool or create
              manually!
            </p>
          </div>
        ) : (
          <div className="notes-grid">
            {notes.map((note) => (
              <div key={note.id} className="note-card">
                <div className="note-header">
                  <h3>{note.title}</h3>
                  <span
                    className={`note-status ${
                      note.is_published ? 'published' : 'draft'
                    }`}
                  >
                    {note.is_published ? '✅ Published' : '📝 Draft'}
                  </span>
                </div>
                <p className="note-topic">
                  <strong>Topic:</strong> {note.topic || 'General'}
                </p>
                {note.duration_minutes && (
                  <p className="note-duration">
                    <strong>Duration:</strong> {note.duration_minutes} min
                  </p>
                )}
                {note.ai_generated && (
                  <span className="badge badge-info">🤖 AI Generated</span>
                )}
                <div className="note-actions">
                  <button
                    className="btn-sm btn-primary"
                    onClick={() => handleViewNote(note)}
                  >
                    👁️ View
                  </button>
                  <button
                    className="btn-sm btn-secondary"
                    onClick={() => handleTogglePublish(note)}
                  >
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
                  <button
                    className="btn-sm btn-danger"
                    onClick={() => handleDeleteNote(note.id)}
                  >
                    🗑️
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* View Modal */}
        {showViewModal && selectedNote && (
          <div
            className="modal-overlay"
            onClick={() => setShowViewModal(false)}
          >
            <div
              className="modal-content view-modal"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-header">
                <h3>{selectedNote.title}</h3>
                <button
                  className="modal-close"
                  onClick={() => setShowViewModal(false)}
                >
                  ✕
                </button>
              </div>
              <div className="modal-body">
                <div className="view-meta">
                  <span>
                    <strong>Topic:</strong> {selectedNote.topic || 'General'}
                  </span>
                  {selectedNote.duration_minutes && (
                    <span>
                      <strong>Duration:</strong>{' '}
                      {selectedNote.duration_minutes} min
                    </span>
                  )}
                  <span>
                    <strong>Status:</strong>{' '}
                    {selectedNote.is_published ? 'Published' : 'Draft'}
                  </span>
                  {selectedNote.ai_generated && (
                    <span className="badge badge-info">🤖 AI Generated</span>
                  )}
                </div>
                <div className="view-content" ref={contentRef}>
                  <MarkdownRenderer content={selectedNote.content} />
                </div>
              </div>
              <div className="modal-footer">
                <button
                  className="btn-secondary"
                  onClick={() => setShowViewModal(false)}
                >
                  Close
                </button>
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
          <div
            className="modal-overlay"
            onClick={() => setShowCreateModal(false)}
          >
            <div
              className="modal-content"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-header">
                <h3>📝 Create New {typeLabel}</h3>
                <button
                  className="modal-close"
                  onClick={() => setShowCreateModal(false)}
                >
                  ✕
                </button>
              </div>
              <div className="modal-body">
                <div className="form-group">
                  <label>Title *</label>
                  <input
                    type="text"
                    value={formData.title}
                    onChange={(e) =>
                      setFormData({ ...formData, title: e.target.value })
                    }
                    placeholder={`e.g., Introduction to Algebra (${typeLabel})`}
                  />
                </div>
                <div className="form-group">
                  <label>Topic</label>
                  <input
                    type="text"
                    value={formData.topic}
                    onChange={(e) =>
                      setFormData({ ...formData, topic: e.target.value })
                    }
                    placeholder="e.g., Solving Linear Equations"
                  />
                </div>
                <div className="form-group">
                  <label>Duration (minutes)</label>
                  <input
                    type="number"
                    value={formData.duration}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        duration: parseInt(e.target.value) || 45,
                      })
                    }
                    min="15"
                    max="120"
                  />
                </div>
                <div className="form-group">
                  <label>Content *</label>
                  <textarea
                    value={formData.content}
                    onChange={(e) =>
                      setFormData({ ...formData, content: e.target.value })
                    }
                    rows={10}
                    placeholder={`Write your ${typeLabel} content here...`}
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button
                  className="btn-secondary"
                  onClick={() => setShowCreateModal(false)}
                >
                  Cancel
                </button>
                <button className="btn-primary" onClick={handleSaveNote}>
                  Save {typeLabel}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }
);

LessonNoteManager.displayName = 'LessonNoteManager';