import '@/lib/sentry';
import { lazy, Suspense } from 'react';
import { HashRouter, Routes, Route } from 'react-router-dom';
import { ActionsProvider } from '@/context/ActionsContext';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { ErrorBusProvider } from '@/components/ErrorBus';
import { Layout } from '@/components/Layout';
import DashboardOverview from '@/pages/DashboardOverview';
import AdminPage from '@/pages/AdminPage';
import UnternehmensStammdatenPage from '@/pages/UnternehmensStammdatenPage';
import B2bAnfragePage from '@/pages/B2bAnfragePage';
import MassageTerminePage from '@/pages/MassageTerminePage';
import MitarbeiterBuchungPage from '@/pages/MitarbeiterBuchungPage';
import PublicFormUnternehmensStammdaten from '@/pages/public/PublicForm_UnternehmensStammdaten';
import PublicFormB2bAnfrage from '@/pages/public/PublicForm_B2bAnfrage';
import PublicFormMassageTermine from '@/pages/public/PublicForm_MassageTermine';
import PublicFormMitarbeiterBuchung from '@/pages/public/PublicForm_MitarbeiterBuchung';
// <public:imports>
// </public:imports>
// <custom:imports>
const B2bOnboardingPage = lazy(() => import('@/pages/intents/B2bOnboardingPage'));
const TermindurchfuehrungPage = lazy(() => import('@/pages/intents/TermindurchfuehrungPage'));
// </custom:imports>

export default function App() {
  return (
    <ErrorBoundary>
      <ErrorBusProvider>
        <HashRouter>
          <ActionsProvider>
            <Routes>
              <Route path="public/6a21e7a2aada58753a2f489c" element={<PublicFormUnternehmensStammdaten />} />
              <Route path="public/6a21e7aaaf90ef0c932dd877" element={<PublicFormB2bAnfrage />} />
              <Route path="public/6a21e7ab62b2a033241a98e5" element={<PublicFormMassageTermine />} />
              <Route path="public/6a21e7ac07b8b4064ff0aaee" element={<PublicFormMitarbeiterBuchung />} />
              {/* <public:routes> */}
              {/* </public:routes> */}
              <Route element={<Layout />}>
                <Route index element={<DashboardOverview />} />
                <Route path="unternehmens-stammdaten" element={<UnternehmensStammdatenPage />} />
                <Route path="b2b-anfrage" element={<B2bAnfragePage />} />
                <Route path="massage-termine" element={<MassageTerminePage />} />
                <Route path="mitarbeiter-buchung" element={<MitarbeiterBuchungPage />} />
                <Route path="admin" element={<AdminPage />} />
                {/* <custom:routes> */}
                <Route path="intents/b2b-onboarding" element={<Suspense fallback={null}><B2bOnboardingPage /></Suspense>} />
                <Route path="intents/termindurchfuehrung" element={<Suspense fallback={null}><TermindurchfuehrungPage /></Suspense>} />
                {/* </custom:routes> */}
              </Route>
            </Routes>
          </ActionsProvider>
        </HashRouter>
      </ErrorBusProvider>
    </ErrorBoundary>
  );
}
