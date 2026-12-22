"use client";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle
} from "@/components/ui/dialog";

const DeletePhotoModal = ({ open, onOpenChange, photo, onDeleted }) => {
    const [loading, setLoading] = useState(false);

    const onDelete = async () => {
        setLoading(true);

        try {
            const res = await fetch(`/api/photos/${photo.id}`, { method: "DELETE" });

            const data = await res.json();

            if (!res.ok) throw new Error(data.error || "Failed to delete photo");

            toast.success("Photo deleted");

            onOpenChange(false);

            onDeleted?.(photo);
        } catch (err) {
            toast.error(err.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>Delete this photo?</DialogTitle>
                    <DialogDescription>
                        &quot;{photo?.title}&quot; will be permanently deleted from the database and S3.
                    </DialogDescription>
                </DialogHeader>

                <DialogFooter>
                    <Button type="button" variant="outline" disabled={loading} onClick={() => onOpenChange(false)}>
                        Cancel
                    </Button>
                    <Button type="button" variant="destructive" disabled={loading} onClick={onDelete}>
                        {loading ? "Deleting..." : "Delete"}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};

export default DeletePhotoModal;