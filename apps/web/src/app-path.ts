/**
 * Where "Open app" goes. Phone mode (/play) needs no server, so it's the default; a deployment
 * with the BeatMe API builds with VITE_APP_MODE=hosted to send players to the hosted app (/app).
 */
export const APP_PATH: string = import.meta.env.VITE_APP_MODE === "hosted" ? "/app" : "/play";
