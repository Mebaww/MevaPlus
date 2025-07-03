
import { z } from 'zod';

export const registrationSchema = z.object({
  name: z.string()
    .min(2, "Name must be at least 2 characters.")
    .max(50, "Name cannot exceed 50 characters.")
    .trim(),

  email: z.string()
    .email("Invalid email address.")
    .max(100, "Email cannot exceed 100 characters.")
    .toLowerCase()
    .trim(),

  password: z.string()
    .min(8, "Password must be at least 8 characters.")
    .max(50, "Password cannot exceed 50 characters.")
    .regex(/[a-z]/, "Password must contain at least one lowercase letter.")
    .regex(/[A-Z]/, "Password must contain at least one uppercase letter.")
    .regex(/[0-9]/, "Password must contain at least one number."),

  confirmPassword: z.string() // ADDED THIS FIELD
    .min(1, "Confirm Password is required."),

  phone: z.string()
    .min(10, "Phone number must be at least 10 digits.") // Keep 10 or adjust as needed for your region
    .max(15, "Phone number cannot exceed 15 digits.")
    .regex(/^\+?[0-9]+$/, "Invalid phone number format. Only digits and optional '+' allowed."),

  business_name: z.string()
    .min(2, "Business name must be at least 2 characters.")
    .max(100, "Business name cannot exceed 100 characters.")
    .trim(),

  phone1: z.string()
    .min(10, "Business Phone 1 must be at least 10 digits.") // <-- Changed from 7 to 10 for consistency
    .max(15, "Business Phone 1 cannot exceed 15 digits.")
    .regex(/^\+?[0-9]+$/, "Invalid phone1 format. Only digits and optional '+' allowed."),

  phone2: z.string()
    .max(15, "Business Phone 2 cannot exceed 15 digits.")
    .regex(/^\+?[0-9]*$/, "Invalid phone2 format. Only digits and optional '+' allowed.")
    .optional()
    .or(z.literal("")),
})

//confirm password
.refine((data) => data.password === data.confirmPassword, {
  message: "Passwords do not match.",
  path: ["confirmPassword"],
});

export const loginSchema = z.object({
  email: z.string()
    .email("Invalid email address.")
    .max(100, "Email cannot exceed 100 characters.")
    .toLowerCase()
    .trim(),
  password: z.string()
    .min(1, "Password is required."), // Basic check for presence
});

export const inviteRegistrationSchema = z.object({
  name: z.string()
    .min(2, "Name must be at least 2 characters.")
    .max(50, "Name cannot exceed 50 characters.")
    .trim(),

  phone: z.string()
    .min(10, "Phone number must be at least 10 digits.") // Keep 10 or adjust as needed for your region
    .max(15, "Phone number cannot exceed 15 digits.")
    .regex(/^\+?[0-9]+$/, "Invalid phone number format. Only digits and optional '+' allowed."),

  password: z.string()
    .min(8, "Password must be at least 8 characters.")
    .max(50, "Password cannot exceed 50 characters.")
    .regex(/[a-z]/, "Password must contain at least one lowercase letter.")
    .regex(/[A-Z]/, "Password must contain at least one uppercase letter.")
    .regex(/[0-9]/, "Password must contain at least one number."),

  email: z.string()
    .email("Invalid email address.")
    .max(100, "Email cannot exceed 100 characters.")
    .toLowerCase()
    .trim(),
});