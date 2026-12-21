import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { uploadToS3, deleteFromS3, validateImage } from "@/lib/s3";

export const runtime = "nodejs";

// GET /api/photos  -> saari photos
export async function GET() {
  try {
    const photos = await prisma.photo.findMany({ orderBy: { createdAt: "desc" } });
    return NextResponse.json(photos);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: "Photos fetch nahi hui" }, { status: 500 });
  }
}

// POST /api/photos  (multipart/form-data: title, image)
export async function POST(request) {
  let uploadedKey = null;
  try {
    const form = await request.formData();
    const title = form.get("title")?.toString().trim();
    const image = form.get("image");

    if (!title) return NextResponse.json({ error: "title required hai" }, { status: 400 });
    const err = validateImage(image);
    if (err) return NextResponse.json({ error: err }, { status: 400 });

    const { key, url } = await uploadToS3(image);
    uploadedKey = key;

    const photo = await prisma.photo.create({
      data: { title, imageUrl: url, imageKey: key },
    });
    return NextResponse.json(photo, { status: 201 });
  } catch (e) {
    console.error(e);
    if (uploadedKey) await deleteFromS3(uploadedKey).catch(() => { });
    return NextResponse.json({ error: "Photo create nahi hui" }, { status: 500 });
  }
}
