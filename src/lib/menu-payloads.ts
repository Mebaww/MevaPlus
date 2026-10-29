import { addCategorySchema } from "@/lib/schema/forms";
import { toBoundedString, toPositiveInt } from "@/lib/api";
import { fromCents, hasAtMostTwoDecimals, toCents } from "@/lib/money";

/**
 * Parsing helpers shared by the admin menu CRUD routes.
 *
 * The collection route (`/api/admin/setup/<resource>`) and the item route
 * (`/api/admin/setup/<resource>/[id]`) accept the same payloads, so the
 * validation lives here instead of being duplicated per handler.
 */

export const ADMIN_SETUP_ROLES = ["owner", "manager"] as const;

export type ParseResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export interface AddOnPayloadInput {
  name?: string;
  price?: number | string;
  dishIds?: Array<number | string>;
  recipeItems?: unknown;
}

interface ModifierOptionInput {
  id?: number | string | null;
  name?: string;
  price?: number | string;
  recipeItems?: unknown;
}

export interface ModifierGroupPayloadInput {
  name?: string;
  minSelect?: number | string;
  maxSelect?: number | string;
  required?: boolean;
  options?: ModifierOptionInput[];
  dishIds?: Array<number | string>;
}

interface ParsedModifierOption {
  id: number | null;
  name: string;
  price: number;
  recipeItems?: unknown;
}

/** Reads and validates `{ name }` from a category create/update request. */
export async function readCategoryName(
  req: Request
): Promise<ParseResult<string>> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return { ok: false, error: "Invalid JSON body" };
  }

  const parsed = addCategorySchema.safeParse(body);
  if (!parsed.success) {
    return { ok: false, error: "Category name must be 2-100 characters" };
  }

  const name = toBoundedString(parsed.data.name, { min: 2, max: 100 });
  if (!name) {
    return { ok: false, error: "Category name must be 2-100 characters" };
  }

  return { ok: true, data: name };
}

export function parseAddOnPayload(
  body: AddOnPayloadInput,
  { partial = false }: { partial?: boolean } = {}
): ParseResult<{ name?: string; price?: number }> {
  const data: { name?: string; price?: number } = {};

  if (body.name !== undefined || !partial) {
    const name = toBoundedString(body.name ?? "", { min: 1, max: 100 });
    if (!name) {
      return { ok: false, error: "Name is required and cannot exceed 100 characters" };
    }
    data.name = name;
  }

  if (body.price !== undefined || !partial) {
    const priceCents = toCents(body.price ?? 0);
    if (
      priceCents === null ||
      priceCents < 0 ||
      priceCents > 1_000_000_000 ||
      !hasAtMostTwoDecimals(body.price ?? 0)
    ) {
      return {
        ok: false,
        error: "Price must be a non-negative amount with at most 2 decimals",
      };
    }
    data.price = fromCents(priceCents);
  }

  return { ok: true, data };
}

export type ParsedModifierGroup =
  | {
      ok: true;
      group: {
        name: string;
        minSelect: number;
        maxSelect: number;
        required: boolean;
      };
      options: ParsedModifierOption[];
    }
  | { ok: false; error: string };

export function parseModifierGroupPayload(
  body: ModifierGroupPayloadInput
): ParsedModifierGroup {
  const name = toBoundedString(body.name ?? "", { min: 1, max: 100 });
  if (!name) {
    return { ok: false, error: "Name is required and cannot exceed 100 characters" };
  }

  const minSelect = body.minSelect === undefined ? 0 : Number(body.minSelect);
  const maxSelect = body.maxSelect === undefined ? 1 : Number(body.maxSelect);

  if (!Number.isInteger(minSelect) || minSelect < 0 || minSelect > 100) {
    return { ok: false, error: "minSelect must be an integer between 0 and 100" };
  }
  if (!Number.isInteger(maxSelect) || maxSelect < 1 || maxSelect > 100) {
    return { ok: false, error: "maxSelect must be an integer between 1 and 100" };
  }
  if (minSelect > maxSelect) {
    return { ok: false, error: "minSelect cannot be greater than maxSelect" };
  }
  if (body.required !== undefined && typeof body.required !== "boolean") {
    return { ok: false, error: "required must be a boolean" };
  }

  const options = Array.isArray(body.options) ? body.options : [];
  if (options.length > 50) {
    return { ok: false, error: "A group cannot have more than 50 options" };
  }

  const parsedOptions: ParsedModifierOption[] = [];
  for (const option of options) {
    const optionName = toBoundedString(option?.name ?? "", { min: 1, max: 100 });
    const priceCents = option?.price === undefined ? 0 : toCents(option.price);
    if (!optionName) {
      return { ok: false, error: "Every modifier option needs a valid name" };
    }
    if (
      priceCents === null ||
      priceCents < 0 ||
      priceCents > 1_000_000_000 ||
      (option?.price !== undefined && !hasAtMostTwoDecimals(option.price))
    ) {
      return {
        ok: false,
        error: "Modifier option prices must be non-negative with at most 2 decimals",
      };
    }
    parsedOptions.push({
      id:
        option?.id === undefined || option?.id === null
          ? null
          : toPositiveInt(option.id),
      name: optionName,
      price: fromCents(priceCents),
      ...(option?.recipeItems !== undefined
        ? { recipeItems: option.recipeItems }
        : {}),
    });
  }

  return {
    ok: true,
    group: {
      name,
      minSelect,
      maxSelect,
      required: body.required === true,
    },
    options: parsedOptions,
  };
}
