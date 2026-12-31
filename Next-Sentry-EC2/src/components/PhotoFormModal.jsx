"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle
} from "@/components/ui/dialog";
import { toast } from "sonner";

const PhotoFormModal = ({ open, onOpenChange, photo, onSaved }) => {

    const isEdit = Boolean(photo);

    const [title, setTitle] = useState("");

    const [file, setFile] = useState(null);

    const [preview, setPreview] = useState(null);

    const [loading, setLoading] = useState(false);

    useEffect(() => {

        if (open) {

            setTitle(photo?.title ?? "");

            setFile(null);

            setPreview(photo?.imageUrl ?? null);

        }

    }, [open, photo]);

    const onFileChange = (e) => {

        const f = e.target.files?.[0];

        if (!f) return;

        setFile(f);

        setPreview(URL.createObjectURL(f));

    };

    const onSubmit = async (e) => {

        e.preventDefault();

        if (!title.trim()) return toast.error("Title Is Required!");

        if (!isEdit && !file) return toast.error("Please Select An Image!");

        const fd = new FormData();

        fd.append("title", title.trim());

        if (file) fd.append("image", file);

        setLoading(true);

        try {

            const res = await fetch(isEdit ? `/api/photos/${photo.id}` : "/api/photos", {
                method: isEdit ? "PUT" : "POST",
                body: fd
            });

            const data = await res.json();

            if (!res.ok) throw new Error(data.error || "Something Went Wrong!");

            toast.success(isEdit ? "Photo Updated" : "Photo Added");

            onOpenChange(false);

            onSaved?.(data);

        } catch (err) {

            toast.error(err.message);

        } finally {

            setLoading(false);

        }

    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <form onSubmit={onSubmit} className="space-y-4">
                    <DialogHeader>
                        <DialogTitle>
                            {isEdit ? "Edit Photo" : "Add New Photo"}
                        </DialogTitle>

                        <DialogDescription>
                            {isEdit ? "Change the title or replace the image." : "Enter a title and upload an image."}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="space-y-2">
                        <Label htmlFor="title">Title</Label>

                        <Input
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder="Photo title"
                            value={title}
                            id="title"
                        />
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="image">Image {isEdit && "(optional)"}</Label>

                        <Input
                            id="image"
                            type="file"
                            accept="image/*"
                            onChange={onFileChange}
                        />

                        {preview && (
                            <img
                                className="mt-2 h-40 w-full rounded-md border object-cover"
                                src={preview}
                                alt="Preview"
                            />
                        )}
                    </div>

                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                            Cancel
                        </Button>

                        <Button type="submit" disabled={loading}>
                            {loading ? "Saving..." : "Save"}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
};

export default PhotoFormModal;