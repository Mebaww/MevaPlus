"use client";

import { useState } from "react";
import axios from "axios";
import { useSnackbar } from "notistack";
import { useRouter } from "next/navigation";

export default function InviteSignupForm({ invite }) {
  const { enqueueSnackbar } = useSnackbar();
  const router = useRouter();

  const [formData, setFormData] = useState({
    name: "",
    phone: "",
    password: "",
    confirmInfo: false,
  });
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.confirmInfo) {
      enqueueSnackbar("Please confirm your phone number is accurate.", { variant: "warning" });
      return;
    }

    try {
      setLoading(true);
      await axios.post("/api/invite/register", {
        ...formData,
        email: invite.email,
      });

      enqueueSnackbar("Account created! You can now log in.", { variant: "success" });
      router.push("/login");
    } catch (err) {
      enqueueSnackbar(err.response?.data?.error || "Registration failed.", { variant: "error" });
    } finally {
      setLoading(false);
    }
  };
  return (
    <div className="h-screen flex items-center justify-center py-10 bg-neutral-100 px-4">
      <div className="bg-white rounded-2xl shadow-lg px-6 max-w-md w-full py-4">
        <div className="text-center">
          {invite.restaurantLogo && (
            <img src={invite.restaurantLogo} alt="Restaurant Logo" className="max-h-10 mx-auto " />
          )}
          <h2 className="text-2xl font-bold text-primary">Join {invite.restaurantName}</h2>
          <p className="text-gray-600">as a <strong className="text-accent">{invite.role}</strong></p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-sm">Email</label>
            <input
              type="email"
              value={invite.email}
              disabled
              className="w-full bg-gray-100 border border-neutral-500  border-neutral-500-gray-300 px-4 py-1.5 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-sm">Name</label>
            <input
              name="name"
              value={formData.name}
              onChange={handleChange}
              required
              className="w-full border border-neutral-500  px-4 py-1.5 rounded-lg"
              placeholder="Your full name"
            />
          </div>
          <div>
            <label className="block text-sm">Phone</label>
            <input
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              required
              className="w-full border border-neutral-500 px-4 py-1.5 rounded-lg"
              placeholder="09..."
            />
          </div>
          <div>
            <label className="block text-sm">Password</label>
            <input
              name="password"
              type="password"
              value={formData.password}
              onChange={handleChange}
              required
              className="w-full border border-neutral-500 px-4 py-1.5 rounded-lg mb-4"
              placeholder="••••••••"
            />
          </div>
          <div className="flex items-center space-x-2 text-sm text-gray-700">
            <input
              type="checkbox"
              name="confirmInfo"
              checked={formData.confirmInfo}
              onChange={handleChange}
            />
            <span>I confirm the phone number is accurate</span>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-accent text-primary font-semibold py-1.5 mt-3 rounded-xl hover:bg-yellow-500 cursor-pointer transition"
          >
            {loading ? "Creating account..." : "Create Account"}
          </button>
        </form>
      </div>
    </div>
  );
}
