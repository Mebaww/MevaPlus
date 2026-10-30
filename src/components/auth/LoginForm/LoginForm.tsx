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

interface CredentialRowProps {
  label: string;
  value: string;
  onCopy: (value: string, label: string) => void;
}

function CredentialRow({ label, value, onCopy }: CredentialRowProps) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <dt className="text-xs text-muted-foreground">{label}</dt>
        <dd className="truncate font-mono text-sm">{value}</dd>
      </div>
      <button
        type="button"
        onClick={() => onCopy(value, label)}
        className="shrink-0 text-xs text-muted-foreground underline-offset-4 transition hover:text-foreground hover:underline"
      >
        Copy
      </button>
    </div>
  );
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

  const copyToClipboard = useCallback(async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copied`);
    } catch {
      toast.error("Could not copy to clipboard");
    }
  }, []);

  const fillDemoFields = useCallback(() => {
    setValue("email", DEMO_EMAIL, { shouldValidate: true });
    setValue("password", DEMO_PASSWORD, { shouldValidate: true });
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
    <div className="min-h-screen bg-background">
      <div className="grid min-h-screen lg:grid-cols-[1fr_0.9fr]">
        <aside className="hidden flex-col justify-between bg-[#03513e] px-12 py-10 text-white lg:flex">
          <Link href="/" className="text-lg font-semibold tracking-tight">
            MevaPlus
          </Link>

          <div className="max-w-sm">
            <p className="text-3xl font-medium leading-snug tracking-tight">
              Run the floor, the kitchen, and the till from one place.
            </p>
            <p className="mt-4 text-sm leading-6 text-white/65">
              Tables, orders, kitchen tickets, payments, and reporting stay in
              sync while service is running.
            </p>
          </div>

          <p className="text-xs text-white/40">
            {year} MevaPlus. All rights reserved.
          </p>
        </aside>

        <main className="flex flex-col px-6 py-6 sm:px-10">
          <div className="flex items-center justify-between lg:justify-end">
            <Link
              href="/"
              className="text-base font-semibold tracking-tight lg:hidden"
            >
              MevaPlus
            </Link>
            <ModeToggle />
          </div>

          <div className="flex flex-1 items-center justify-center py-10">
            <div className="w-full max-w-sm">
              <h1 className="text-2xl font-semibold tracking-tight">
                {demoMode ? "Sign in to the demo" : "Sign in"}
              </h1>
              <p className="mt-2 text-sm text-muted-foreground">
                {demoMode
                  ? "Use the shared demo account, or enter your own credentials."
                  : "Enter your details to continue."}
              </p>

              {demoMode && (
                <div className="mt-6 rounded-lg border bg-card p-4">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Demo account
                    </p>
                    <button
                      type="button"
                      onClick={fillDemoFields}
                      className="text-xs font-medium text-primary underline-offset-4 hover:underline"
                    >
                      Use these
                    </button>
                  </div>

                  <dl className="mt-3 space-y-2">
                    <CredentialRow
                      label="Email"
                      value={DEMO_EMAIL}
                      onCopy={copyToClipboard}
                    />
                    <CredentialRow
                      label="Password"
                      value={DEMO_PASSWORD}
                      onCopy={copyToClipboard}
                    />
                  </dl>

                  <Button
                    type="button"
                    onClick={handleDemoLogin}
                    disabled={busy}
                    className="mt-4 w-full"
                  >
                    {demoLoading ? (
                      <span className="flex items-center gap-2">
                        <Loader2Icon className="size-4 animate-spin" />
                        Opening demo
                      </span>
                    ) : (
                      "Continue to demo"
                    )}
                  </Button>
                </div>
              )}

              {demoMode && (
                <div className="my-6 flex items-center gap-3">
                  <span className="h-px flex-1 bg-border" />
                  <span className="text-xs text-muted-foreground">
                    or sign in manually
                  </span>
                  <span className="h-px flex-1 bg-border" />
                </div>
              )}

              <form
                className={demoMode ? "space-y-4" : "mt-6 space-y-4"}
                onSubmit={handleSubmit(onSubmit)}
              >
                <div className="space-y-2">
                  <label
                    htmlFor="email"
                    className="block text-sm font-medium"
                  >
                    Email
                  </label>
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    {...register("email")}
                    className={
                      errors.email ? "border-destructive" : undefined
                    }
                    placeholder={demoMode ? DEMO_EMAIL : "you@example.com"}
                  />
                  {errors.email && (
                    <p className="text-sm text-destructive">
                      {errors.email.message}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="password"
                    className="block text-sm font-medium"
                  >
                    Password
                  </label>
                  <Input
                    id="password"
                    type="password"
                    autoComplete="current-password"
                    {...register("password")}
                    className={
                      errors.password ? "border-destructive" : undefined
                    }
                    placeholder={demoMode ? DEMO_PASSWORD : "Enter your password"}
                  />
                  {errors.password && (
                    <p className="text-sm text-destructive">
                      {errors.password.message}
                    </p>
                  )}
                </div>

                <Button
                  type="submit"
                  disabled={busy}
                  className="w-full font-medium"
                >
                  {isLoading ? (
                    <span className="flex items-center gap-2">
                      <Loader2Icon className="size-4 animate-spin" />
                      Signing in
                    </span>
                  ) : (
                    "Sign in"
                  )}
                </Button>
              </form>

              {demoMode ? (
                <p className="mt-6 text-xs text-muted-foreground">
                  Sign-up is disabled in the demo workspace.
                </p>
              ) : (
                <p className="mt-6 text-sm text-muted-foreground">
                  {"Don't have an account? "}
                  <Link
                    href="/register"
                    className="font-medium text-primary underline-offset-4 hover:underline"
                  >
                    Sign up
                  </Link>
                </p>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};

export default LoginForm;
