import { useState, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { SocketContext } from './SocketContext';
import { useSocket } from '../hooks/useSocket';

export default function SocketProvider({ children }) {
  const { user, token } = useAuth();
  const socketState = useSocket(user ? token : null);
  const [chat, setChat] = useState({ open: false, room: 'general', title: 'Общий чат' });

  const openChat = useCallback((room = 'general', title = 'Общий чат') => {
    setChat({ open: true, room, title });
  }, []);

  const closeChat = useCallback(() => {
    setChat((prev) => ({ ...prev, open: false }));
  }, []);

  const openGeneral = useCallback(() => {
    setChat({ open: true, room: 'general', title: 'Общий чат' });
  }, []);

  const value = { ...socketState, chat, openChat, closeChat, openGeneral };

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
}
