import { APP_NAME } from "@beatme/shared/catalog";

export function pageTitle(screen?: string): string {
  return screen ? `${screen} · ${APP_NAME}` : APP_NAME;
}
