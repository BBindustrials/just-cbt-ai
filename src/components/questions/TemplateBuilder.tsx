import React from 'react';
import { PaperTemplate, WatermarkType } from '../../types/paperTemplates';

interface TemplateBuilderProps {
  template: PaperTemplate;
  onChange: (updated: PaperTemplate) => void;
}

export const TemplateBuilder: React.FC<TemplateBuilderProps> = ({ template, onChange }) => {
  const update = (field: keyof PaperTemplate, value: any) => {
    onChange({ ...template, [field]: value });
  };

  return (
    <div className="template-builder">
      <div className="form-group">
        <label>Template Name</label>
        <input
          type="text"
          value={template.name}
          onChange={(e) => update('name', e.target.value)}
        />
      </div>

      <div className="form-group">
        <label>Layout</label>
        <select value={template.layout} onChange={(e) => update('layout', e.target.value)}>
          <option value="standard">Standard (Single Column)</option>
          <option value="condensed">Title Page Style</option>
          <option value="two-column">Two Columns (Saves Space)</option>
        </select>
      </div>

      <div className="form-group">
        <label>Font Family</label>
        <select value={template.fontFamily} onChange={(e) => update('fontFamily', e.target.value)}>
          <option value="serif">Serif (Traditional)</option>
          <option value="sans-serif">Sans-Serif (Modern)</option>
        </select>
      </div>

      <div className="form-group checkbox-group">
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={template.showLogo}
            onChange={(e) => update('showLogo', e.target.checked)}
          />
          <span>Show School Logo</span>
        </label>
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={template.showAddress}
            onChange={(e) => update('showAddress', e.target.checked)}
          />
          <span>Show School Address</span>
        </label>
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={template.showInstructionsHeader}
            onChange={(e) => update('showInstructionsHeader', e.target.checked)}
          />
          <span>Box Instructions in Header</span>
        </label>
      </div>

      <div className="form-group">
        <label>Watermark</label>
        <select value={template.watermark} onChange={(e) => update('watermark', e.target.value as WatermarkType)}>
          <option value="none">None</option>
          <option value="name">School Name</option>
          <option value="logo">School Logo</option>
        </select>
      </div>
    </div>
  );
};