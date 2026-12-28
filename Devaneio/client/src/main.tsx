import { MotionConfig } from 'motion/react';
import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/grenze-gotisch';
import '@fontsource/grenze/400.css';
import '@fontsource/grenze/600.css';
import './shared/base.css';

// Cada aparelho baixa só o seu lado.
const isPhone = location.pathname.replace(/\/$/, '') === '/jogar';
const App = isPhone
  ? lazy(() => import('./phone/PhoneApp').then(module => ({ default: module.PhoneApp })))
  : lazy(() => import('./screen/ScreenApp').then(module => ({ default: module.ScreenApp })));

document.documentElement.className = isPhone ? 'is-phone' : 'is-screen';
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user">
      <Suspense>
        <App />
      </Suspense>
    </MotionConfig>
  </StrictMode>,
);
