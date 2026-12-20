import sharp from "sharp";
import fs from "fs";
import path from "path";

async function generateIcons() {
  const logoPath = path.resolve("public/logo.png");
  const iconsDir = path.resolve("public/icons");

  if (!fs.existsSync(iconsDir)) {
    fs.mkdirSync(iconsDir, { recursive: true });
  }

  console.log("Generating PWA icons from genuine Amman Distributors logo...");

  // Base logo buffer
  const logo = sharp(logoPath);

  // 1. Standard 512x512 icon (fits logo inside 440x440 on white background)
  const logo512Resized = await sharp(logoPath)
    .resize(440, 440, { fit: "contain", background: { r: 255, g: 255, b: 255, alpha: 0 } })
    .toBuffer();

  await sharp({
    create: {
      width: 512,
      height: 512,
      channels: 4,
      background: { r: 255, g: 255, b: 255, alpha: 1 },
    },
  })
    .composite([{ input: logo512Resized, gravity: "center" }])
    .png()
    .toFile(path.join(iconsDir, "icon-512.png"));

  // 2. Standard 192x192 icon
  const logo192Resized = await sharp(logoPath)
    .resize(164, 164, { fit: "contain", background: { r: 255, g: 255, b: 255, alpha: 0 } })
    .toBuffer();

  await sharp({
    create: {
      width: 192,
      height: 192,
      channels: 4,
      background: { r: 255, g: 255, b: 255, alpha: 1 },
    },
  })
    .composite([{ input: logo192Resized, gravity: "center" }])
    .png()
    .toFile(path.join(iconsDir, "icon-192.png"));

  // 3. Maskable 512x512 icon (Safe zone requires 80% circle, so fit within 360x360 with solid brand/white background)
  const maskable512Inner = await sharp(logoPath)
    .resize(370, 370, { fit: "contain", background: { r: 255, g: 255, b: 255, alpha: 0 } })
    .toBuffer();

  await sharp({
    create: {
      width: 512,
      height: 512,
      channels: 4,
      background: { r: 255, g: 255, b: 255, alpha: 1 },
    },
  })
    .composite([{ input: maskable512Inner, gravity: "center" }])
    .png()
    .toFile(path.join(iconsDir, "icon-maskable-512.png"));

  // 4. Maskable 192x192 icon
  const maskable192Inner = await sharp(logoPath)
    .resize(138, 138, { fit: "contain", background: { r: 255, g: 255, b: 255, alpha: 0 } })
    .toBuffer();

  await sharp({
    create: {
      width: 192,
      height: 192,
      channels: 4,
      background: { r: 255, g: 255, b: 255, alpha: 1 },
    },
  })
    .composite([{ input: maskable192Inner, gravity: "center" }])
    .png()
    .toFile(path.join(iconsDir, "icon-maskable-192.png"));

  // 5. Apple Touch Icon 180x180
  const appleTouchInner = await sharp(logoPath)
    .resize(150, 150, { fit: "contain", background: { r: 255, g: 255, b: 255, alpha: 0 } })
    .toBuffer();

  await sharp({
    create: {
      width: 180,
      height: 180,
      channels: 4,
      background: { r: 255, g: 255, b: 255, alpha: 1 },
    },
  })
    .composite([{ input: appleTouchInner, gravity: "center" }])
    .png()
    .toFile(path.join(iconsDir, "apple-touch-icon.png"));

  // Also put apple-touch-icon in public root for iOS auto-discovery
  await sharp({
    create: {
      width: 180,
      height: 180,
      channels: 4,
      background: { r: 255, g: 255, b: 255, alpha: 1 },
    },
  })
    .composite([{ input: appleTouchInner, gravity: "center" }])
    .png()
    .toFile(path.resolve("public/apple-touch-icon.png"));

  // 6. Notification Badge (72x72 monochrome/alpha badge for Android status bar notifications)
  const badgeInner = await sharp(logoPath)
    .resize(54, 54, { fit: "contain" })
    .toBuffer();

  await sharp({
    create: {
      width: 72,
      height: 72,
      channels: 4,
      background: { r: 37, g: 99, b: 235, alpha: 1 }, // brand #2563eb
    },
  })
    .composite([{ input: badgeInner, gravity: "center" }])
    .png()
    .toFile(path.join(iconsDir, "badge-72.png"));

  console.log("✔ Successfully generated all PWA icons & notification badges.");
}

generateIcons().catch(console.error);
