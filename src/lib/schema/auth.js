import { z } from "zod";

/**  Shared field validators */
const name = z
  .string()
  .min(2, "Name must be at least 2 characters.")
  .max(50, "Name cannot exceed 50 characters.")
  .trim();

const email = z
  .string()
  .email("Invalid email address.")
  .max(100, "Email cannot exceed 100 characters.")
  .toLowerCase()
  .trim();

const password = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(50, "Password cannot exceed 50 characters.")
  .regex(/[A-Z]/, "Password must contain at least one uppercase letter.")
  .regex(/[0-9]/, "Password must contain at least one number.")
  .regex(
    /[^a-zA-Z0-9]/,
    "Password must contain at least one special character."
  ); // This is important!

const phone = z
  .string()
  .min(10, "Phone number must be at least 10 digits.")
  .max(15, "Phone number cannot exceed 15 digits.")
  .regex(
    /^\+?[0-9]+$/,
    "Invalid phone number format. Only digits and optional '+' allowed."
  );

const phoneOptional = z
  .string()
  .max(15, "Business Phone 2 cannot exceed 15 digits.")
  .regex(
    /^\+?[0-9]*$/,
    "Invalid phone2 format. Only digits and optional '+' allowed."
  )
  .optional()
  .or(z.literal(""));

/**  Frontend Registration Schema */
export const registrationSchema = z
  .object({
    name,
    email,
    password,
    confirmPassword: z.string().min(1, "Confirm Password is required."),
    personalPhone: phone,
    restaurantName: z
      .string()
      .min(2, "Business name must be at least 2 characters.")
      .max(50, "Business name cannot exceed 50 characters.")
      .trim(),
    primaryPhone: phone, // Reusing the 'phone' validator
    secondaryPhone: phoneOptional,
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

/**  Backend Registration Schema (NO confirmPassword) */

export const backendRegistrationSchema = z.object({
  name,
  email,
  password,
  personalPhone: phone,
  restaurantName: z
    .string()
    .min(2, "Business name must be at least 2 characters.")
    .max(50, "Business name cannot exceed 50 characters.")
    .trim(),
  primaryPhone: phone, // Reusing the 'phone' validator
  primaryPhone: phoneOptional,
});

/**  Login Schema */
export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Password is required."),
});

/**  Invite Schema */
export const inviteSignupSchema = z
  .object({
    name: z
      .string()
      .min(2, "Name must be at least 2 characters.")
      .max(50, "Name cannot exceed 50 characters."),
    phone: z
      .string()
      .min(10, "Phone must be at least 10 digits.")
      .max(15, "Phone cannot exceed 15 digits.")
      .regex(/^\+?[0-9]+$/, "Invalid phone format"),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .max(50, "Password cannot exceed 50 characters.")
      .regex(/[a-z]/, "At least one lowercase letter required")
      .regex(/[A-Z]/, "At least one uppercase letter required")
      .regex(/[0-9]/, "At least one number required"),
    confirmPassword: z.string().min(1, "Confirm Password is required."),
    pinCode: z
      .union([
        z.string().length(4, "PIN must be 4 digits"),
        z.literal(""), 
      ])
      .transform((val) => (val === "" ? null : val))
      .nullable()
      .optional(),
    confirmInfo: z.literal(true, {
      errorMap: () => ({
        message: "You must confirm the phone number is accurate.",
      }),
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });
