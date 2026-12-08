import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom"
import AppShell from "@/layouts/AppShell"
import AuthLayout from "@/layouts/AuthLayout"
import ComingSoon from "@/pages/ComingSoon"
import Login from "@/pages/Login"
import Signup from "@/pages/Signup"
import VerifyEmail from "@/pages/VerifyEmail"
import { useAuth } from "@/stores/auth"
import ResetPassword from "./pages/ResetPassword"
import ForgotPassword from "./pages/ForgotPassword"
import Resumes from "@/pages/Resumes"
import { useResumes } from "@/features/resumes/api"
import Discover from "./pages/Discover"
import ATS from "./pages/ATS"
import Interview from "./pages/Interview"

function Spinner() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="size-6 animate-spin rounded-full border-2 border-border border-t-foreground" />
    </div>
  )
}

function RequireAuth() {
  const status = useAuth((s) => s.status)
  const location = useLocation()
  if (status === "loading") return <Spinner />
  if (status === "anon") return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return <Outlet />
}

function PublicOnly() {
  const status = useAuth((s) => s.status)
  if (status === "loading") return <Spinner />
  if (status === "authed") return <Navigate to="/" replace />
  return <Outlet />
}

export default function App() {
  return (
    <Routes>
      <Route element={<PublicOnly />}>
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
        </Route>
      </Route>

      <Route element={<AuthLayout />}>
        <Route path="/verify-email" element={<VerifyEmail />} />
      </Route>

      <Route element={<RequireAuth />}>
      <Route path="/" element={<Landing />} />
        <Route element={<AppShell />}>
          <Route path="/discover" element={<Discover />} />
          <Route path="/resumes" element={<Resumes />} />
          <Route path="/ats" element={<ATS />} />
          <Route path="/interview" element={<Interview />} />
          <Route path="/insights" element={<ComingSoon title="Insights" />} />
          <Route path="/agent" element={<ComingSoon title="Career Agent" />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

// The one place that decides where a logged-in user starts.
function Landing() {
  const { data, isLoading } = useResumes()
  if (isLoading) return <Spinner />
  return <Navigate to={data && data.length === 0 ? "/resumes" : "/discover"} replace />
}