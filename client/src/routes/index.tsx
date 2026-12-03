import { lazy, Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";

import Chat from "../pages/Chat";
import ProtectedRoute from "./ProtectedRoute";
import PublicRoute from "./PublicRoute";

// Lazy-load secondary routes for faster initial chat bundle load
const Login = lazy(() => import("../pages/Login"));
const Register = lazy(() => import("../pages/Register"));
const VerifyEmailSent = lazy(() => import("../pages/VerifyEmailSent"));
const VerifyEmail = lazy(() => import("../pages/VerifyEmail"));
const Pinned = lazy(() => import("../pages/Pinned"));
const Archived = lazy(() => import("../pages/Archived"));
const Settings = lazy(() => import("../pages/Settings"));
const Profile = lazy(() => import("../pages/Profile"));
const Pricing = lazy(() => import("../pages/Pricing"));

function RouteFallback() {
  return (
    <div className="flex h-[100dvh] w-full items-center justify-center bg-[#020612] text-slate-300 text-sm">
      Loading workspace...
    </div>
  );
}

export default function AppRoutes() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        <Route
          path="/login"
          element={
            <PublicRoute>
              <Login />
            </PublicRoute>
          }
        />

        <Route
          path="/register"
          element={
            <PublicRoute>
              <Register />
            </PublicRoute>
          }
        />

        <Route
          path="/verify-email-sent"
          element={
            <PublicRoute>
              <VerifyEmailSent />
            </PublicRoute>
          }
        />

        <Route
          path="/verify-email"
          element={
            <PublicRoute>
              <VerifyEmail />
            </PublicRoute>
          }
        />

        <Route
          path="/chat"
          element={
            <ProtectedRoute>
              <Chat />
            </ProtectedRoute>
          }
        />

        <Route
          path="/pinned"
          element={
            <ProtectedRoute>
              <Pinned />
            </ProtectedRoute>
          }
        />

        <Route
          path="/archived"
          element={
            <ProtectedRoute>
              <Archived />
            </ProtectedRoute>
          }
        />

        <Route
          path="/settings"
          element={
            <ProtectedRoute>
              <Settings />
            </ProtectedRoute>
          }
        />

        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <Profile />
            </ProtectedRoute>
          }
        />

        <Route path="/pricing" element={<Pricing />} />

        <Route path="/" element={<Navigate to="/chat" replace />} />

        <Route path="*" element={<Navigate to="/chat" replace />} />
      </Routes>
    </Suspense>
  );
}
