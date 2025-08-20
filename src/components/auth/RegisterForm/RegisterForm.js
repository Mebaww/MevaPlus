"use client";

import axios from "axios";
import React, { useState } from "react";
import { signIn } from "next-auth/react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { registrationSchema } from "@/lib/schema/auth";
import { ModeToggle } from "@/components/mode-toggle";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";

const RegisterForm = () => {
  const [serverError, setServerError] = useState("");
  const [isSubmitting, setSubmitting] = useState(false);
const router = useRouter()
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(registrationSchema),
    mode: "onSubmit",
    defaultValues: {
      name: "",
      email: "",
      password: "",
      confirmPassword: "",
      phone: "",
      business_name: "",
      phone1: "",
      phone2: "",
    },
  });

  const onSubmit = async (data) => {
    setServerError("");
    setSubmitting(true);

    try {
      const { confirmPassword, ...dataToSend } = data;

      const res = await axios.post("/api/register", dataToSend);

      if (res.data?.message) {
        // Registration success, auto login
        const signInResult = await signIn("credentials", {
          email: data.email,
          password: data.password,
          redirect: false,
        });

        if (signInResult?.error) {
          setServerError(
            "Login failed after registration. Please try logging in manually."
          );
        } else {
          router.push("/")
        }
      }
    } catch (error) {
      if (error.response) {
        const { data } = error.response;
        if (data?.message === "Validation failed" && data.errors) {
    
          Object.values(data.errors).forEach((fieldErrors) => {
            console.error(fieldErrors);
          });
          setServerError("Please check the highlighted fields.");
        } else if (data?.message) {
          setServerError(data.message);
        } else {
          setServerError("Something went wrong during registration.");
        }
      } else if (error.request) {
        setServerError("No response from server. Please check your network.");
      } else {
        setServerError(error.message || "Registration failed.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className=" bg-background flex items-center justify-center px-4">
      <div className="bg-card rounded-2xl shadow-sm py-4 px-6 space-y-4 my-5 w-full max-w-md">
        <ModeToggle />
        <div className="text-center">
          <h2 className="text-2xl font-bold text-popover-foreground">
            Create Your Account
          </h2>
          <p className="text-muted-foreground">Please fill in the details below</p>
          {serverError && (
            <p className="text-red-500 mt-2 text-sm">{serverError}</p>
          )}
        </div>

        <form
          className="grid grid-cols-1 md:grid-cols-2 gap-6 overflow-y-auto"
          onSubmit={handleSubmit(onSubmit)}
        >
          {/* Full Name */}
          <div className="flex flex-col">
            <label className="text-sm font-medium text-muted-foreground mb-1">
              Full Name
            </label>
            <Input
              {...register("name")}
              className={`px-4 py-1.5 border rounded-lg focus:outline-none focus:ring-2 focus:ring-secondary ${
                errors.name ? "border-red-500" : "border"
              }`}
              placeholder="John Doe"
            />
            {errors.name && (
              <p className="text-red-500 text-sm mt-1">{errors.name.message}</p>
            )}
          </div>

          {/* Email */}
          <div className="flex flex-col">
            <label className="text-sm font-medium text-muted-foreground mb-1">
              Email Address
            </label>
            <Input
              {...register("email")}
              type="email"
              className={`px-4 py-1.5 border rounded-lg focus:outline-none focus:ring-2 focus:ring-secondary ${
                errors.email ? "border-red-500" : "border"
              }`}
              placeholder="john@example.com"
            />
            {errors.email && (
              <p className="text-red-500 text-sm mt-1">{errors.email.message}</p>
            )}
          </div>

          {/* Password */}
          <div className="flex flex-col">
            <label className="text-sm font-medium text-muted-foreground mb-1">
              Password
            </label>
            <Input
              {...register("password")}
              type="password"
              className={`px-4 py-1 border rounded-lg focus:outline-none focus:ring-2 focus:ring-secondary ${
                errors.password ? "border-red-500" : "border"
              }`}
              placeholder="••••••••"
            />
            {errors.password && (
              <p className="text-red-500 text-sm mt-1">{errors.password.message}</p>
            )}
          </div>

          {/* Confirm Password */}
          <div className="flex flex-col">
            <label className="text-sm font-medium text-muted-foreground mb-1">
              Confirm Password
            </label>
            <Input
              {...register("confirmPassword")}
              type="password"
              className={`px-4 py-1 border rounded-lg focus:outline-none focus:ring-2 focus:ring-secondary ${
                errors.confirmPassword ? "border-red-500" : "border"
              }`}
              placeholder="••••••••"
            />
            {errors.confirmPassword && (
              <p className="text-red-500 text-sm mt-1">
                {errors.confirmPassword.message}
              </p>
            )}
          </div>

          {/* Phone */}
          <div className="flex flex-col">
            <label className="text-sm font-medium text-muted-foreground mb-1">
              Phone Number
            </label>
            <Input
              {...register("phone")}
              type="tel"
              className={`px-4 py-1 border rounded-lg focus:outline-none focus:ring-2 focus:ring-secondary ${
                errors.phone ? "border-red-500" : "border"
              }`}
              placeholder="+251912345678"
            />
            {errors.phone && (
              <p className="text-red-500 text-sm mt-1">{errors.phone.message}</p>
            )}
          </div>

          {/* Business Name */}
          <div className="flex flex-col">
            <label className="text-sm font-medium text-muted-foreground mb-1">
              Business Name
            </label>
            <Input
              {...register("business_name")}
              className={`px-4 py-1 border rounded-lg focus:outline-none focus:ring-2 focus:ring-secondary ${
                errors.business_name ? "border-red-500" : "border"
              }`}
              placeholder="MevaPlus Ltd."
            />
            {errors.business_name && (
              <p className="text-red-500 text-sm mt-1">
                {errors.business_name.message}
              </p>
            )}
          </div>

          {/* Phone 1 */}
          <div className="flex flex-col">
            <label className="text-sm font-medium text-muted-foreground mb-1">
              Business Phone 1
            </label>
            <Input
              {...register("phone1")}
              type="tel"
              className={`px-4 py-1 border rounded-lg focus:outline-none focus:ring-2 focus:ring-secondary ${
                errors.phone1 ? "border-red-500" : "border"
              }`}
              placeholder="09xxxxxxx"
            />
            {errors.phone1 && (
              <p className="text-red-500 text-sm mt-1">{errors.phone1.message}</p>
            )}
          </div>

          {/* Phone 2 */}
          <div className="flex flex-col">
            <label className="text-sm font-medium text-muted-foreground mb-1">
              Business Phone 2
            </label>
            <Input
              {...register("phone2")}
              type="tel"
              className={`px-4 py-1 border rounded-lg focus:outline-none focus:ring-2 focus:ring-secondary ${
                errors.phone2 ? "border-red-500" : "border"
              }`}
              placeholder="09xxxxxxx"
            />
            {errors.phone2 && (
              <p className="text-red-500 text-sm mt-1">{errors.phone2.message}</p>
            )}
          </div>

          {/* Submit Button */}
          <Button
            variant="secondary"
            type="submit"
            className="w-full col-span-1 md:col-span-2 font-semibold py-3 rounded-lg transition mt-4"
            disabled={isSubmitting}
          >
            {isSubmitting ? "Loading ..." : "Register"}
          </Button>
        </form>

        <p className="text-sm text-center text-muted-foreground mt-2 cursor-pointer">
          Already have an account?{" "}
          <a href="/login" className="text-secondary font-medium">
            Login
          </a>
        </p>
      </div>
    </div>
  );
};

export default RegisterForm;
