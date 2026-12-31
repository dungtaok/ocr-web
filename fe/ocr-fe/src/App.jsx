import { useState, useEffect } from "react";
import { Routes, Route, Navigate } from "react-router-dom";

// Import các trang của bạn
import Login from "./pages/Login";
import OcrWorkspace from "./pages/OcrWorkspace";
import OcrHistory from "./pages/OcrHistory";
import UserProfile from "./pages/UserProfile";
import OcrHistoryDetail from "./pages/OcrHistoryDetail";
import "./App.css";
const AUTH_STORAGE_KEY = "ocr.authenticated";

function getStoredAuthentication() {
  return localStorage.getItem(AUTH_STORAGE_KEY) === "true";
}

function App() {
  const [authenticated, setAuthenticated] = useState( () => getStoredAuthentication());

  useEffect(() => {
    localStorage.setItem(AUTH_STORAGE_KEY, authenticated);
  }, [authenticated]);

  const ProtectedRoute = ({ children }) => {
    if (!authenticated) {
      return <Navigate to="/auth" replace />;
    }
    return children;
  };

  return (
    <Routes>
      <Route
        path="/auth"
        element={
          authenticated ? (
            <Navigate to="/workspace" replace />
          ) : (
            <Login setAuthenticated={setAuthenticated} />
          )
        }
      />

      <Route
        path="/workspace"
        element={
          <ProtectedRoute>
            <OcrWorkspace setAuthenticated={setAuthenticated} />
          </ProtectedRoute>
        }
      />

      <Route
        path="/history"
        element={
          <ProtectedRoute>
            <OcrHistory setAuthenticated={setAuthenticated} />
          </ProtectedRoute>
        }
      />

       <Route
        path="/profile"
        element={
          <ProtectedRoute>
            <UserProfile setAuthenticated={setAuthenticated}/>
          </ProtectedRoute>
        }
      />

      
      <Route
        path="/history/:documentId"
        element={
          <ProtectedRoute>
            <OcrHistoryDetail setAuthenticated={setAuthenticated} />
          </ProtectedRoute>
        }
      />

      <Route
        path="/"
        element={
          <Navigate to={authenticated ? "/workspace" : "/auth"} replace />
        }
      /> 
    </Routes>
  );
}

export default App;
