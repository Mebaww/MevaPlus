"use client";

import axios from "axios";
import React, { useEffect } from "react";
import { signIn } from "next-auth/react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { registrationSchema } from "@/lib/schema/auth";
import toast from "react-hot-toast";
import { ModeToggle } from "@/components/mode-toggle";

const RegisterForm = () => {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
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

  useEffect(() => {
    if (Object.keys(errors).length > 0) {
      Object.values(errors).forEach((error) => {
        if (error?.message) {
          toast.error(error.message);
        }
      });
    }
  }, [errors]);

  const onSubmit = async (data) => {
    try {
      const { confirmPassword, ...dataToSend } = data;

      const res = await axios.post("/api/register", dataToSend);

      if (res.data?.message) {
        toast.success(res.data.message);
      } else {
        toast.success("Registration successful!");
      }

      const signInResult = await signIn("credentials", {
        email: data.email,
        password: data.password,
        callbackUrl: "/login",
      });

      if (signInResult?.error) {
        toast.error("Login failed after registration. Please try logging in manually.");
      }
    } catch (error) {
      let errorMessage = "Something went wrong during registration.";

      if (error.response) {
        const { data } = error.response;
        if (typeof data === "object") {
          if (data.message === "Validation failed" && data.errors) {
            Object.values(data.errors).forEach((fieldErrors) => {
              if (Array.isArray(fieldErrors)) {
                fieldErrors.forEach((msg) => toast.error(msg));
              }
            });
            return;
          } else if (data.message) {
            errorMessage = data.message;
          }
        } else if (typeof data === "string") {
          errorMessage = data;
        } else if (error.message) {
          errorMessage = error.message;
        }
      } else if (error.request) {
        errorMessage = "No response from server. Please check your network connection.";
      } else {
        errorMessage = error.message;
      }

      toast.error(errorMessage);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4">
      <div className="bg-card max-h-4/5 rounded-2xl shadow-sm py-4 px-6 space-y-2 my-5">
        <ModeToggle />
        <div className="text-center">
          <h2 className="text-2xl font-bold text-primary">Create Your Account</h2>
          <p className="text-muted-foreground">Please fill in the details below</p>
        </div>

        <form
          className="grid grid-cols-1 md:grid-cols-2 gap-6"
          onSubmit={handleSubmit(onSubmit)}
        >
          {/* NAME */}
          <div className="flex flex-col">
            <label className="text-sm font-medium text-muted-foreground mb-1">Full Name</label>
            <input
              {...register("name")}
              className="px-4 py-1.5 border  rounded-lg focus:outline-none focus:ring-2 focus:ring-secondary"
              placeholder="John Doe"
            />
          </div>

          {/* EMAIL */}
          <div className="flex flex-col">
            <label className="text-sm font-medium text-muted-foreground mb-1">Email Address</label>
            <input
              {...register("email")}
              type="email"
              className="px-4 py-1.5 border  rounded-lg focus:outline-none focus:ring-2 focus:ring-secondary"
              placeholder="john@example.com"
            />
          </div>

          {/* PASSWORD */}
          <div className="flex flex-col">
            <label className="text-sm font-medium text-muted-foreground mb-1">Password</label>
            <input
              {...register("password")}
              type="password"
              className="px-4 py-1 border  rounded-lg focus:outline-none focus:ring-2 focus:ring-secondary"
              placeholder="••••••••"
            />
          </div>

          {/* CONFIRM PASSWORD */}
          <div className="flex flex-col">
            <label className="text-sm font-medium text-muted-foreground mb-1">Confirm Password</label>
            <input
              {...register("confirmPassword")}
              type="password"
              className="px-4 py-1 border  rounded-lg focus:outline-none focus:ring-2 focus:ring-secondary"
              placeholder="••••••••"
            />
          </div>

          {/* PHONE */}
          <div className="flex flex-col">
            <label className="text-sm font-medium text-muted-foreground mb-1">Phone Number</label>
            <input
              {...register("phone")}
              type="tel"
              className="px-4 py-1 border  rounded-lg focus:outline-none focus:ring-2 focus:ring-secondary"
              placeholder="+251912345678"
            />
          </div>

          {/* BUSINESS NAME */}
          <div className="flex flex-col">
            <label className="text-sm font-medium text-muted-foreground mb-1">Business Name</label>
            <input
              {...register("business_name")}
              type="text"
              className="px-4 py-1 border  rounded-lg focus:outline-none focus:ring-2 focus:ring-secondary"
              placeholder="MevaPlus Ltd."
            />
          </div>

          {/* PHONE 1 */}
          <div className="flex flex-col">
            <label className="text-sm font-medium text-muted-foreground mb-1">Business Phone 1</label>
            <input
              {...register("phone1")}
              type="tel"
              className="px-4 py-1 border  rounded-lg focus:outline-none focus:ring-2 focus:ring-secondary"
              placeholder="09xxxxxxx"
            />
          </div>

          {/* PHONE 2 */}
          <div className="flex flex-col">
            <label className="text-sm font-medium text-muted-foreground mb-1">Business Phone 2</label>
            <input
              {...register("phone2")}
              type="tel"
              className="px-4 py-1 border  rounded-lg focus:outline-none focus:ring-2 focus:ring-secondary"
              placeholder="09xxxxxxx"
            />
          </div>

          {/* SUBMIT BUTTON */}
          <button
            type="submit"
            className="w-full col-span-1 md:col-span-2 cursor-pointer bg-secondary text-primary font-semibold py-3 rounded-lg hover:bg-yellow-400 transition mt-4"
            disabled={isSubmitting}
          >
            {isSubmitting ? "Loading ..." : "Register"}
          </button>
        </form>

        <p className="text-sm text-center text-muted-foreground cursor-pointer">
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
