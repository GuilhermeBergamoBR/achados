import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginFromUrl, LoginShell } from "./login-view";

export const metadata: Metadata = { title: "Entrar" };

export default function Page() {
  return (
    <Suspense fallback={<LoginShell />}>
      <LoginFromUrl />
    </Suspense>
  );
}
