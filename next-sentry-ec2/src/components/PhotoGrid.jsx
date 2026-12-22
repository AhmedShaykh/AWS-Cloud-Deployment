"use client";
import { Button } from "@/components/ui/button";
import { Pencil, Trash2 } from "lucide-react";
import Link from "next/link";

const PhotoGrid = ({ photos, onEdit, onDelete }) => {
    return (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {photos.map((p) => (
                <div key={p.id} className="overflow-hidden rounded-xl border bg-card text-card-foreground">
                    <img
                        className="aspect-square w-full object-cover"
                        src={p.imageUrl}
                        alt={p.title}
                    />

                    <div className="space-y-3 p-4">
                        <div className="flex items-start justify-between gap-2">
                            <h3 className="line-clamp-2 font-semibold">
                                {p.title}
                            </h3>

                            <Link href={`/photos/${p.id}`} className="shrink-0 font-mono text-sm text-primary hover:underline">
                                #{p.id}
                            </Link>
                        </div>

                        <p className="text-xs text-muted-foreground">
                            Added {new Date(p.createdAt).toLocaleDateString()}
                        </p>

                        <div className="flex gap-2">
                            <Button variant="outline" size="sm" className="flex-1" onClick={() => onEdit(p)}>
                                <Pencil className="mr-2 h-4 w-4" />
                                Edit
                            </Button>

                            <Button variant="destructive" size="sm" className="flex-1" onClick={() => onDelete(p)}>
                                <Trash2 className="mr-2 h-4 w-4" />
                                Delete
                            </Button>
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );
};

export default PhotoGrid;