"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { loginSchema } from "@/lib/schema/auth";
import toast from "react-hot-toast";
import { ModeToggle } from "@/components/mode-toggle";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2Icon } from "lucide-react";
import Link from "next/link";
import { DEMO_EMAIL, DEMO_PASSWORD } from "@/lib/demo";

type LoginFormValues = z.infer<typeof loginSchema>;

interface LoginFormProps {
  demoMode?: boolean;
  autoDemo?: boolean;
}

const LoginForm = ({ demoMode = true, autoDemo = false }: LoginFormProps) => {
  const router = useRouter();
  const [isLoading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const autoDemoStarted = useRef(false);
  const year = new Date().getFullYear();

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    mode: "onSubmit",
    defaultValues: demoMode
      ? {
          email: DEMO_EMAIL,
          password: DEMO_PASSWORD,
        }
      : undefined,
  });

  const fillDemoFields = useCallback(() => {
    setValue("email", DEMO_EMAIL, { shouldValidate: true });
    setValue("password", DEMO_PASSWORD, { shouldValidate: true });
    toast.success("Demo credentials filled");
  }, [setValue]);

  const signInWithCredentials = useCallback(
    async (email: string, password: string) => {
      const res = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      if (res?.error) {
        toast.error(res.error || "Invalid email or password.");
        return false;
      }

      router.push("/");
      return true;
    },
    [router]
  );

  const onSubmit = async (data: LoginFormValues) => {
    try {
      setLoading(true);
      await signInWithCredentials(data.email, data.password);
    } catch (err) {
      console.error(err);
      toast.error(err instanceof Error ? err.message : "Login failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = useCallback(async () => {
    try {
      setDemoLoading(true);
      fillDemoFields();
      const ok = await signInWithCredentials(DEMO_EMAIL, DEMO_PASSWORD);
      if (ok) {
        toast.success("Welcome to the MevaPlus demo.");
      }
    } catch (err) {
      console.error(err);
      toast.error("Demo login failed. Please try again.");
    } finally {
      setDemoLoading(false);
    }
  }, [fillDemoFields, signInWithCredentials]);

  useEffect(() => {
    if (!demoMode || !autoDemo || autoDemoStarted.current) return;
    autoDemoStarted.current = true;
    void handleDemoLogin();
  }, [autoDemo, demoMode, handleDemoLogin]);

  const busy = isLoading || demoLoading;

  return (
    <div className="min-h-screen bg-background font-sans text-foreground antialiased flex flex-col justify-between">
      {/* Top Header matching landing page */}
      <header className="border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="text-lg font-bold tracking-tight text-foreground">
            MevaPlus
          </Link>
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              ← Back to home
            </Link>
            <ModeToggle />
          </div>
        </div>
      </header>

      {/* Main Centered Form Card */}
      <main className="flex-1 flex items-center justify-center px-4 py-12 sm:px-6">
        <div className="w-full max-w-md">
          <div className="rounded-xl border border-border bg-card p-6 sm:p-8">
            <div className="space-y-1 mb-6 text-center">
              <h1 className="text-2xl font-bold tracking-tight text-foreground">
                {demoMode ? "Sign in to MevaPlus" : "Sign in"}
              </h1>
              <p className="text-sm text-muted-foreground">
                {demoMode
                  ? "Enter the live demo or sign in with staff credentials."
                  : "Enter your email and password to continue."}
              </p>
            </div>

            {/* Unified Form */}
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="email" className="block text-xs font-semibold text-foreground uppercase tracking-wider">
                    Email
                  </label>
                  {demoMode && (
                    <button
                      type="button"
                      onClick={fillDemoFields}
                      className="text-[11px] font-medium text-primary hover:underline transition-colors"
                    >
                      Fill demo
                    </button>
                  )}
                </div>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  {...register("email")}
                  className={`rounded-md ${errors.email ? "border-destructive" : ""}`}
                  placeholder={demoMode ? DEMO_EMAIL : "you@restaurant.com"}
                />
                {errors.email && (
                  <p className="text-xs text-destructive">{errors.email.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="password" className="block text-xs font-semibold text-foreground uppercase tracking-wider">
                  Password
                </label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  {...register("password")}
                  className={`rounded-md ${errors.password ? "border-destructive" : ""}`}
                  placeholder={demoMode ? DEMO_PASSWORD : "••••••••"}
                />
                {errors.password && (
                  <p className="text-xs text-destructive">{errors.password.message}</p>
                )}
              </div>

              {demoMode && (
                <div className="rounded-md border border-border bg-muted/40 p-2.5 text-xs text-muted-foreground">
                  <span className="font-semibold text-foreground">Demo account:</span>{" "}
                  <span className="font-mono text-foreground">{DEMO_EMAIL}</span> /{" "}
                  <span className="font-mono text-foreground">{DEMO_PASSWORD}</span>
                </div>
              )}

              <Button
                type="submit"
                disabled={busy}
                className="w-full bg-accent text-accent-foreground hover:opacity-90 font-semibold h-10 rounded-md transition mt-2"
              >
                {isLoading || demoLoading ? (
                  <span className="flex items-center gap-2">
                    <Loader2Icon className="size-4 animate-spin" />
                    Entering…
                  </span>
                ) : (
                  demoMode ? "Enter Live Demo" : "Sign in"
                )}
              </Button>
            </form>

            {/* Footer notice */}
            <div className="mt-6 text-center text-xs text-muted-foreground border-t border-border pt-4">
              {demoMode ? (
                <span>Preloaded sample restaurant · Works in any browser</span>
              ) : (
                <span>
                  Don&apos;t have an account?{" "}
                  <Link href="/register" className="font-semibold text-primary hover:underline">
                    Sign up
                  </Link>
                </span>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Minimal Footer */}
      <footer className="border-t border-border py-6 text-center text-xs text-muted-foreground">
        © {year} MevaPlus. All rights reserved.
      </footer>
    </div>
  );
};

export default LoginForm;
