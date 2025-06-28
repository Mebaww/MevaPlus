const sharp = require("sharp");
const fs = require("fs");
const path = require("path");

const inputDir = "./public/images/cultural";
const outputDir = "./public/images-avif";

fs.mkdirSync(outputDir, { recursive: true });

fs.readdirSync(inputDir).forEach((file) => {
  const ext = path.extname(file).toLowerCase();
  const base = path.basename(file, ext);

  if (ext === ".png" || ext === ".jpg" || ext === ".jpeg") {
    sharp(path.join(inputDir, file))
      .toFormat("avif", { quality: 50 })
      .toFile(path.join(outputDir, `${base}.avif`))
      .then(() => console.log(`✅ Converted: ${file} -> ${base}.avif`))
      .catch((err) => console.error(`❌ Failed: ${file}`, err));
  }
});
