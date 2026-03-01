import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Landing from './pages/Landing';
import Dashboard from './pages/Dashboard';
import ManajemenSiswa from './pages/ManajemenSiswa';
import ManajemenGuru from './pages/ManajemenGuru';
import ManajemenMapel from './pages/ManajemenMapel';
import ManajemenKelas from './pages/ManajemenKelas';
import InputNilai from './pages/InputNilai';
import InputAbsensi from './pages/InputAbsensi';
import AbsensiMapel from './pages/AbsensiMapel';
import Raport from './pages/Raport';
import DashboardLayout from './layouts/DashboardLayout';

// Protected Route Component
const ProtectedRoute = ({ children, allowedRoles }) => {
  const { isAuthenticated, user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-blue-500 border-t-transparent"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
};

function App() {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          {/* Public Route */}
          <Route path="/" element={<Landing />} />

          {/* Protected Routes */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <DashboardLayout>
                  <Dashboard />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/siswa"
            element={
              <ProtectedRoute>
                <DashboardLayout>
                  <ManajemenSiswa />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/guru"
            element={
              <ProtectedRoute allowedRoles={['sekretaris', 'kepala_sekolah']}>
                <DashboardLayout>
                  <ManajemenGuru />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/mapel"
            element={
              <ProtectedRoute allowedRoles={['sekretaris', 'kepala_sekolah']}>
                <DashboardLayout>
                  <ManajemenMapel />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/kelas"
            element={
              <ProtectedRoute allowedRoles={['sekretaris', 'kepala_sekolah']}>
                <DashboardLayout>
                  <ManajemenKelas />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/nilai"
            element={
              <ProtectedRoute>
                <DashboardLayout>
                  <InputNilai />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/absensi"
            element={
              <ProtectedRoute>
                <DashboardLayout>
                  <InputAbsensi />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/absensi-mapel"
            element={
              <ProtectedRoute>
                <DashboardLayout>
                  <AbsensiMapel />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />

          <Route
            path="/raport"
            element={
              <ProtectedRoute>
                <DashboardLayout>
                  <Raport />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Router>
    </AuthProvider>
  );
}

export default App;