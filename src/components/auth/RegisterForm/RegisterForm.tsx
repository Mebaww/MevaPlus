"use client";

import { api } from "@/lib/api-client";
import React, { useState } from "react";
import { signIn } from "next-auth/react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { registrationSchema } from "@/lib/schema/auth";
import { ModeToggle } from "@/components/mode-toggle";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import toast from "react-hot-toast";
import Image from "next/image";
import { getApiErrorMessage } from "@/lib/api-client";
import type { RegisterResponse } from "@/types/api-contracts";

type RegistrationFormValues = z.infer<typeof registrationSchema>;
type RegistrationField = keyof RegistrationFormValues;

interface StepDefinition {
  title: string;
  description: string;
  fields: RegistrationField[];
}

const RegisterForm = () => {
  const [currentStep, setCurrentStep] = useState(1);
  const [serverError, setServerError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);

  const router = useRouter();

  const {
    register,
    handleSubmit,
    formState: { errors },
    trigger,
  } = useForm<RegistrationFormValues>({
    resolver: zodResolver(registrationSchema),
    mode: "onChange",
    defaultValues: {
      name: "",
      email: "",
      password: "",
      confirmPassword: "",
      personalPhone: "",
      restaurantName: "",
      primaryPhone: "",
      secondaryPhone: "",
    },
  });

  const steps: StepDefinition[] = [
    {
      title: "Create Your Account",
      description: "Start with your basic information",
      fields: ["name", "email", "password", "confirmPassword"],
    },
    {
      title: "Restaurant Details",
      description: "Tell us about your business",
      fields: [
        "personalPhone",
        "restaurantName",
        "primaryPhone",
        "secondaryPhone",
      ],
    },
    {
      title: "Upload Logo (Optional)",
      description: "Add your restaurant logo for branding",
      fields: [],
    },
  ];

  const formFields: Record<
    RegistrationField,
    { label: string; type: string; placeholder: string }
  > = {
    name: { label: "Full Name", type: "text", placeholder: "Your full name" },
    email: { label: "Email Address", type: "email", placeholder: "john@example.com" },
    password: { label: "Password", type: "password", placeholder: "••••••••" },
    confirmPassword: { label: "Confirm Password", type: "password", placeholder: "••••••••" },
    personalPhone: { label: "Personal Phone", type: "tel", placeholder: "+251912345678" },
    restaurantName: { label: "Restaurant Name", type: "text", placeholder: "Your restaurant name" },
    primaryPhone: { label: "Primary Phone", type: "tel", placeholder: "0912345678" },
    secondaryPhone: { label: "Secondary Phone (Optional)", type: "tel", placeholder: "0912345679" },
  };

  const progressPercentage = (currentStep / steps.length) * 100;

  // Navigation
  const handleNext = async () => {
    const currentFields = steps[currentStep - 1].fields;
    const isValid = await trigger(currentFields);
    if (isValid) setCurrentStep((prev) => prev + 1);
  };

  const handleBack = () => setCurrentStep((prev) => prev - 1);

  // Logo handling
  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLogoFile(file);
    setLogoPreview(URL.createObjectURL(file));
  };

  const handleRemoveLogo = () => {
    setLogoFile(null);
    setLogoPreview(null);
  };

  // Final submission
  const handleRegistration = async (data: RegistrationFormValues) => {
    setServerError("");
    setIsSubmitting(true);

    try {
      const formData = new FormData();
      formData.append("data", JSON.stringify(data));
      if (logoFile) formData.append("logo", logoFile);

      await api.post<RegisterResponse, FormData>("/api/register", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      toast.success("Registration complete!");

      // Auto-login
      const signInResult = await signIn("credentials", {
        email: data.email,
        password: data.password,
        redirect: false,
      });

      if (signInResult?.error) {
        setServerError("Registration successful! Please log in manually.");
      } else {
        router.push("/");
      }
    } catch (err) {
      setServerError(
        getApiErrorMessage(err, "Registration failed. Please try again.")
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-background flex items-center justify-center px-4 min-h-screen">
      <div className="bg-card rounded-2xl shadow-sm my-6 py-6 px-8 space-y-6 w-full max-w-md">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-primary-foreground text-sm font-medium">
              {currentStep}
            </div>
            <span className="text-sm text-muted-foreground">
              Step {currentStep} of {steps.length}
            </span>
          </div>
          <ModeToggle />
        </div>

        {/* Progress */}
        <div className="w-full bg-muted rounded-full h-2">
          <div
            className="bg-secondary h-2 rounded-full transition-all duration-300"
            style={{ width: `${progressPercentage}%` }}
          />
        </div>

        {/* Step Content */}
        <div className="space-y-2">
          <h2 className="text-2xl font-bold text-popover-foreground">
            {steps[currentStep - 1].title}
          </h2>
          <p className="text-sm text-muted-foreground">
            {steps[currentStep - 1].description}
          </p>
        </div>

        {/* Server Error */}
        {serverError && (
          <div className="bg-destructive/15 text-destructive text-sm p-3 rounded-lg">
            {serverError}
          </div>
        )}

        {/* Form Fields */}
        {currentStep < 3 && (
          <div className="grid grid-cols-1 gap-4">
            {steps[currentStep - 1].fields.map((field) => (
              <div key={field} className="flex flex-col">
                <label className="text-sm font-medium text-muted-foreground mb-2">
                  {formFields[field].label}
                </label>
                <Input
                  {...register(field)}
                  type={formFields[field].type}
                  placeholder={formFields[field].placeholder}
                  disabled={isSubmitting}
                />
                {errors[field] && (
                  <p className="text-destructive text-xs mt-1">
                    {errors[field]?.message}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Step 3: Logo Upload */}
        {currentStep === 3 && (
          <div className="flex flex-col items-center space-y-4">
            <label
              htmlFor="logoUpload"
              className={`flex flex-col items-center justify-center w-full h-32 border-2 border-dashed rounded-lg cursor-pointer ${
                logoPreview ? "border-green-500" : "border-muted"
              } hover:border-secondary transition-colors`}
            >
              {logoPreview ? (
                <Image
                  src={logoPreview}
                  alt="Logo Preview"
                  width={128}
                  height={128}
                  unoptimized
                  className="h-full w-full object-contain rounded-lg"
                />
              ) : (
                <div className="flex flex-col items-center justify-center text-muted-foreground">
                  <span className="text-lg font-medium">Drag & Drop your logo</span>
                  <span className="text-sm">or click to select</span>
                </div>
              )}
              <input
                id="logoUpload"
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleLogoChange}
                disabled={isSubmitting}
              />
            </label>
            {logoPreview && (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={handleRemoveLogo}
                disabled={isSubmitting}
              >
                Remove Logo
              </Button>
            )}
            <p className="text-sm text-muted-foreground text-center">
              You can skip this step if you want.
            </p>
          </div>
        )}

        {/* Navigation Buttons */}
        <div className="flex gap-3 pt-4">
          {currentStep > 1 && (
            <Button
              type="button"
              variant="outline"
              onClick={handleBack}
              disabled={isSubmitting}
              className="flex-1 gap-2"
            >
              <ChevronLeft className="h-4 w-4" /> Back
            </Button>
          )}
          {currentStep < steps.length ? (
            <Button
              type="button"
              onClick={handleNext}
              disabled={isSubmitting}
              className="flex-1 gap-2"
            >
              Next <ChevronRight className="h-4 w-4" />
            </Button>
          ) : (
            <Button
              type="button"
              onClick={handleSubmit(handleRegistration)}
              disabled={isSubmitting}
              className="flex-1"
            >
              {isSubmitting ? "Creating Account..." : "Create Account"}
            </Button>
          )}
        </div>

        {/* Login Link */}
        <div className="text-center pt-4 border-t border-border">
          <p className="text-sm text-muted-foreground">
            Already have an account?{" "}
            <a
              href="/login"
              className="text-secondary font-medium hover:underline transition-colors"
            >
              Sign In
            </a>
          </p>
        </div>
      </div>
    </div>
  );
};

export default RegisterForm;
