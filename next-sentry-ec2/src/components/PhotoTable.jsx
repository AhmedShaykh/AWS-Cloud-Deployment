"use client";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Pencil, Trash2 } from "lucide-react";
import Link from "next/link";

const PhotoTable = ({ photos, onEdit, onDelete }) => {
    return (
        <div className="rounded-lg border">
            <Table>
                <TableHeader>
                    <TableRow>
                        <TableHead className="w-16">ID</TableHead>
                        <TableHead className="w-20">Image</TableHead>
                        <TableHead>Title</TableHead>
                        <TableHead className="hidden md:table-cell">Created</TableHead>
                        <TableHead className="hidden lg:table-cell">Updated</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                </TableHeader>

                <TableBody>
                    {photos.map((p) => (
                        <TableRow key={p.id}>
                            <TableCell>
                                <Link href={`/photos/${p.id}`} className="font-mono text-primary hover:underline">
                                    #{p.id}
                                </Link>
                            </TableCell>

                            <TableCell>
                                <img
                                    src={p.imageUrl}
                                    alt={p.title}
                                    className="h-12 w-12 rounded-md object-cover"
                                />
                            </TableCell>

                            <TableCell className="font-medium">{p.title}</TableCell>

                            <TableCell className="hidden md:table-cell text-muted-foreground">
                                {new Date(p.createdAt).toLocaleDateString()}
                            </TableCell>

                            <TableCell className="hidden lg:table-cell text-muted-foreground">
                                {new Date(p.updatedAt).toLocaleDateString()}
                            </TableCell>

                            <TableCell className="text-right">
                                <div className="flex justify-end gap-1">
                                    <Button variant="ghost" size="icon" aria-label="Edit" onClick={() => onEdit(p)}>
                                        <Pencil className="h-4 w-4" />
                                    </Button>

                                    <Button variant="ghost" size="icon" aria-label="Delete" onClick={() => onDelete(p)}>
                                        <Trash2 className="h-4 w-4 text-destructive" />
                                    </Button>
                                </div>
                            </TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </div>
    );
};

export default PhotoTable;