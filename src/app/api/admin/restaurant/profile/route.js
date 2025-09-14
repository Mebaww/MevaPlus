import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { put } from "@vercel/blob";
import path from "path";
import { writeFile } from "fs/promises";

export async function GET(req) {
  try {
    const session = await getServerSession(authOptions);
    const allowedRoles = ["owner"];
    if (!session || !allowedRoles.includes(session.user.role)) {
      return new Response("Unauthorized", { status: 403 });
    }

    const restaurantId = session.user.restaurantId;

    const restaurantProfile = await prisma.restaurant.findUnique({
      where: { id: restaurantId },
      select: {
        name: true,
        logo: true,
        primaryPhone: true,
        secondaryPhone: true,
        address: true,
        owner: { select: { name: true } },
      },
    });

    return NextResponse.json(restaurantProfile);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ message: "Error" }, { status: 500 });
  }
}

export async function PATCH(req) {
  try {
    const session = await getServerSession(authOptions);
    const allowedRoles = ["owner"];
    if (!session || !allowedRoles.includes(session.user.role)) {
      return new Response("Unauthorized", { status: 403 });
    }

    const restaurantId = session.user.restaurantId;
    const formData = await req.formData();

    const name = formData.get("name");
    const tagline = formData.get("tagline");
    const file = formData.get("logo");

    let logoUrl;

    if (file && file.size > 0) {
    
      if (process.env.BLOB_READ_WRITE_TOKEN) {
        const blob = await put(
          `restaurant-logos/${Date.now()}-${file.name}`,
          file,
          { access: "public", token: process.env.BLOB_READ_WRITE_TOKEN }
        );
        logoUrl = blob.url;
      } else {
        const bytes = await file.arrayBuffer();
        const buffer = Buffer.from(bytes);
        const filename = `restaurant-${restaurantId}-${Date.now()}${path.extname(
          file.name
        )}`;
        const filePath = path.join(process.cwd(), "public/images/logo", filename);
        await writeFile(filePath, buffer);
        logoUrl = `/images/logo/${filename}`;
      }
    }

    const updatedProfile = await prisma.restaurant.update({
      where: { id: restaurantId },
      data: {
        ...(name ? { name } : {}),
        ...(tagline ? { tagline } : {}),
        ...(logoUrl ? { logo: logoUrl } : {}),
      },
    });

    return NextResponse.json(updatedProfile);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ message: "Error" }, { status: 500 });
  }
}
