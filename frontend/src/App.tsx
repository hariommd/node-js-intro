import { useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { initFormAriaSync } from "./lib/formAria";
import { GuestRoute } from "./components/guards/GuestRoute";
import { ProtectedRoute } from "./components/guards/ProtectedRoute";
import { AdminRoute } from "./components/guards/AdminRoute";
import { Spinner } from "./components/ui/Spinner";
import { LoginPage } from "./pages/LoginPage";
import { RegisterPage } from "./pages/RegisterPage";
import { DashboardPage } from "./pages/DashboardPage";
import { RagPage } from "./pages/RagPage";
import { AdminOverviewPage } from "./pages/admin/AdminOverviewPage";
import { AdminSessionsPage } from "./pages/admin/AdminSessionsPage";
import { AdminUsersPage } from "./pages/admin/AdminUsersPage";
import { AdminNotFoundPage } from "./pages/admin/AdminNotFoundPage";
import { NotFoundPage } from "./pages/NotFoundPage";

const HomeRedirect = () => {
  const { isAuthenticated, isAdmin, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-slate-50">
        <Spinner label="Loading workspace..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <Navigate to={isAdmin ? "/admin" : "/dashboard"} replace />;
};

const AppRoutes = () => (
  <Routes>
    <Route path="/" element={<HomeRedirect />} />

    {/* Guest-only auth routes */}
    <Route element={<GuestRoute />}>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
    </Route>

    {/* Authenticated routes (user & admin) */}
    <Route element={<ProtectedRoute />}>
      <Route path="/dashboard" element={<DashboardPage />} />
      <Route path="/rag" element={<RagPage />} />
    </Route>

    {/* Admin-only routes: everything under /admin and /admin/* */}
    <Route path="/admin" element={<AdminRoute />}>
      <Route index element={<AdminOverviewPage />} />
      <Route path="sessions" element={<AdminSessionsPage />} />
      <Route path="users" element={<AdminUsersPage />} />
      <Route path="*" element={<AdminNotFoundPage />} />
    </Route>

    <Route path="*" element={<NotFoundPage />} />
  </Routes>
);

export const App = () => {
  useEffect(() => initFormAriaSync(), []);

  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
