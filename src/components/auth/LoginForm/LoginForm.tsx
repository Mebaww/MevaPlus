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
import {
  Copy,
  Eye,
  KeyRound,
  Loader2Icon,
  LogInIcon,
  Mail,
  Sparkles,
} from "lucide-react";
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
  icon: React.ReactNode;
  onCopy: (value: string, label: string) => void;
}

function CredentialRow({ label, value, icon, onCopy }: CredentialRowProps) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-lg border bg-background p-2.5">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="shrink-0 text-primary dark:text-secondary">{icon}</span>
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className="truncate font-mono text-sm font-semibold">{value}</p>
        </div>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="shrink-0"
        onClick={() => onCopy(value, label)}
        aria-label={`Copy ${label.toLowerCase()}`}
      >
        <Copy className="size-4" />
      </Button>
    </div>
  );
}

const LoginForm = ({ demoMode = false, autoDemo = false }: LoginFormProps) => {
  const router = useRouter();
  const [isLoading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const autoDemoStarted = useRef(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    mode: "onSubmit",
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
        toast.success("Welcome to the MevaPlus demo!");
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
    <div className="min-h-screen bg-background flex items-center justify-center px-4 py-6">
      <div className="bg-card border rounded-2xl shadow-2xl w-full max-w-md px-8 py-5 ">
        <div className="bottom-0">
          <ModeToggle />
        </div>
        <h2 className="text-3xl font-bold text-popover-foreground  text-center">
          {demoMode ? "Try MevaPlus" : "Welcome Back"}
        </h2>
        <p className="text-muted-foreground text-center">
          {demoMode
            ? "Explore a live restaurant workspace with sample data."
            : "Login to your account"}
        </p>

        {demoMode && (
          <div className="mt-5 space-y-3">
            <Button
              type="button"
              onClick={handleDemoLogin}
              disabled={busy}
              className="w-full font-semibold py-2 rounded-lg transition"
            >
              {demoLoading ? (
                <span className="flex items-center gap-2">
                  <Loader2Icon className="animate-spin" />
                  Opening demo…
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <Sparkles className="size-4" />
                  Enter live demo
                </span>
              )}
            </Button>

            <div className="flex items-center gap-3">
              <span className="h-px flex-1 bg-border" />
              <span className="text-xs text-muted-foreground">
                or sign in manually
              </span>
              <span className="h-px flex-1 bg-border" />
            </div>

            <div className="space-y-2">
              <CredentialRow
                label="Email"
                value={DEMO_EMAIL}
                icon={<Mail className="size-4" />}
                onCopy={copyToClipboard}
              />
              <CredentialRow
                label="Password"
                value={DEMO_PASSWORD}
                icon={<KeyRound className="size-4" />}
                onCopy={copyToClipboard}
              />
            </div>

            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <Eye className="size-3.5" />
                Shared account — feel free to click around.
              </span>
              <button
                type="button"
                onClick={fillDemoFields}
                className="font-medium text-secondary hover:underline"
              >
                Fill fields
              </button>
            </div>
          </div>
        )}

        <form className="space-y-5 mt-5" onSubmit={handleSubmit(onSubmit)}>
          <div>
            <label
              htmlFor="email"
              className="block text-sm font-medium text-muted-foreground"
            >
              Email
            </label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              {...register("email")}
              className={`mt-1 w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-secondary ${
                errors.email ? "border-red-500" : "border"
              }`}
              placeholder="you@example.com"
            />
            {errors.email && (
              <p className="text-red-500 text-sm mt-1">
                {errors.email.message}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="password"
              className="block text-sm font-medium text-muted-foreground"
            >
              Password
            </label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              {...register("password")}
              className={`mt-1 w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-secondary ${
                errors.password ? "border-red-500" : "border"
              }`}
              placeholder="••••••••"
            />
            {errors.password && (
              <p className="text-red-500 text-sm mt-1">
                {errors.password.message}
              </p>
            )}
          </div>

          <Button
            variant={"secondary"}
            type="submit"
            disabled={busy}
            className="w-full   font-semibold py-2 rounded-lg  transition"
          >
            {isLoading ? (
              <div className="flex items-center gap-2">
                <Loader2Icon className="animate-spin" />
              </div>
            ) : (
              <div className="flex items-center gap-2 w-full justify-center">
                {" "}
                login <LogInIcon />{" "}
              </div>
            )}
          </Button>
        </form>

        {demoMode ? (
          <p className="text-xs text-center mt-4 text-muted-foreground">
            Sign-up is disabled in the demo workspace.
          </p>
        ) : (
          <p className="text-sm text-center mt-4 text-muted-foreground">
            {"Don't have an account? "}
            <Link
              href="/register"
              className="text-secondary font-medium cursor-pointer"
            >
              Sign up
            </Link>
          </p>
        )}
      </div>
    </div>
  );
};

export default LoginForm;
