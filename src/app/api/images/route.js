import fs from "fs"
import path from "path"

export async function GET(req) {
  const dir = path.join(process.cwd(), "public/images/avif")

  try {
    const files = fs.readdirSync(dir)
    const avifFiles = files.filter((file) => file.endsWith(".avif"))
    return new Response(JSON.stringify(avifFiles), {
      headers: { "Content-Type": "application/json" },
    })
  } catch (error) {
    return new Response(JSON.stringify({ error: "Failed to read images" }), {
      status: 500,
    })
  }
}
