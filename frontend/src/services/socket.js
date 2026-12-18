import { useEffect, useState, useRef } from 'react';
import { io } from 'socket.io-client';

let sharedSocket = null;
let lastToken = null;

/**
 * Returns a singleton Socket.IO connection authenticated with the active JWT token.
 */
export function getRealtimeSocket() {
  const token = localStorage.getItem('kle_bus_token') || '';

  if (sharedSocket && lastToken === token) {
    return sharedSocket;
  }

  if (sharedSocket) {
    sharedSocket.disconnect();
    sharedSocket = null;
  }

  lastToken = token;
  sharedSocket = io(window.location.origin, {
    path: '/socket.io',
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
  });

  return sharedSocket;
}

export function disconnectRealtimeSocket() {
  if (sharedSocket) {
    sharedSocket.disconnect();
    sharedSocket = null;
    lastToken = null;
  }
}

/**
 * React hook subscribing to specific Socket.IO events and auto-resyncing on reconnect.
 */
export function useRealtimeSync(events = [], onSync) {
  const [connected, setConnected] = useState(false);
  const onSyncRef = useRef(onSync);
  onSyncRef.current = onSync;

  useEffect(() => {
    const socket = getRealtimeSocket();
    let hasConnectedOnce = socket.connected;
    setConnected(socket.connected);

    const handleConnect = () => {
      setConnected(true);
      if (hasConnectedOnce && typeof onSyncRef.current === 'function') {
        // Re-synchronize latest database state cleanly after reconnect
        onSyncRef.current('RECONNECTED', {});
      }
      hasConnectedOnce = true;
    };

    const handleDisconnect = () => {
      setConnected(false);
    };

    const handlers = events.map((eventName) => {
      const fn = (payload) => {
        if (typeof onSyncRef.current === 'function') {
          onSyncRef.current(eventName, payload);
        }
      };
      socket.on(eventName, fn);
      return [eventName, fn];
    });

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      for (const [ev, fn] of handlers) {
        socket.off(ev, fn);
      }
    };
  }, [JSON.stringify(events)]);

  return { connected };
}
