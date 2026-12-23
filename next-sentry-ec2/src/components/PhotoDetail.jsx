"use client";
import { useCallback, useEffect, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import DeletePhotoModal from "@/components/DeletePhotoModal";
import PhotoFormModal from "@/components/PhotoFormModal";
import { ArrowLeft, Pencil, Trash2 } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";

const PhotoDetail = () => {

    const { id } = useParams();

    const router = useRouter();

    const [photo, setPhoto] = useState(null);

    const [status, setStatus] = useState("loading");

    const [formOpen, setFormOpen] = useState(false);

    const [deleteOpen, setDeleteOpen] = useState(false);

    const load = useCallback(async () => {

        try {

            const res = await fetch(`/api/photos/${id}`);

            if (res.status === 404) return setStatus("notfound");

            if (!res.ok) throw new Error();

            setPhoto(await res.json());

            setStatus("ready");

        } catch {

            setStatus("error");

        }

    }, [id]);

    useEffect(() => {

        load();

    }, [load]);

    if (status === "loading") return <p className="text-muted-foreground">Loading...</p>;

    if (status !== "ready") {
        return (
            <div className="space-y-4">
                <p>{status === "notfound" ? "Photo Not Found." : "Something Went Wrong."}</p>
                <Link href="/" className={buttonVariants({ variant: "outline" })}>
                    Back
                </Link>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <Link href="/" className={buttonVariants({ variant: "ghost", size: "sm" })}>
                <ArrowLeft className="mr-2 h-4 w-4" />
                Back to list
            </Link>

            <div className="grid gap-6 md:grid-cols-2">
                <img
                    className="w-full rounded-lg border object-cover"
                    src={photo.imageUrl}
                    alt={photo.title}
                />

                <div className="space-y-4">
                    <h1 className="text-2xl font-bold">
                        {photo.title}
                    </h1>

                    <dl className="space-y-2 text-sm">
                        <div className="flex justify-between border-b pb-2">
                            <dt className="text-muted-foreground">
                                ID
                            </dt>

                            <dd>
                                #{photo.id}
                            </dd>
                        </div>

                        <div className="flex justify-between border-b pb-2">
                            <dt className="text-muted-foreground">
                                Created
                            </dt>

                            <dd>
                                {new Date(photo.createdAt).toLocaleString()}
                            </dd>
                        </div>

                        <div className="flex justify-between border-b pb-2">
                            <dt className="text-muted-foreground">
                                Updated
                            </dt>

                            <dd>
                                {new Date(photo.updatedAt).toLocaleString()}
                            </dd>
                        </div>

                        <div className="space-y-1 pt-1">
                            <dt className="text-muted-foreground">
                                Image URL
                            </dt>

                            <dd className="break-all">
                                {photo.imageUrl}
                            </dd>
                        </div>
                    </dl>

                    <div className="flex gap-2 pt-2">
                        <Button onClick={() => setFormOpen(true)}>
                            <Pencil className="mr-2 h-4 w-4" />
                            Edit
                        </Button>

                        <Button variant="destructive" onClick={() => setDeleteOpen(true)}>
                            <Trash2 className="mr-2 h-4 w-4" />
                            Delete
                        </Button>
                    </div>
                </div>
            </div>

            <PhotoFormModal
                open={formOpen}
                onOpenChange={setFormOpen}
                photo={photo}
                onSaved={load}
            />

            <DeletePhotoModal
                open={deleteOpen}
                onOpenChange={setDeleteOpen}
                photo={photo}
                onDeleted={() => router.push("/")}
            />
        </div>
    );
};

export default PhotoDetail;