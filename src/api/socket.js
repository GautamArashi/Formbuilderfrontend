import { io } from 'socket.io-client';

const baseURL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const socketURL = baseURL.replace(/\/api\/?$/, '');

const socket = io(socketURL, {
  autoConnect: false,
});

export default socket;
