import { Navigate, Outlet, Route, Routes, useLocation } from "react-router-dom"
import AppShell from "@/layouts/AppShell"
import AuthLayout from "@/layouts/AuthLayout"
import ComingSoon from "@/pages/ComingSoon"
import Login from "@/pages/Login"
import Signup from "@/pages/Signup"
import VerifyEmail from "@/pages/VerifyEmail"
import { useAuth } from "@/stores/auth"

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
  if (status === "authed") return <Navigate to="/discover" replace />
  return <Outlet />
}

export default function App() {
  return (
    <Routes>
      <Route element={<PublicOnly />}>
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
        </Route>
      </Route>

      <Route element={<AuthLayout />}>
        <Route path="/verify-email" element={<VerifyEmail />} />
      </Route>

      <Route element={<RequireAuth />}>
        <Route element={<AppShell />}>
          <Route path="/discover" element={<ComingSoon title="Discover" />} />
          <Route path="/resumes" element={<ComingSoon title="Resumes" />} />
          <Route path="/ats" element={<ComingSoon title="ATS Analyzer" />} />
          <Route path="/interview" element={<ComingSoon title="Interview Prep" />} />
          <Route path="/insights" element={<ComingSoon title="Insights" />} />
          <Route path="/agent" element={<ComingSoon title="Career Agent" />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/discover" replace />} />
    </Routes>
  )
}