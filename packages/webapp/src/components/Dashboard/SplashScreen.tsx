import { Button, NonIdealState } from '@blueprintjs/core';
import { AppLoading } from '../Loading';
import '@/style/components/AppBootError.scss';

/**
 * Shows the startup screen while a loading step of the app is pending.
 */
export function SplashScreen() {
  return <AppLoading />;
}

/**
 * Restarts the app so the browser can fetch fresh assets and data.
 */
function reloadApp() {
  window.location.reload();
}

/**
 * Offers recovery even when the translation bundle itself failed to load.
 */
export function AppBootError() {
  const isArabic = document.documentElement.lang === 'ar';
  return (
    <div className="app-boot-error" role="alert">
      <NonIdealState
        title={
          isArabic ? 'تعذر تحميل SimrikBooks' : 'SimrikBooks couldn’t load'
        }
        action={
          <Button intent="primary" onClick={reloadApp}>
            {isArabic ? 'إعادة المحاولة' : 'Try again'}
          </Button>
        }
      />
    </div>
  );
}
