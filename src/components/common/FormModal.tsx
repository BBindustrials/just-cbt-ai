/* eslint-disable @typescript-eslint/no-explicit-any */
import { ReactNode } from 'react';
import { Modal } from './Modal';

interface FormModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  onSave?: () => void;
  onSaveLabel?: string;
  saveLoading?: boolean;
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'full';
  cancelLabel?: string;
  showCancel?: boolean;
}

export const FormModal = ({
  isOpen,
  onClose,
  title,
  children,
  onSave,
  onSaveLabel = 'Save',
  saveLoading = false,
  size = 'md',
  cancelLabel = 'Cancel',
  showCancel = true,
}: FormModalProps) => {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      size={size}
      footer={
        <>
          {showCancel && (
            <button 
              type="button" 
              className="btn-secondary" 
              onClick={onClose}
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
        </>
      }
    >
      {children}
    </Modal>
  );
};

export default FormModal;