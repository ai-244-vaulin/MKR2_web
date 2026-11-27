import { useEffect } from 'react';
import { VARIANT_CONFIG } from '../config/apiConfig';

export function useDocumentTitle(sectionTitle: string): void {
  useEffect(() => {
    const previousTitle = document.title;
    document.title = sectionTitle
      ? `${sectionTitle} — ${VARIANT_CONFIG.systemTitle}`
      : VARIANT_CONFIG.systemTitle;

    return () => {
      document.title = previousTitle;
    };
  }, [sectionTitle]);
}
