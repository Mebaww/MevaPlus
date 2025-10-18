import { authOptions } from "@/lib/authOptions";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";

/** --------------------------------------------
 * 🧹 DELETE — Remove Recipe Items
 * -------------------------------------------- */

