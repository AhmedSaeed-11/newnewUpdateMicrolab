import { Routes, Route, useLocation } from "react-router-dom";

import SiteNavbar from "./components/SiteNavbar";
import SiteFooter from "./components/SiteFooter";
import ProtectedRoute from "./components/ProtectedRoute";

import Home from "./pages/Home";
import About from "./pages/About";
import Community from "./pages/Community";
import DiscussionDetails from "./pages/DiscussionDetails";
import PersonalDevelopment from "./pages/PersonalDevelopment";
import Profile from "./pages/Profile";
import Auth from "./pages/Auth";
import Blog from "./pages/Blog";
import CourseOverview from "./pages/CourseOverview";
import Content from "./pages/content";
import Setting from "./pages/Setting";
import AdminRoute from "./components/AdminRoute";
import InstructorRoute from "./components/InstructorRoute";
import AdminDashboard from "./pages/AdminDashboard";
import InstructorDashboard from "./pages/InstructorDashboard";
import ChatbotWidget from "./components/ChatbotWidget";
import AppPreferences from "./components/AppPreferences";
import NotificationCenter from "./components/NotificationCenter";

export default function App() {
  const location = useLocation();
  const hideLayout = location.pathname === "/auth";

  return (
    <div className="app-shell">
      <AppPreferences />
      {!hideLayout && <SiteNavbar />}

      <main className="app-main">
        <Routes>
          {/* Public routes */}
          <Route path="/" element={<Home />} />

          {/* Authentication route */}
          <Route path="/auth" element={<Auth />} />

          {/* Protected routes */}
          <Route path="/about" element={<ProtectedRoute><About /></ProtectedRoute>} />
          <Route path="/community" element={<ProtectedRoute><Community /></ProtectedRoute>} />
          <Route path="/discussion/:id" element={<ProtectedRoute><DiscussionDetails /></ProtectedRoute>} />
          <Route path="/personaldevelopment" element={<ProtectedRoute><PersonalDevelopment /></ProtectedRoute>} />
          <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
          <Route path="/blog" element={<ProtectedRoute><Blog /></ProtectedRoute>} />
          <Route path="/course/:id" element={<ProtectedRoute><CourseOverview /></ProtectedRoute>} />
          <Route path="/content" element={<ProtectedRoute><Content /></ProtectedRoute>} />
          <Route path="/setting" element={<ProtectedRoute><Setting /></ProtectedRoute>} />
          <Route path="/admin" element={<AdminRoute><AdminDashboard /></AdminRoute>} />
          <Route path="/instructor" element={<InstructorRoute><InstructorDashboard /></InstructorRoute>} />
        </Routes>
      </main>

      {!hideLayout && <NotificationCenter />}
      {!hideLayout && <ChatbotWidget />}
      {!hideLayout && <SiteFooter />}
    </div>
  );
}