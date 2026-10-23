import prisma from "@/lib/prisma";
import { put } from "@vercel/blob";
import path from "path";
import { writeFile, mkdir } from "fs/promises";
import { generateUploadName, validateImageFile } from "@/lib/uploads";
import { jsonError, jsonSuccess, requireTenant, toBoundedString } from "@/lib/api";

export async function GET(req) {
  const context = await requireTenant(["owner", "manager"]);
  if (context.error) return context.error;

  try {
    const restaurantProfile = await prisma.restaurant.findUnique({
      where: { id: context.restaurantId },
      select: {
        name: true,
        logo: true,
        primaryPhone: true,
        secondaryPhone: true,
        address: true,
        owner: { select: { name: true } },
      },
    });

    return jsonSuccess(restaurantProfile);
  } catch (error) {
    console.error("Get restaurant profile error:", error);
    return jsonError("Failed to fetch restaurant profile", 500);
  }
}

export async function PATCH(req) {
  const context = await requireTenant(["owner"]);
  if (context.error) return context.error;

  try {
    const restaurantId = context.restaurantId;
    const formData = await req.formData();

    const name = formData.get("name");
    const address = formData.get("address");
    const primaryPhone = formData.get("primaryPhone");
    const secondaryPhone = formData.get("secondaryPhone");
    const file = formData.get("logo");

    const updateData = {};

    if (name !== null && name !== undefined) {
      const value = toBoundedString(String(name), { min: 2, max: 100 });
      if (!value) return jsonError("Restaurant name is invalid", 400);
      updateData.name = value;
    }

    if (address !== null && address !== undefined) {
      const value = String(address).trim();
      if (value.length > 250) return jsonError("Address is too long", 400);
      updateData.address = value;
    }

    if (primaryPhone !== null && primaryPhone !== undefined && String(primaryPhone).trim()) {
      const value = String(primaryPhone).trim();
      if (!/^\+?[0-9]{10,15}$/.test(value)) {
        return jsonError("Primary phone number is invalid", 400);
      }
      updateData.primaryPhone = value;
    }

    if (secondaryPhone !== null && secondaryPhone !== undefined) {
      const value = String(secondaryPhone).trim();
      if (value && !/^\+?[0-9]{10,15}$/.test(value)) {
        return jsonError("Secondary phone number is invalid", 400);
      }
      updateData.secondaryPhone = value || null;
    }

    if (file && typeof file === "object" && file.size > 0) {
      const upload = await validateImageFile(file);
      if (upload.ok === false) return jsonError(upload.error, 400);

      if (process.env.BLOB_READ_WRITE_TOKEN) {
        const blob = await put(
          `restaurant-logos/${generateUploadName(`restaurant-${restaurantId}`, upload.ext)}`,
          upload.bytes,
          {
            access: "public",
            token: process.env.BLOB_READ_WRITE_TOKEN,
            contentType: upload.contentType,
          }
        );
        updateData.logo = blob.url;
      } else {
        const uploadDir = path.join(process.cwd(), "public/images/logo");
        await mkdir(uploadDir, { recursive: true });
        const filename = generateUploadName(`restaurant-${restaurantId}`, upload.ext);
        await writeFile(path.join(uploadDir, filename), upload.bytes);
        updateData.logo = `/images/logo/${filename}`;
      }
    }

    const updatedProfile = await prisma.restaurant.update({
      where: { id: restaurantId },
      data: updateData,
      select: {
        name: true,
        logo: true,
        primaryPhone: true,
        secondaryPhone: true,
        address: true,
        owner: { select: { name: true } },
      },
    });

    return jsonSuccess(updatedProfile);
  } catch (error) {
    console.error("Update restaurant profile error:", error);
    return jsonError("Failed to update restaurant profile", 500);
  }
}
