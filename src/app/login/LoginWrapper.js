"use client";

import { SnackbarProvider } from "notistack";
import LoginForm from "@/components/auth/LoginForm/LoginForm";

export default function LoginWrapper() {
  return (
    <SnackbarProvider>
      <LoginForm />
    </SnackbarProvider>
  );
}
