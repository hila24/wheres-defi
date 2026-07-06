// מודול זמן-אמת: עוטף את Socket.IO כך ששאר הקוד יוכל לשדר אירועים בלי להכיר את הפרטים.
import { Server as SocketServer } from 'socket.io';
import type { Server as HttpServer } from 'http';
import { config } from './config.js';

let io: SocketServer | null = null;

// מאתחל את Socket.IO מעל שרת ה-HTTP הקיים (אותו פורט כמו ה-REST).
export function initRealtime(httpServer: HttpServer): SocketServer {
  io = new SocketServer(httpServer, {
    cors: { origin: config.frontendOrigins, credentials: true },
  });
  io.on('connection', (socket) => {
    console.log('🔌 לקוח התחבר ל-Socket.IO:', socket.id);
  });
  return io;
}

// משדר אירוע לכל הלקוחות המחוברים. אם Socket.IO עוד לא אותחל — מתעלם בבטחה.
export function emit(event: string, payload: unknown) {
  io?.emit(event, payload);
}
