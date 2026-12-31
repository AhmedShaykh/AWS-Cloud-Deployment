import { uploadToS3, deleteFromS3, validateImage } from "@/lib/s3";
import { NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { prisma } from "@/lib/db";

export async function GET() {

  try {

    const photos = await prisma.photo.findMany({
      orderBy: { createdAt: "desc" }
    });

    return NextResponse.json(photos);

  } catch (e) {

    console.error(e);

    Sentry.captureException(e);

    return NextResponse.json(
      { error: "Failed To Fetch Photos!" }, { status: 500 }
    );

  }

};

export async function POST(request) {

  let uploadedKey = null;

  try {

    const form = await request.formData();

    const title = form.get("title")?.toString().trim();

    const image = form.get("image");

    if (!title) return NextResponse.json(
      { error: "Title Is Required!" }, { status: 400 }
    );

    const err = validateImage(image);

    if (err) return NextResponse.json({ error: err }, { status: 400 });

    const { key, url } = await uploadToS3(image);

    uploadedKey = key;

    const photo = await prisma.photo.create({ data: { title, imageUrl: url, imageKey: key } });

    return NextResponse.json(photo, { status: 201 });

  } catch (e) {

    console.error(e);

    Sentry.captureException(e);

    if (uploadedKey) await deleteFromS3(uploadedKey).catch(() => { });

    return NextResponse.json(
      { error: "Failed To Create Photo!" }, { status: 500 }
    );

  }

};