import { Component, Suspense, lazy } from 'react';
import { Route, Routes } from 'react-router-dom';
import PatientLayout from './components/PatientLayout';
import ProtectedRoute from './components/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import BookAppointmentPage from './pages/BookAppointmentPage';
import MyAppointmentsPage from './pages/MyAppointmentsPage';
import PatientDashboard from './pages/PatientDashboard';
import FindDoctorsPage from './pages/FindDoctorsPage';
import PatientProfilePage from './pages/PatientProfilePage';

const DoctorPanel = lazy(() => import('./pages/DoctorPanel'));
const AdminPanel = lazy(() => import('./pages/AdminPanel'));

class RouteErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || 'Unexpected render error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="alert alert--error">
          Page failed to render: {this.state.message}
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <>
      <header className="brand-header">
        <span className="brand-header__title">MediSlot</span>
      </header>
      <main className="main-content">
        <RouteErrorBoundary>
          <Suspense fallback={<p className="loading-text">Loading doctor tools…</p>}>
            <Routes>
              <Route path="/" element={<LoginPage />} />
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute requiredRole="patient">
                    <PatientLayout>
                      <PatientDashboard />
                    </PatientLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/book"
                element={
                  <ProtectedRoute>
                    <PatientLayout>
                      <BookAppointmentPage />
                    </PatientLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/my-appointments"
                element={
                  <ProtectedRoute>
                    <PatientLayout>
                      <MyAppointmentsPage />
                    </PatientLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/doctors"
                element={
                  <ProtectedRoute requiredRole="patient">
                    <PatientLayout>
                      <FindDoctorsPage />
                    </PatientLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/profile"
                element={
                  <ProtectedRoute requiredRole="patient">
                    <PatientLayout>
                      <PatientProfilePage />
                    </PatientLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/doctor"
                element={
                  <ProtectedRoute requiredRole="doctor">
                    <DoctorPanel />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute requiredRole="admin">
                    <AdminPanel />
                  </ProtectedRoute>
                }
              />
            </Routes>
          </Suspense>
        </RouteErrorBoundary>
      </main>
    </>
  );
}
