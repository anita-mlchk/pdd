import { io } from 'socket.io-client';

const configuredUrl = import.meta.env.VITE_API_URL;
const API_URL = configuredUrl === undefined ? 'http://localhost:3000' : configuredUrl;

export const socket = io(API_URL || undefined, { autoConnect: false });
