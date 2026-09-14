import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from '../contexts/AuthContext';
import { supabase } from '../services/supabase/supabaseClient';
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
import { CompileResults } from '../pages/institution-admin/CompileResults'; // NEW - Combined compile + review
import { CreateInstitutionFormPage } from '../pages/platform-admin/forms/CreateInstitutionFormPage';
import { InstitutionFormPage } from '../pages/institution-admin/forms/InstitutionFormPage';
import { QuestionBankFormPage } from '../pages/teacher/QuestionBankFormPage';
import TermsOfService from '../pages/public/TermsOfService';
import PrivacyPolicy from '../pages/public/PrivacyPolicy';
import Compliance from '../pages/public/Compliance';
import BookDemo from '../pages/public/BookDemo';
import DemoSuccess from '../pages/public/DemoSuccess';

// Placeholder components for future phases
const LecturerDashboard = () => <div>Lecturer Dashboard</div>;

// Protected Route wrapper with role-based access
const ProtectedRoute: React.FC<{ 
  children: React.ReactNode;
  allowedRoles?: string[];
}> = ({ children, allowedRoles }) => {
  const { user, loading, userRole, authReady } = useAuth(); // ✅ Use authReady

  // ⏳ Still loading the initial session
  if (loading || !authReady) {
    return (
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
  }

  // ❌ No user → redirect to login
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // ✅ No role restrictions → allow
  if (!allowedRoles || allowedRoles.length === 0) {
    return <>{children}</>;
  }

  // ❌ Role mismatch → redirect
  const hasRequiredRole = userRole && allowedRoles.includes(userRole);
  if (!hasRequiredRole) {
    return <Navigate to="/login" replace />;
  }

  // ✅ All good
  return <>{children}</>;
};

// Student Route Guard
const StudentRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading, userRole } = useAuth();

  if (loading) {
    return (
      <div style={{ 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'center', 
        minHeight: '100vh',
        background: '#f8fcff'
      }}>
        <div className="spinner"></div>
        <style>{`
          .spinner {
            width: 40px;
            height: 40px;
            border: 4px solid #e5e7eb;
            border-top: 4px solid #0284c7;
            border-radius: 50%;
            animation: spin 0.8s linear infinite;
          }
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    );
  }

  if (!user) {
    console.log('❌ No user, redirecting to student login');
    return <Navigate to="/student/login" replace />;
  }

  if (userRole !== 'student') {
    console.log(`❌ User role "${userRole}" is not a student`);
    supabase.auth.signOut();
    return <Navigate to="/student/login" replace />;
  }

  console.log('✅ Student authenticated, allowing access');
  return <>{children}</>;
};

// ============================================
// PARENT ROUTE GUARD - Uses localStorage
// ============================================
const ParentRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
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

  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    const checkAuth = () => {
      const hasSession = checkParentSession();
      setIsAuthenticated(hasSession);
      setIsLoading(false);
    };
    checkAuth();
  }, []);

  if (isLoading) {
    return (
      <div style={{ 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'center', 
        minHeight: '100vh',
        background: '#f8fcff'
      }}>
        <div className="spinner"></div>
        <style>{`
          .spinner {
            width: 40px;
            height: 40px;
            border: 4px solid #e5e7eb;
            border-top: 4px solid #0284c7;
            border-radius: 50%;
            animation: spin 0.8s linear infinite;
          }
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}</style>
      </div>
    );
  }

  if (!isAuthenticated) {
    console.log('❌ No parent session, redirecting to parent login');
    return <Navigate to="/parent/login" replace />;
  }

  console.log('✅ Parent authenticated, allowing access');
  return <>{children}</>;
};

export const AppRouter = () => {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* ============ PUBLIC ROUTES ============ */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/accept-invitation" element={<AcceptInvitationPage />} />
          <Route path="/terms-of-service" element={<TermsOfService />} />
          <Route path="/privacy-policy" element={<PrivacyPolicy />} />
          <Route path="/compliance" element={<Compliance />} />
          <Route path="/book-demo" element={<BookDemo />} />
          <Route path="/demo-success" element={<DemoSuccess />} />
          
          {/* ============ PARENT ROUTES ============ */}
          <Route path="/parent/login" element={<ParentLogin />} />
          <Route path="/parent/dashboard" element={
            <ParentRoute>
              <ParentDashboard />
            </ParentRoute>
          } />

          {/* ============ STUDENT ROUTES ============ */}
          <Route path="/student/login" element={<StudentLogin />} />
          <Route path="/exam/dashboard" element={
            <StudentRoute>
              <StudentDashboard />
            </StudentRoute>
          } />
          <Route path="/exam/take/:examId" element={
            <StudentRoute>
              <StudentExamPortal />
            </StudentRoute>
          } />
          <Route path="/exam/theory/:examId" element={
            <StudentRoute>
              <StudentTheoryExamPortal />
            </StudentRoute>
          } />
          <Route path="/exam/results/:examId" element={
            <StudentRoute>
              <StudentResultsView />
            </StudentRoute>
          } />
          
          {/* ============ PLATFORM ADMIN ROUTES ============ */}
          <Route path="/platform-admin" element={
            <ProtectedRoute allowedRoles={['platform_admin']}>
              <PlatformAdminDashboard />
            </ProtectedRoute>
          } />
          <Route path="/platform-admin/institutions/create" element={
            <ProtectedRoute allowedRoles={['platform_admin']}>
              <CreateInstitutionFormPage />
            </ProtectedRoute>
          } />
          
          {/* ============ INSTITUTION ADMIN ROUTES ============ */}
          {/* IMPORTANT: Specific routes must come BEFORE wildcard routes */}
          <Route path="/institution-admin/result-templates" element={
            <ProtectedRoute allowedRoles={['institution_admin']}>
              <ResultTemplateConfig />
            </ProtectedRoute>
          } />
          
          {/* NEW: Compile Results - Combines compile + review */}
          <Route path="/institution-admin/compile-results" element={
            <ProtectedRoute allowedRoles={['institution_admin']}>
              <CompileResults />
            </ProtectedRoute>
          } />
          
          {/* Institution Form Pages - Specific routes first */}
          <Route path="/institution-admin/forms/student" element={
            <ProtectedRoute allowedRoles={['institution_admin']}>
              <InstitutionFormPage type="student" />
            </ProtectedRoute>
          } />
          <Route path="/institution-admin/forms/class" element={
            <ProtectedRoute allowedRoles={['institution_admin']}>
              <InstitutionFormPage type="class" />
            </ProtectedRoute>
          } />
          <Route path="/institution-admin/forms/department" element={
            <ProtectedRoute allowedRoles={['institution_admin']}>
              <InstitutionFormPage type="department" />
            </ProtectedRoute>
          } />
          <Route path="/institution-admin/forms/level" element={
            <ProtectedRoute allowedRoles={['institution_admin']}>
              <InstitutionFormPage type="level" />
            </ProtectedRoute>
          } />
          <Route path="/institution-admin/forms/course" element={
            <ProtectedRoute allowedRoles={['institution_admin']}>
              <InstitutionFormPage type="course" />
            </ProtectedRoute>
          } />
          <Route path="/institution-admin/forms/subject" element={
            <ProtectedRoute allowedRoles={['institution_admin']}>
              <InstitutionFormPage type="subject" />
            </ProtectedRoute>
          } />
          <Route path="/institution-admin/forms/teacher" element={
            <ProtectedRoute allowedRoles={['institution_admin']}>
              <InstitutionFormPage type="teacher" />
            </ProtectedRoute>
          } />
          <Route path="/institution-admin/forms/session" element={
            <ProtectedRoute allowedRoles={['institution_admin']}>
              <InstitutionFormPage type="session" />
            </ProtectedRoute>
          } />
          
          {/* Institution Admin Dashboard - WILDCARD MUST COME LAST */}
          <Route path="/institution-admin/*" element={
            <ProtectedRoute allowedRoles={['institution_admin']}>
              <InstitutionAdminDashboard />
            </ProtectedRoute>
          } />
          
          {/* ============ TEACHER ROUTES ============ */}
          {/* Teacher Result Routes - MUST come before the wildcard route */}
          <Route path="/teacher/result-entry" element={
            <ProtectedRoute allowedRoles={['teacher']}>
              <ResultEntry />
            </ProtectedRoute>
          } />
          
          {/* View Scores - Uses ResultReview component but renamed in UI */}
          <Route path="/teacher/result-review" element={
            <ProtectedRoute allowedRoles={['teacher']}>
              <ResultReview />
            </ProtectedRoute>
          } />
          
          <Route path="/teacher/theory-review" element={
            <ProtectedRoute allowedRoles={['teacher']}>
              <TeacherTheoryReview />
            </ProtectedRoute>
          } />
          
          {/* Question Bank Form Page - MUST come BEFORE the wildcard route */}
          <Route path="/teacher/question-bank-form/:type?" element={
            <ProtectedRoute allowedRoles={['teacher']}>
              <QuestionBankFormPage />
            </ProtectedRoute>
          } />
          
          {/* Teacher Dashboard - WILDCARD MUST COME LAST */}
          <Route path="/teacher/*" element={
            <ProtectedRoute allowedRoles={['teacher']}>
              <TeacherDashboard />
            </ProtectedRoute>
          } />
          
          {/* ============ LECTURER ROUTES ============ */}
          <Route path="/lecturer/*" element={
            <ProtectedRoute allowedRoles={['lecturer']}>
              <LecturerDashboard />
            </ProtectedRoute>
          } />
          
          {/* ============ LEGACY STUDENT ROUTE ============ */}
          <Route path="/exam/*" element={
            <ProtectedRoute allowedRoles={['student']}>
              <StudentExamPortal />
            </ProtectedRoute>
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
    </BrowserRouter>
  );
};