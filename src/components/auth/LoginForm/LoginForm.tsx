"use client";

import React, { useState } from "react";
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
import { Loader2Icon, LogInIcon } from "lucide-react";
import Link from "next/link";

type LoginFormValues = z.infer<typeof loginSchema>;

const LoginForm = () => {
  const router = useRouter();
  const [isLoading, setLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    mode: "onSubmit",
  });

  const onSubmit = async (data: LoginFormValues) => {
    try {
      setLoading(true);

      const res = await signIn("credentials", {
        email: data.email,
        password: data.password,
        redirect: false,
      });

      if (res?.error) {
        toast.error(res.error || "Invalid email or password.");
        return;
      }

      toast.success("Login successful!");
      router.push("/");
    } catch (err) {
      console.error(err);
      toast.error(
        err instanceof Error ? err.message : "Login failed."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4">
      <div className="bg-card border rounded-2xl shadow-2xl w-full max-w-md px-8 py-5 ">
        <div className="bottom-0">
          <ModeToggle />
        </div>
        <h2 className="text-3xl font-bold text-popover-foreground  text-center">
          Welcome Back
        </h2>
        <p className="text-muted-foreground text-center">
          Login to your account
        </p>
        <form className="space-y-5" onSubmit={handleSubmit(onSubmit)}>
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
            disabled={isLoading}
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

        <p className="text-sm text-center mt-4 text-muted-foreground">
          {"Don't have an account? "}
          <Link href="/register" className="text-secondary font-medium cursor-pointer">
            Sign up
          </Link>
        </p>
      </div>
    </div>
  );
};

export default LoginForm;
