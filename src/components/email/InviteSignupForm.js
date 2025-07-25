"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { inviteSignupSchema } from "@/lib/schema/auth";
import { useRouter } from "next/navigation";
import { toast } from "react-hot-toast";
import axios from "axios";

export default function InviteSignupForm({ invite }) {
  const router = useRouter();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(inviteSignupSchema),
    mode: "onSubmit",
    defaultValues: {
      name: "",
      phone: "",
      password: "",
      confirmInfo: false,
    },
  });

  const onSubmit = async (data) => {
    try {
      const payload = { ...data, email: invite.email };
      await axios.post("/api/admin/invite/register", payload);

      toast.success("Account created! You can now log in.");
      router.push("/login");
    } catch (err) {
      const message =
        err?.response?.data?.error || "Registration failed. Please try again.";
      toast.error(message);
    }
  };

  return (
    <div className="h-screen flex items-center justify-center py-10 bg-neutral-100 px-4">
      <div className="bg-white rounded-2xl shadow-lg px-6 max-w-md w-full py-4">
        <div className="text-center">
          {invite.restaurantLogo && (
            <img
              src={invite.restaurantLogo}
              alt="Restaurant Logo"
              className="max-h-10 mx-auto"
            />
          )}
          <h2 className="text-2xl font-bold text-primary">
            Join {invite.restaurantName}
          </h2>
          <p className="text-gray-600">
            as a <strong className="text-accent">{invite.role}</strong>
          </p>
        </div>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-3 mt-4">
          {/* Email (readonly) */}
          <div>
            <label className="block text-sm">Email</label>
            <input
              type="email"
              value={invite.email}
              disabled
              className="w-full bg-gray-100 border border-neutral-500 px-4 py-1.5 rounded-lg"
            />
          </div>

          {/* Name */}
          <div>
            <label className="block text-sm">Name</label>
            <input
              {...register("name")}
              className="w-full border border-neutral-500 px-4 py-1.5 rounded-lg"
              placeholder="Your full name"
            />
            {errors.name && (
              <p className="text-sm text-red-500 mt-1">{errors.name.message}</p>
            )}
          </div>

          {/* Phone */}
          <div>
            <label className="block text-sm">Phone</label>
            <input
              {...register("phone")}
              className="w-full border border-neutral-500 px-4 py-1.5 rounded-lg"
              placeholder="09..."
            />
            {errors.phone && (
              <p className="text-sm text-red-500 mt-1">{errors.phone.message}</p>
            )}
          </div>

          {/* Password */}
          <div>
            <label className="block text-sm">Password</label>
            <input
              type="password"
              {...register("password")}
              className="w-full border border-neutral-500 px-4 py-1.5 rounded-lg"
              placeholder="••••••••"
            />
            {errors.password && (
              <p className="text-sm text-red-500 mt-1">{errors.password.message}</p>
            )}
          </div>

          {/* Checkbox */}
          <div className="flex items-center space-x-2 text-sm text-gray-700">
            <input
              type="checkbox"
              {...register("confirmInfo")}
              id="confirmInfo"
            />
            <label htmlFor="confirmInfo">
              I confirm the phone number is accurate
            </label>
          </div>
          {errors.confirmInfo && (
            <p className="text-sm text-red-500 mt-1">{errors.confirmInfo.message}</p>
          )}

          {/* Submit */}
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full bg-accent text-primary font-semibold py-1.5 mt-3 rounded-xl hover:bg-yellow-500 transition"
          >
            {isSubmitting ? "Creating account..." : "Create Account"}
          </button>
        </form>
      </div>
    </div>
  );
}
