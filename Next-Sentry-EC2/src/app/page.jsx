"use client";
import { useCallback, useEffect, useState } from "react";
import DeletePhotoModal from "@/components/DeletePhotoModal";
import PhotoFormModal from "@/components/PhotoFormModal";
import ViewToggle from "@/components/ViewToggle";
import PhotoTable from "@/components/PhotoTable";
import { Button } from "@/components/ui/button";
import PhotoGrid from "@/components/PhotoGrid";
import { Plus } from "lucide-react";
import { toast } from "sonner";

const Home = () => {

    const [photos, setPhotos] = useState([]);

    const [loading, setLoading] = useState(true);

    const [view, setView] = useState("table");

    const [formOpen, setFormOpen] = useState(false);

    const [deleteOpen, setDeleteOpen] = useState(false);

    const [selected, setSelected] = useState(null);

    const load = useCallback(async () => {

        try {

            const res = await fetch("/api/photos");

            if (!res.ok) throw new Error();

            setPhotos(await res.json());

        } catch {

            toast.error("Failed To Load Photos!");

        } finally {

            setLoading(false);

        }

    }, []);

    useEffect(() => {

        load();

    }, [load]);

    const openCreate = () => {

        setSelected(null);

        setFormOpen(true);

    };

    const openEdit = (p) => {

        setSelected(p);

        setFormOpen(true);

    };

    const openDelete = (p) => {

        setSelected(p);

        setDeleteOpen(true);

    };

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold">
                        Photos
                    </h1>

                    <p className="text-sm text-muted-foreground">
                        Total: {photos.length}
                    </p>
                </div>

                <div className="flex items-center gap-3">
                    <ViewToggle view={view} onChange={setView} />

                    <Button onClick={openCreate}>
                        <Plus className="mr-2 h-4 w-4" />
                        Add photo
                    </Button>
                </div>
            </div>

            {loading ? (
                <p className="py-16 text-center text-muted-foreground">
                    Loading...
                </p>
            ) : photos.length === 0 ? (
                <p className="py-16 text-center text-muted-foreground">
                    No Photos Yet! Add Your First One...
                </p>
            ) : view === "table" ? (
                <PhotoTable
                    photos={photos}
                    onEdit={openEdit}
                    onDelete={openDelete}
                />
            ) : (
                <PhotoGrid
                    photos={photos}
                    onEdit={openEdit}
                    onDelete={openDelete}
                />
            )}

            <PhotoFormModal
                open={formOpen}
                onOpenChange={setFormOpen}
                photo={selected}
                onSaved={load}
            />

            <DeletePhotoModal
                open={deleteOpen}
                onOpenChange={setDeleteOpen}
                photo={selected}
                onDeleted={load}
            />
        </div>
    );
};

export default Home;