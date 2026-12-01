import { Routes, Route, Navigate } from 'react-router-dom';
import AuthProvider from './context/AuthProvider';
import { useAuth } from './context/AuthContext';
import SocketProvider from './context/SocketProvider';
import { useAppSocket } from './context/SocketContext';
import TicketList from './components/TicketList';
import TicketDetail from './components/TicketDetail';
import LoginPage from './pages/LoginPage';
import AttemptsPage from './pages/AttemptsPage';
import ChatPanel from './components/ChatPanel';
import Toasts from './components/Toasts';

function PrivateRoute({ children }) {
  const { user } = useAuth();
  return user ? children : <Navigate to="/login" replace />;
}

function RealtimeLayer() {
  const { user } = useAuth();
  const ctx = useAppSocket();
  if (!user || !ctx) return null;
  return (
    <>
      <Toasts items={ctx.toasts} />
      <ChatPanel
        socket={ctx.socket}
        connected={ctx.connected}
        user={user}
        online={ctx.online}
        chat={ctx.chat}
        onOpen={() => ctx.openGeneral()}
        onClose={ctx.closeChat}
        onGeneral={ctx.openGeneral}
      />
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <SocketProvider>
        <RealtimeLayer />
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/"
            element={
              <PrivateRoute>
                <TicketList />
              </PrivateRoute>
            }
          />
          <Route
            path="/tickets/:id"
            element={
              <PrivateRoute>
                <TicketDetail />
              </PrivateRoute>
            }
          />
          <Route
            path="/attempts"
            element={
              <PrivateRoute>
                <AttemptsPage />
              </PrivateRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </SocketProvider>
    </AuthProvider>
  );
}
