"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { inviteSignupSchema } from "@/lib/schema/auth";
import { useRouter } from "next/navigation";
import { toast } from "react-hot-toast";
import axios from "axios";
import { ModeToggle } from "../mode-toggle";
import { Input } from "../ui/input";
import { Button } from "../ui/button";
import Image from "next/image";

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
      confirmPassword: "",
      pinCode: null,
      confirmInfo: false,
    },
  });

  const onSubmit = async (data) => {
    try {
      const payload = { ...data, token: invite.token };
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
    <div className="h-screen flex items-center justify-center bg-background px-4">
      <div className="bg-card rounded-2xl shadow-lg px-6 max-w-md w-full pb-6">
        <ModeToggle />
        <div className="text-center">
          <div className="relative h-10 w-10 mx-auto">
            {/* Add a container with dimensions and position:relative */}
            <Image
              src={invite.restaurantLogo}
              alt="Restaurant Logo"
              fill
              className="object-cover rounded-full"
            />
          </div>
          <h2 className="text-2xl font-bold text-popover-foreground">
            Join {invite.restaurantName}
          </h2>
          <p className="text-muted-foreground ">
            as a <strong className="text-secondary">{invite.role}</strong>
          </p>
        </div>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
          {/* Email (readonly) */}
          <div>
            <label className="block text-sm">Email</label>
            <Input
              type="email"
              value={invite.email}
              disabled
              className="w-full px-4 py-1 rounded-lg"
            />
          </div>

          {/* Name */}
          <div>
            <label className="block text-sm">Name</label>
            <Input
              {...register("name")}
              className="w-full border  px-4 py-1 rounded-lg"
              placeholder="Your first name"
            />
            {errors.name && (
              <p className="text-sm text-red-500 mt-1">{errors.name.message}</p>
            )}
          </div>

          {/* Phone */}
          <div>
            <label className="block text-sm">Phone</label>
            <Input
              {...register("phone")}
              type={"tel"}
              className="w-full border  px-4 py-1 rounded-lg"
              placeholder="09..."
            />
            {errors.phone && (
              <p className="text-sm text-red-500 mt-1">
                {errors.phone.message}
              </p>
            )}
          </div>
          {/* Password */}
          <div className="flex gap-4">
            <div>
              <label className="block text-sm">Password</label>
              <Input
                type="password"
                {...register("password")}
                className="w-full border  px-4 py-1.5 rounded-lg"
                placeholder="••••••••"
              />
              {errors.password && (
                <p className="text-sm text-red-500 mt-1">
                  {errors.password.message}
                </p>
              )}
            </div>
            <div>
              <label className="block text-sm">Confirm Password</label>
              <Input
                type="password"
                {...register("confirmPassword")}
                className="w-full border  px-4 py-1.5 rounded-lg"
                placeholder="••••••••"
              />
              {errors.confirmPassword && (
                <p className="text-sm text-red-500 mt-1">
                  {errors.confirmPassword.message}
                </p>
              )}
            </div>
          </div>
          {/* PIN Code */}
          {invite.role !== "manager" && (
            <>
              <div className="py-1">
                <Input
                  type={"number"}
                  max={9999}
                  {...register("pinCode")}
                  placeholder="Enter your 4-digit PIN"
                />
                {errors.pinCode && (
                  <p className="text-sm text-red-500 mt-1">
                    {errors.pinCode.message}
                  </p>
                )}
              </div>
            </>
          )}

          {/* Checkbox */}
          <div className="flex items-center space-x-2 pt-2 mx-1 text-sm text-foreground">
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
            <p className="text-sm text-red-500 mt-1">
              {errors.confirmInfo.message}
            </p>
          )}

          {/* Submit */}
          <Button
            size={"lg"}
            type="submit"
            disabled={isSubmitting}
            className="w-full  font-semibold py-1.5  rounded-xl transition"
          >
            {isSubmitting ? "Creating account..." : "Create Account"}
          </Button>
        </form>
      </div>
    </div>
  );
}
