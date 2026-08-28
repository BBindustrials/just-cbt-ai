/* eslint-disable @typescript-eslint/no-explicit-any */
import { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import './FormPage.css';

interface FormPageProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  onSave?: () => void;
  onSaveLabel?: string;
  saveLoading?: boolean;
  cancelLabel?: string;
  showCancel?: boolean;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | 'full';
  backPath?: string;
}

export const FormPage = ({
  title,
  subtitle,
  children,
  onSave,
  onSaveLabel = 'Save',
  saveLoading = false,
  cancelLabel = 'Cancel',
  showCancel = true,
  maxWidth = 'lg',
  backPath = -1 as any,
}: FormPageProps) => {
  const navigate = useNavigate();

  const handleBack = () => {
    if (typeof backPath === 'string') {
      navigate(backPath);
    } else {
      navigate(-1);
    }
  };

  const maxWidthClass = {
    sm: 'form-page-sm',
    md: 'form-page-md',
    lg: 'form-page-lg',
    xl: 'form-page-xl',
    full: 'form-page-full',
  }[maxWidth];

  return (
    <div className="form-page">
      <div className={`form-page-container ${maxWidthClass}`}>
        <div className="form-page-header">
          <div>
            <h1>{title}</h1>
            {subtitle && <p className="form-page-subtitle">{subtitle}</p>}
          </div>
          <button className="form-page-close" onClick={handleBack} title="Close">
            ✕
          </button>
        </div>

        <div className="form-page-body">
          {children}
        </div>

        <div className="form-page-footer">
          {showCancel && (
            <button 
              type="button" 
              className="btn-secondary" 
              onClick={handleBack}
              disabled={saveLoading}
            >
              {cancelLabel}
            </button>
          )}
          {onSave && (
            <button 
              type="button" 
              className="btn-primary" 
              onClick={onSave}
              disabled={saveLoading}
            >
              {saveLoading ? 'Saving...' : onSaveLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default FormPage;