import { LandingPage } from '@/components/landing/LandingPage';

// Statically pre-rendered at build time and served directly from Azure Static Web Apps Global Edge CDN (<50ms TTFB)!
export default function HomePage() {
  return <LandingPage isAuthenticated={false} verifiedFeedback={[]} />;
}
