"use client";
import { useSnackbar } from "notistack";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";

import { Ring2 } from "ldrs/react";
import "ldrs/react/Ring2.css";
import React, { useState } from "react";

const LoginForm = () => {
  const { enqueueSnackbar } = useSnackbar();
  const router = useRouter();
  const [isLoading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const { email, password } = formData;

    try {
      setLoading(true);
      const res = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      if (res?.error) {
        enqueueSnackbar("Invalid email or password.", { variant: "error" });
      } else {
        enqueueSnackbar("Login successful!", { variant: "success" });
        router.push("/");
      }
    } catch (err) {
      console.error(err);
      enqueueSnackbar(err.message || "Login failed.", { variant: "error" });
    } finally {
      setLoading(false);
    }
  };
  return (
    <div className="min-h-screen bg-neutral-100 flex items-center justify-center px-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-8 space-y-6">
        <h2 className="text-3xl font-bold text-primary text-center">
          Welcome Back
        </h2>
        <p className="text-gray-600 text-center">Login to your account</p>

        <form className="space-y-4" onSubmit={handleSubmit}>
          <div>
            <label
              htmlFor="email"
              className="block text-sm font-medium text-gray-700"
            >
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={formData.email}
              onChange={handleChange}
              className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-accent"
              placeholder="you@example.com"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="block text-sm font-medium text-gray-700"
            >
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={formData.password}
              onChange={handleChange}
              className="mt-1 w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-accent"
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full bg-accent text-primary font-semibold py-2 rounded-lg hover:bg-yellow-400 transition"
          >
            {isLoading ? (
              <Ring2
                size="20"
                stroke="5"
                strokeLength="0.25"
                bgOpacity="0.1"
                speed="0.8"
                color="black"
              />
            ) : (
              "Login"
            )}
          </button>
        </form>

        <p className="text-sm text-center text-gray-500">
          Don't have an account?{" "}
          <a href="/register" className="text-accent font-medium">
            Sign up
          </a>
        </p>
      </div>
    </div>
  );
};

export default LoginForm;

// Default values shown
