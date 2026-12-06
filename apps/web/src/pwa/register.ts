import { registerSW } from "virtual:pwa-register";

const HOUR = 60 * 60 * 1000;

/**
 * Registers the service worker, which precaches the app shell so BeatMe opens instantly and
 * works offline. New versions install in the background and take over on the next visit;
 * an open app also checks for one every hour.
 */
export function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  registerSW({
    immediate: true,
    onRegisteredSW(_url, registration) {
      if (registration) setInterval(() => void registration.update(), HOUR);
    },
  });
}
