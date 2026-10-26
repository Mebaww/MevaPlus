import { randomBytes } from "crypto";

type ImageType = {
  ext: string;
  matches: (bytes: Buffer) => boolean;
};

const IMAGE_TYPES: Record<string, ImageType> = {
  "image/png": {
    ext: ".png",
    matches: (b) =>
      b
        .subarray(0, 8)
        .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  },
  "image/jpeg": {
    ext: ".jpg",
    matches: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  },
  "image/webp": {
    ext: ".webp",
    matches: (b) =>
      b.subarray(0, 4).toString() === "RIFF" &&
      b.subarray(8, 12).toString() === "WEBP",
  },
  "image/avif": {
    ext: ".avif",
    matches: (b) =>
      b.subarray(4, 8).toString() === "ftyp" &&
      b.subarray(8, 12).toString().includes("avif"),
  },
};

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export type ValidatedImage =
  | { ok: false; error: string }
  | { ok: true; bytes: Buffer; ext: string; contentType: string };

export async function validateImageFile(file: unknown): Promise<ValidatedImage> {
  if (
    !file ||
    typeof file === "string" ||
    typeof (file as Blob).arrayBuffer !== "function"
  ) {
    return { ok: false, error: "Invalid file upload" };
  }

  const upload = file as File;

  if (upload.size <= 0) {
    return { ok: false, error: "File is empty" };
  }

  if (upload.size > MAX_IMAGE_BYTES) {
    return { ok: false, error: "Image must be smaller than 5 MB" };
  }

  const type = IMAGE_TYPES[upload.type];
  if (!type) {
    return {
      ok: false,
      error: "Only PNG, JPEG, WEBP, or AVIF images are allowed",
    };
  }

  const bytes = Buffer.from(await upload.arrayBuffer());
  if (!type.matches(bytes)) {
    return { ok: false, error: "File content does not match its image type" };
  }

  return { ok: true, bytes, ext: type.ext, contentType: upload.type };
}

export function generateUploadName(prefix: unknown, ext: string): string {
  const safePrefix = String(prefix)
    .replace(/[^a-zA-Z0-9_-]/g, "-")
    .slice(0, 40);
  return `${safePrefix}-${Date.now()}-${randomBytes(8).toString("hex")}${ext}`;
}
