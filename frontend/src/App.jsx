
import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";

import LoginPage from "./components/pages/LoginPage";
import SignupPage from "./components/pages/signup";
import HomePage from "./components/pages/homePage";
import CallPage from "./components/pages/callPage";

import { useAuth } from "./components/context/authContext";
import Loader from "./components/common/loader";
import IncomingCall from "./components/common/incomingCall";

const App = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return <Loader />;
  }

  return (
    <>
      {user && <IncomingCall />}

      <Routes>
        <Route
          path="/login"
          element={!user ? <LoginPage /> : <Navigate to="/" />}
        />

        <Route
          path="/signup"
          element={!user ? <SignupPage /> : <Navigate to="/" />}
        />

        <Route
          path="/"
          element={user ? <HomePage /> : <Navigate to="/login" />}
        />

        <Route
          path="/call/:conversationId"
          element={user ? <CallPage /> : <Navigate to="/login" />}
        />

        <Route
          path="*"
          element={<Navigate to="/" />}
        />
      </Routes>
    </>
  );
};

export default App;
