export type TemplateLayout = 'standard' | 'two-column' | 'condensed';
export type WatermarkType = 'none' | 'logo' | 'name';

export interface PaperTemplate {
  id: string;
  name: string;
  description: string;
  layout: TemplateLayout;
  showHeader: boolean;
  showInstructionsHeader: boolean;
  showLogo: boolean;
  showAddress: boolean;
  watermark: WatermarkType;
  fontFamily: 'serif' | 'sans-serif';
}

// ✅ FIXED: Matches the data coming from your TeacherDashboard
export interface SchoolBranding {
  schoolName: string;
  address: string;
  logoUrl: string | null;
  motto?: string;
  phone?: string;
  email?: string;
}

export const PREBUILT_TEMPLATES: PaperTemplate[] = [
  {
    id: 'tpl-1',
    name: 'Standard Header',
    description: 'Logo, address, and details in header. Single column.',
    layout: 'standard',
    showHeader: true,
    showInstructionsHeader: true,
    showLogo: true,
    showAddress: true,
    watermark: 'none',
    fontFamily: 'serif',
  },
  {
    id: 'tpl-2',
    name: 'Title Page Style',
    description: 'Detailed header section before questions.',
    layout: 'condensed',
    showHeader: true,
    showInstructionsHeader: false,
    showLogo: true,
    showAddress: true,
    watermark: 'none',
    fontFamily: 'serif',
  },
  {
    id: 'tpl-3',
    name: 'Two-Column',
    description: 'Saves paper by using 2 columns.',
    layout: 'two-column',
    showHeader: true,
    showInstructionsHeader: true,
    showLogo: true,
    showAddress: true,
    watermark: 'none',
    fontFamily: 'serif',
  }
];