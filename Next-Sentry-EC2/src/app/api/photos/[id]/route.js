import { uploadToS3, deleteFromS3, validateImage } from "@/lib/s3";
import { NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";
import { prisma } from "@/lib/db";

function parseId(raw) {

    const id = Number(raw);

    return Number.isInteger(id) && id > 0 ? id : null;

};

export async function GET(_req, { params }) {

    try {

        const id = parseId((await params).id);

        if (!id) return NextResponse.json({ error: "Invalid ID!" }, { status: 400 });

        const photo = await prisma.photo.findUnique({ where: { id } });

        if (!photo) return NextResponse.json({ error: "Photo Not Found!" }, { status: 404 });

        return NextResponse.json(photo);

    } catch (e) {

        console.error(e);

        Sentry.captureException(e);

        return NextResponse.json(
            { error: "Failed To Fetch Photo!" }, { status: 500 }
        );

    }

};

export async function PUT(request, { params }) {

    let newKey = null;

    try {

        const id = parseId((await params).id);

        if (!id) return NextResponse.json({ error: "Invalid ID!" }, { status: 400 });

        const existing = await prisma.photo.findUnique({ where: { id } });

        if (!existing) return NextResponse.json({ error: "Photo Not Found!" }, { status: 404 });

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

            return NextResponse.json(
                { error: "Provide A Title Or An Image To Update!" }, { status: 400 }
            );

        }

        const photo = await prisma.photo.update({ where: { id }, data });

        if (newKey) await deleteFromS3(existing.imageKey).catch(console.error);

        return NextResponse.json(photo);

    } catch (e) {

        console.error(e);

        Sentry.captureException(e);

        if (newKey) await deleteFromS3(newKey).catch(() => { });

        return NextResponse.json(
            { error: "Failed To Update Photo!" }, { status: 500 }
        );

    }

};

export async function DELETE(_req, { params }) {

    try {

        const id = parseId((await params).id);

        if (!id) return NextResponse.json({ error: "Invalid ID!" }, { status: 400 });

        const existing = await prisma.photo.findUnique({ where: { id } });

        if (!existing) return NextResponse.json({ error: "Photo Not Found!" }, { status: 404 });

        await deleteFromS3(existing.imageKey);

        await prisma.photo.delete({ where: { id } });

        return NextResponse.json({ message: "Photo Deleted Successfully" });

    } catch (e) {

        console.error(e);

        Sentry.captureException(e);

        return NextResponse.json(
            { error: "Failed To Delete Photo!" }, { status: 500 }
        );

    }

};