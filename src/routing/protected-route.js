import React from "react";
import { Navigate } from "react-router-dom";

// The session lives in an httpOnly cookie, which page scripts can't read. So
// this only checks that a backend exists; the library itself asks the API for
// the videos and goes to the sign-in page when the API answers 401 or 403.
const ProtectedRoute = ({ children }) =>
  process.env.REACT_APP_DRISHYAM_API ? children : <Navigate to="/drishyam" replace />;

export default ProtectedRoute;
