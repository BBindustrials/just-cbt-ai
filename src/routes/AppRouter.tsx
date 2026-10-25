import { BrowserRouter, HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from '../contexts/AuthContext';
import { supabase } from '../services/supabase/supabaseClient';

// ============ IMPORT ALL PAGES ============
import LandingPage from '../pages/public/LandingPage';
import LoginPage from '../pages/public/LoginPage';
import ForgotPasswordPage from '../pages/public/ForgotPasswordPage';
import ResetPasswordPage from '../pages/public/ResetPasswordPage';
import { PlatformAdminDashboard } from '../pages/platform-admin/PlatformAdminDashboard';
import { AcceptInvitationPage } from '../pages/public/AcceptInvitationPage';
import { InstitutionAdminDashboard } from '../pages/institution-admin/InstitutionAdminDashboard';
import { TeacherDashboard } from '../pages/teacher/TeacherDashboard';
import { StudentLogin } from '../pages/student/StudentLogin';
import { StudentDashboard } from '../pages/student/StudentDashboard';
import { StudentExamPortal } from '../pages/student/StudentExamPortal';
import { StudentResultsView } from '../pages/student/StudentResultsView';
import { TeacherTheoryReview } from '../pages/teacher/TeacherTheoryReview';
import { StudentTheoryExamPortal } from '../pages/student/StudentTheoryExamPortal';
import { ResultTemplateConfig } from '../pages/institution-admin/ResultTemplateConfig';
import { ResultEntry } from '../pages/teacher/ResultEntry';
import { ResultReview } from '../pages/teacher/ResultReview';
import { ParentLogin } from '../pages/parent/ParentLogin';
import { ParentDashboard } from '../pages/parent/ParentDashboard';
import { CompileResults } from '../pages/institution-admin/CompileResults';
import { CreateInstitutionFormPage } from '../pages/platform-admin/forms/CreateInstitutionFormPage';
import { InstitutionFormPage } from '../pages/institution-admin/forms/InstitutionFormPage';
import { QuestionBankFormPage } from '../pages/teacher/QuestionBankFormPage';
import TermsOfService from '../pages/public/TermsOfService';
import PrivacyPolicy from '../pages/public/PrivacyPolicy';
import Compliance from '../pages/public/Compliance';
import BookDemo from '../pages/public/BookDemo';
import DemoSuccess from '../pages/public/DemoSuccess';

// Placeholder for future phase
const LecturerDashboard = () => <div>Lecturer Dashboard</div>;

// ============================================
// REUSABLE LOADING SPINNER
// ============================================
const LoadingSpinner = () => (
  <div style={{ 
    display: 'flex', 
    alignItems: 'center', 
    justifyContent: 'center', 
    minHeight: '100vh',
    background: '#f8fcff'
  }}>
    <div style={{ 
      width: '40px', 
      height: '40px', 
      border: '4px solid #e5e7eb',
      borderTop: '4px solid #0284c7',
      borderRadius: '50%',
      animation: 'spin 0.8s linear infinite'
    }}></div>
    <style>{`
      @keyframes spin {
        0% { transform: rotate(0deg); }
        100% { transform: rotate(360deg); }
      }
    `}</style>
  </div>
);

// ============================================
// 🔥 NEW: SMART REDIRECT (Auto-Login Magic)
// If the user is already logged in, skip the public pages
// ============================================
const SmartRedirect: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, userRole, loading, authReady } = useAuth();

  if (loading || !authReady) return <LoadingSpinner />;

  // If the user is logged in, redirect them to their correct dashboard
  if (user && userRole) {
    switch (userRole) {
      case 'platform_admin':
        return <Navigate to="/platform-admin" replace />;
      case 'institution_admin':
        return <Navigate to="/institution-admin" replace />;
      case 'teacher':
        return <Navigate to="/teacher" replace />;
      case 'lecturer':
        return <Navigate to="/lecturer" replace />;
      case 'student':
        return <Navigate to="/exam/dashboard" replace />;
      default:
        return <Navigate to="/platform-admin" replace />;
    }
  }

  // If not logged in, show the page normally
  return <>{children}</>;
};

// ============================================
// PROTECTED ROUTE (Role-Based)
// ============================================
const ProtectedRoute: React.FC<{ 
  children: React.ReactNode;
  allowedRoles?: string[];
}> = ({ children, allowedRoles }) => {
  const { user, loading, userRole, authReady } = useAuth();

  if (loading || !authReady) return <LoadingSpinner />;
  if (!user) return <Navigate to="/login" replace />;
  if (!allowedRoles || allowedRoles.length === 0) return <>{children}</>;

  const hasRequiredRole = userRole && allowedRoles.includes(userRole);
  if (!hasRequiredRole) return <Navigate to="/login" replace />;

  return <>{children}</>;
};

// ============================================
// STUDENT ROUTE
// ============================================
const StudentRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading, userRole } = useAuth();

  if (loading) return <LoadingSpinner />;

  if (!user) {
    return <Navigate to="/student/login" replace />;
  }

  if (userRole !== 'student') {
    supabase.auth.signOut();
    return <Navigate to="/student/login" replace />;
  }

  return <>{children}</>;
};

// ============================================
// PARENT ROUTE (Uses localStorage)
// ============================================
const ParentRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    const checkParentSession = () => {
      try {
        const stored = localStorage.getItem('parentSession');
        if (!stored) return false;
        
        const session = JSON.parse(stored);
        const loginTime = new Date(session.login_time);
        const now = new Date();
        const hoursDiff = (now.getTime() - loginTime.getTime()) / (1000 * 60 * 60);
        
        if (hoursDiff > 24) {
          localStorage.removeItem('parentSession');
          return false;
        }
        return true;
      } catch (e) {
        localStorage.removeItem('parentSession');
        return false;
      }
    };

    setIsAuthenticated(checkParentSession());
    setIsLoading(false);
  }, []);

  if (isLoading) return <LoadingSpinner />;
  if (!isAuthenticated) return <Navigate to="/parent/login" replace />;

  return <>{children}</>;
};

// ============================================
// MAIN APP ROUTER
// ============================================
export const AppRouter = () => {
  const isNativeApp = 
    window.location.protocol === 'capacitor:' || 
    window.location.protocol === 'tauri:' ||
    window.navigator.userAgent.includes('JustCBTApp');

  const Router = isNativeApp ? HashRouter : BrowserRouter;

  return (
    <Router>
      <AuthProvider>
        <Routes>
          {/* ============ PUBLIC ROUTES (Wrapped in SmartRedirect) ============ */}
          
          <Route path="/" element={
            <SmartRedirect><LandingPage /></SmartRedirect>
          } />
          
          <Route path="/login" element={
            <SmartRedirect><LoginPage /></SmartRedirect>
          } />
          
          <Route path="/student/login" element={
            <SmartRedirect><StudentLogin /></SmartRedirect>
          } />
          
          <Route path="/parent/login" element={
            <SmartRedirect><ParentLogin /></SmartRedirect>
          } />

          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/accept-invitation" element={<AcceptInvitationPage />} />
          <Route path="/terms-of-service" element={<TermsOfService />} />
          <Route path="/privacy-policy" element={<PrivacyPolicy />} />
          <Route path="/compliance" element={<Compliance />} />
          <Route path="/book-demo" element={<BookDemo />} />
          <Route path="/demo-success" element={<DemoSuccess />} />
          
          {/* ============ PARENT ROUTES ============ */}
          <Route path="/parent/dashboard" element={
            <ParentRoute><ParentDashboard /></ParentRoute>
          } />

          {/* ============ STUDENT ROUTES ============ */}
          <Route path="/exam/dashboard" element={<StudentRoute><StudentDashboard /></StudentRoute>} />
          <Route path="/exam/take/:examId" element={<StudentRoute><StudentExamPortal /></StudentRoute>} />
          <Route path="/exam/theory/:examId" element={<StudentRoute><StudentTheoryExamPortal /></StudentRoute>} />
          <Route path="/exam/results/:examId" element={<StudentRoute><StudentResultsView /></StudentRoute>} />
          
          {/* ============ PLATFORM ADMIN ROUTES ============ */}
          <Route path="/platform-admin" element={
            <ProtectedRoute allowedRoles={['platform_admin']}><PlatformAdminDashboard /></ProtectedRoute>
          } />
          <Route path="/platform-admin/institutions/create" element={
            <ProtectedRoute allowedRoles={['platform_admin']}><CreateInstitutionFormPage /></ProtectedRoute>
          } />
          
          {/* ============ INSTITUTION ADMIN ROUTES ============ */}
          <Route path="/institution-admin/result-templates" element={
            <ProtectedRoute allowedRoles={['institution_admin']}><ResultTemplateConfig /></ProtectedRoute>
          } />
          <Route path="/institution-admin/compile-results" element={
            <ProtectedRoute allowedRoles={['institution_admin']}><CompileResults /></ProtectedRoute>
          } />
          
          {/* Institution Forms */}
          <Route path="/institution-admin/forms/student" element={<ProtectedRoute allowedRoles={['institution_admin']}><InstitutionFormPage type="student" /></ProtectedRoute>} />
          <Route path="/institution-admin/forms/class" element={<ProtectedRoute allowedRoles={['institution_admin']}><InstitutionFormPage type="class" /></ProtectedRoute>} />
          <Route path="/institution-admin/forms/department" element={<ProtectedRoute allowedRoles={['institution_admin']}><InstitutionFormPage type="department" /></ProtectedRoute>} />
          <Route path="/institution-admin/forms/level" element={<ProtectedRoute allowedRoles={['institution_admin']}><InstitutionFormPage type="level" /></ProtectedRoute>} />
          <Route path="/institution-admin/forms/course" element={<ProtectedRoute allowedRoles={['institution_admin']}><InstitutionFormPage type="course" /></ProtectedRoute>} />
          <Route path="/institution-admin/forms/subject" element={<ProtectedRoute allowedRoles={['institution_admin']}><InstitutionFormPage type="subject" /></ProtectedRoute>} />
          <Route path="/institution-admin/forms/teacher" element={<ProtectedRoute allowedRoles={['institution_admin']}><InstitutionFormPage type="teacher" /></ProtectedRoute>} />
          <Route path="/institution-admin/forms/session" element={<ProtectedRoute allowedRoles={['institution_admin']}><InstitutionFormPage type="session" /></ProtectedRoute>} />
          
          {/* Institution Admin Dashboard (Wildcard MUST be last) */}
          <Route path="/institution-admin/*" element={
            <ProtectedRoute allowedRoles={['institution_admin']}><InstitutionAdminDashboard /></ProtectedRoute>
          } />
          
          {/* ============ TEACHER ROUTES ============ */}
          <Route path="/teacher/result-entry" element={<ProtectedRoute allowedRoles={['teacher']}><ResultEntry /></ProtectedRoute>} />
          <Route path="/teacher/result-review" element={<ProtectedRoute allowedRoles={['teacher']}><ResultReview /></ProtectedRoute>} />
          <Route path="/teacher/theory-review" element={<ProtectedRoute allowedRoles={['teacher']}><TeacherTheoryReview /></ProtectedRoute>} />
          <Route path="/teacher/question-bank-form/:type?" element={<ProtectedRoute allowedRoles={['teacher']}><QuestionBankFormPage /></ProtectedRoute>} />
          
          {/* Teacher Dashboard (Wildcard MUST be last) */}
          <Route path="/teacher/*" element={
            <ProtectedRoute allowedRoles={['teacher']}><TeacherDashboard /></ProtectedRoute>
          } />
          
          {/* ============ LECTURER ROUTES ============ */}
          <Route path="/lecturer/*" element={
            <ProtectedRoute allowedRoles={['lecturer']}><LecturerDashboard /></ProtectedRoute>
          } />
          
          {/* ============ LEGACY STUDENT ROUTE ============ */}
          <Route path="/exam/*" element={
            <ProtectedRoute allowedRoles={['student']}><StudentExamPortal /></ProtectedRoute>
          } />
          
          {/* ============ 404 CATCH ALL ============ */}
          <Route path="*" element={
            <div style={{
              padding: '4rem 2rem',
              textAlign: 'center',
              minHeight: '100vh',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              background: '#f8fcff'
            }}>
              <h1 style={{ fontSize: '4rem', color: '#082f49', marginBottom: '1rem' }}>404</h1>
              <h2 style={{ color: '#075985', marginBottom: '1rem' }}>Page Not Found</h2>
              <p style={{ color: '#475569', marginBottom: '2rem' }}>The page you are looking for does not exist.</p>
              <a 
                href="/" 
                style={{
                  display: 'inline-block',
                  padding: '12px 28px',
                  background: 'linear-gradient(135deg, #0284c7, #38bdf8)',
                  color: '#ffffff',
                  borderRadius: '999px',
                  textDecoration: 'none',
                  fontWeight: '700',
                  boxShadow: '0 14px 30px rgba(2, 132, 199, 0.25)',
                  transition: 'all 0.3s ease'
                }}
              >
                Return to Home
              </a>
            </div>
          } />
        </Routes>
      </AuthProvider>
    </Router>
  );
};