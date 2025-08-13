"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { loginSchema } from "@/lib/schema/auth";
import toast from "react-hot-toast";
import { ModeToggle } from "@/components/mode-toggle";
import { Button } from "@/components/ui/button";

const LoginForm = () => {
  const router = useRouter();
  const [isLoading, setLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(loginSchema),
    mode: "onSubmit",
  });

  const onSubmit = async (data) => {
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
      toast.error(typeof err === "string" ? err : err?.message || "Login failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4">
      <div className="bg-card border rounded-2xl shadow-2xl w-full max-w-md p-8 space-y-2">
         <div className="bottom-0">
            <ModeToggle />
      </div>
        <h2 className="text-3xl font-bold text-primary  text-center">
          Welcome Back
        </h2>
        <p className="text-muted-foreground text-center">Login to your account</p>
        <form className="space-y-4" onSubmit={handleSubmit(onSubmit)}>
          <div>
            <label
              htmlFor="email"
              className="block text-sm font-medium text-muted-foreground"
            >
              Email
            </label>
            <input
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
              <p className="text-red-500 text-sm mt-1">{errors.email.message}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="password"
              className="block text-sm font-medium text-muted-foreground"
            >
              Password
            </label>
            <input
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
              <p className="text-red-500 text-sm mt-1">{errors.password.message}</p>
            )}
          </div>

          <Button
          variant={''}
            type="submit"
            disabled={isLoading}
            className="w-full bg-secondary text-primary font-semibold py-2 rounded-lg hover:bg-yellow-400 transition"
          >
            {isLoading ? "Loading..." : "Login"}
          </Button>
        </form>

        <p className="text-sm text-center text-muted-foreground">
          {"Don't have an account? "}
          <a href="/register" className="text-secondary font-medium">
            Sign up
          </a>
        </p>
      </div>
     
    </div>
  );
};

export default LoginForm;
