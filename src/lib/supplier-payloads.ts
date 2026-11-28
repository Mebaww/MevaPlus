import { isPlainObject, toBoundedString } from "@/lib/api";

export class SupplierError extends Error {
  constructor(
    message: string,
    readonly status = 400
  ) {
    super(message);
    this.name = "SupplierError";
  }
}

const PHONE_PATTERN = /^[0-9+\-\s()]{10,15}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface SupplierWrite {
  name?: string;
  contactPerson?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  type?: string | null;
  isActive?: boolean;
}

function optionalText(
  value: unknown,
  field: string,
  max = 255
): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  if (typeof value !== "string") {
    throw new SupplierError(`${field} must be text`);
  }
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.length > max) {
    throw new SupplierError(`${field} cannot exceed ${max} characters`);
  }
  return trimmed;
}

/**
 * Validates a supplier create/update payload.
 *
 * When `partial` is true only the supplied fields are validated, which lets
 * PATCH update a single attribute without resending the whole record.
 */
export function parseSupplierPayload(
  body: unknown,
  { partial = false }: { partial?: boolean } = {}
): SupplierWrite {
  if (!isPlainObject(body)) {
    throw new SupplierError("Invalid request body");
  }

  const result: SupplierWrite = {};

  if (body.name !== undefined) {
    const name = toBoundedString(body.name, { min: 2, max: 100 });
    if (!name) {
      throw new SupplierError("Name must be between 2 and 100 characters");
    }
    result.name = name;
  } else if (!partial) {
    throw new SupplierError("Name is required");
  }

  const phone = optionalText(body.phone, "Phone", 20);
  if (phone !== undefined) {
    if (phone !== null && !PHONE_PATTERN.test(phone)) {
      throw new SupplierError(
        "Phone number must be valid and between 10-15 characters"
      );
    }
    result.phone = phone;
  }

  const email = optionalText(body.email, "Email", 255);
  if (email !== undefined) {
    if (email !== null && !EMAIL_PATTERN.test(email)) {
      throw new SupplierError("Invalid email format");
    }
    result.email = email ? email.toLowerCase() : null;
  }

  const contactPerson = optionalText(body.contactPerson, "Contact person", 100);
  if (contactPerson !== undefined) result.contactPerson = contactPerson;

  const address = optionalText(body.address, "Address", 500);
  if (address !== undefined) result.address = address;

  const type = optionalText(body.type, "Type", 100);
  if (type !== undefined) result.type = type;

  if (body.isActive !== undefined) {
    if (typeof body.isActive !== "boolean") {
      throw new SupplierError("isActive must be a boolean");
    }
    result.isActive = body.isActive;
  }

  return result;
}
