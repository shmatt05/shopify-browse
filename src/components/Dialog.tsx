import { useEffect, useRef, type ReactNode } from 'react';
import { Icon } from './Icon';

/** A modal built on the browser's own dialog, which handles focus and Escape. */
export function Dialog({ label, className, onClose, children }: { label: string; className: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref} className={`dialog ${className}`} aria-label={label}
      onCancel={(e) => { if (e.target === ref.current) { e.preventDefault(); onClose(); } }}
      onMouseDown={(e) => { if (e.target === ref.current) onClose(); }}
    >
      <div className="dialog-body">
        <button type="button" className="icon-button dialog-close" aria-label="Close" onClick={onClose}><Icon name="close" /></button>
        {children}
      </div>
    </dialog>
  );
}
