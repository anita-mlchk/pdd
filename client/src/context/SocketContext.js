import { createContext, useContext } from 'react';

export const SocketContext = createContext(null);

export function useAppSocket() {
  return useContext(SocketContext);
}
