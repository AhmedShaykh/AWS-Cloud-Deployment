import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { uploadToS3, deleteFromS3, validateImage } from "@/lib/s3";

export const runtime = "nodejs";

function parseId(raw) {
    const id = Number(raw);
    return Number.isInteger(id) && id > 0 ? id : null;
}

// GET /api/photos/:id
export async function GET(_req, { params }) {
    const id = parseId((await params).id);
    if (!id) return NextResponse.json({ error: "Invalid id" }, { status: 400 });

    const photo = await prisma.photo.findUnique({ where: { id } });
    if (!photo) return NextResponse.json({ error: "Photo nahi mili" }, { status: 404 });
    return NextResponse.json(photo);
}

// PUT /api/photos/:id  (multipart/form-data: title?, image?)
export async function PUT(request, { params }) {
    let newKey = null;
    try {
        const id = parseId((await params).id);
        if (!id) return NextResponse.json({ error: "Invalid id" }, { status: 400 });

        const existing = await prisma.photo.findUnique({ where: { id } });
        if (!existing) return NextResponse.json({ error: "Photo nahi mili" }, { status: 404 });

        const form = await request.formData();
        const title = form.get("title")?.toString().trim();
        const image = form.get("image");
        const data = {};

        if (title) data.title = title;

        if (image && typeof image !== "string" && image.size) {
            const err = validateImage(image);
            if (err) return NextResponse.json({ error: err }, { status: 400 });
            const { key, url } = await uploadToS3(image);
            newKey = key;
            data.imageKey = key;
            data.imageUrl = url;
        }

        if (!Object.keys(data).length) {
            return NextResponse.json({ error: "Update ke liye title ya image do" }, { status: 400 });
        }

        const photo = await prisma.photo.update({ where: { id }, data });

        // naya image lag gaya, ab purana S3 se hata do
        if (newKey) await deleteFromS3(existing.imageKey).catch(console.error);

        return NextResponse.json(photo);
    } catch (e) {
        console.error(e);
        if (newKey) await deleteFromS3(newKey).catch(() => { });
        return NextResponse.json({ error: "Photo update nahi hui" }, { status: 500 });
    }
}

// DELETE /api/photos/:id
export async function DELETE(_req, { params }) {
    try {
        const id = parseId((await params).id);
        if (!id) return NextResponse.json({ error: "Invalid id" }, { status: 400 });

        const existing = await prisma.photo.findUnique({ where: { id } });
        if (!existing) return NextResponse.json({ error: "Photo nahi mili" }, { status: 404 });

        await deleteFromS3(existing.imageKey);
        await prisma.photo.delete({ where: { id } });
        return NextResponse.json({ message: "Photo delete ho gayi" });
    } catch (e) {
        console.error(e);
        return NextResponse.json({ error: "Photo delete nahi hui" }, { status: 500 });
    }
}
