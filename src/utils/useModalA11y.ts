import { useEffect } from 'react';

export function useModalA11y(isOpen: boolean, onClose?: () => void): void {
  useEffect(() => {
    if (!isOpen || typeof document === 'undefined') return;

    const previousFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const currentLocks = Number(document.body.dataset.modalLockCount || '0');
    const nextLocks = currentLocks + 1;
    document.body.dataset.modalLockCount = String(nextLocks);
    if (currentLocks === 0) {
      document.body.dataset.prevOverflow = document.body.style.overflow || '';
      document.body.style.overflow = 'hidden';
    }

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && onClose) {
        onClose();
      }
    };
    if (onClose) {
      window.addEventListener('keydown', handleKey);
    }

    return () => {
      if (onClose) {
        window.removeEventListener('keydown', handleKey);
      }

      const activeLocks = Math.max(
        0,
        Number(document.body.dataset.modalLockCount || '1') - 1
      );
      document.body.dataset.modalLockCount = String(activeLocks);
      if (activeLocks === 0) {
        document.body.style.overflow = document.body.dataset.prevOverflow || '';
        delete document.body.dataset.prevOverflow;
        delete document.body.dataset.modalLockCount;
      }

      if (previousFocused && document.contains(previousFocused)) {
        previousFocused.focus();
      }
    };
  }, [isOpen, onClose]);
}
