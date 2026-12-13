import { BrowserRouter, Routes, Route } from "react-router-dom";

import LandingPage from "./pages/LandingPage";
import AtsCheckerPage from "./pages/AtsCheckerPage";
import ProfilePage from "./pages/ProfilePage";
import ResumeBuilderPage from "./pages/ResumeBuilderPage";
import HistoryPage from "./pages/HistoryPage";

import "./App.css";

function App() {
  return (
    <BrowserRouter>
      <Routes>

        {/* Landing Page */}
        <Route
          path="/"
          element={<LandingPage />}
        />

        {/* ATS Resume Checker */}
        <Route
          path="/ats-score"
          element={<AtsCheckerPage />}
        />

        {/* User Profile */}
        <Route
          path="/profile"
          element={<ProfilePage />}
        />
                {/* ATS Resume Builder */}
        <Route
          path="/resume-builder"
          element={<ResumeBuilderPage />}
        />
                {/* Analysis History */}
        <Route
          path="/history"
          element={<HistoryPage />}
        />

      </Routes>
    </BrowserRouter>
  );
}

export default App;