import type { Metadata } from "next";
import { NotificationSettingsView } from "./notification-settings-view";

export const metadata: Metadata = { title: "Notificações" };

export default function NotificationSettingsPage() {
  return <NotificationSettingsView />;
}
