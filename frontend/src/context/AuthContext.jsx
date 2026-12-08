import { createContext, useContext, useState } from 'react';
import { useNavigate } from 'react-router-dom';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const navigate = useNavigate();
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const [auth, setAuth] = useState(() => {
    const savedToken = localStorage.getItem('medislot_token');
    const savedUser = localStorage.getItem('medislot_user');
    if (savedToken && savedUser) {
      try {
        const parsedUser = JSON.parse(savedUser);
        return {
          user: parsedUser,
          token: savedToken,
          role: parsedUser.role || null,
        };
      } catch {
        localStorage.removeItem('medislot_token');
        localStorage.removeItem('medislot_user');
      }
    }
    return { user: null, token: null, role: null };
  });

  const login = (userData, token) => {
    localStorage.setItem('medislot_token', token);
    localStorage.setItem('medislot_user', JSON.stringify(userData));
    setAuth({
      user: userData,
      token,
      role: userData.role,
    });
  };

  const logout = () => {
    localStorage.removeItem('medislot_token');
    localStorage.removeItem('medislot_user');
    setAuth({ user: null, token: null, role: null });
    setShowLogoutConfirm(false);
  };

  const requestLogout = () => {
    setShowLogoutConfirm(true);
  };

  const handleConfirmYes = () => {
    logout();
    navigate('/');
  };

  const handleConfirmNo = () => {
    setShowLogoutConfirm(false);
  };

  return (
    <AuthContext.Provider value={{ ...auth, login, logout, requestLogout }}>
      {children}
      {showLogoutConfirm && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <h3>Confirm Logout</h3>
            <p>Are you sure you want to log out?</p>
            <div className="modal-actions">
              <button
                type="button"
                className="btn btn--danger"
                onClick={handleConfirmYes}
              >
                Yes
              </button>
              <button
                type="button"
                className="btn btn--secondary"
                onClick={handleConfirmNo}
              >
                No
              </button>
            </div>
          </div>
        </div>
      )}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
