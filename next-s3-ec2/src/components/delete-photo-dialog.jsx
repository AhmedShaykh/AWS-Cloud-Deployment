"use client"

import { useState } from "react"
import { toast } from "sonner"
import {
    AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
    AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"

const DeletePhotoDialog = ({ open, onOpenChange, photo, onDeleted }) => {
    const [loading, setLoading] = useState(false)

    const onDelete = async () => {
        setLoading(true)
        try {
            const res = await fetch(`/api/photos/${photo.id}`, { method: "DELETE" })
            const data = await res.json()
            if (!res.ok) throw new Error(data.error || "Delete nahi hui")
            toast.success("Photo delete ho gayi")
            onOpenChange(false)
            onDeleted?.(photo)
        } catch (err) {
            toast.error(err.message)
        } finally {
            setLoading(false)
        }
    }

    return (
        <AlertDialog open={open} onOpenChange={onOpenChange}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>Photo delete karni hai?</AlertDialogTitle>
                    <AlertDialogDescription>
                        "{photo?.title}" database aur S3 dono se hamesha ke liye delete ho jayegi.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel disabled={loading}>Cancel</AlertDialogCancel>
                    <Button variant="destructive" onClick={onDelete} disabled={loading}>
                        {loading ? "Deleting..." : "Delete"}
                    </Button>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    )
}

export default DeletePhotoDialog