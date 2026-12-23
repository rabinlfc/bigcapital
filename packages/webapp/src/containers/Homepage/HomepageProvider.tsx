import { createContext, useContext, useMemo } from 'react';
import type { ReactNode } from 'react';
import { useLocalStorage } from '@/hooks/utils/useLocalStorage';

interface HomepageVisibilityValue {
  showSensitiveData: boolean;
  setShowSensitiveData: (show: boolean) => void;
}

const HomepageVisibilityContext = createContext<HomepageVisibilityValue | null>(
  null,
);

export function HomepageProvider({ children }: { children: ReactNode }) {
  const [showSensitiveData, setShowSensitiveData] = useLocalStorage(
    'homepage.show_sensitive_data',
    true,
  );
  const visibilityValue = useMemo(
    () => ({ showSensitiveData, setShowSensitiveData }),
    [showSensitiveData, setShowSensitiveData],
  );

  return (
    <HomepageVisibilityContext.Provider value={visibilityValue}>
      {children}
    </HomepageVisibilityContext.Provider>
  );
}

export function useHomepageVisibility() {
  const context = useContext(HomepageVisibilityContext);
  if (!context) {
    throw new Error(
      'useHomepageVisibility must be used within HomepageProvider.',
    );
  }
  return context;
}
