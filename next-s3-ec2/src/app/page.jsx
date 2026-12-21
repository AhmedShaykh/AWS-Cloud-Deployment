"use client"
import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { Eye, Pencil, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import PhotoFormDialog from "@/components/photo-form-dialog"
import DeletePhotoDialog from "@/components/delete-photo-dialog"

export default function Home() {
    const [photos, setPhotos] = useState([])
    const [loading, setLoading] = useState(true)
    const [formOpen, setFormOpen] = useState(false)
    const [deleteOpen, setDeleteOpen] = useState(false)
    const [selected, setSelected] = useState(null)

    const load = useCallback(async () => {
        try {
            const res = await fetch("/api/photos")
            if (!res.ok) throw new Error()
            setPhotos(await res.json())
        } catch {
            toast.error("Photos load nahi hui")
        } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => { load() }, [load])

    const openCreate = () => { setSelected(null); setFormOpen(true) }
    const openEdit = (p) => { setSelected(p); setFormOpen(true) }
    const openDelete = (p) => { setSelected(p); setDeleteOpen(true) }

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold">Photos</h1>
                    <p className="text-sm text-muted-foreground">Total: {photos.length}</p>
                </div>
                <Button onClick={openCreate}><Plus className="mr-2 h-4 w-4" />Add Photo</Button>
            </div>

            <div className="rounded-lg border">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead className="w-20">Image</TableHead>
                            <TableHead>Title</TableHead>
                            <TableHead className="hidden md:table-cell">Created</TableHead>
                            <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {loading ? (
                            <TableRow><TableCell colSpan={4} className="h-24 text-center text-muted-foreground">Loading...</TableCell></TableRow>
                        ) : photos.length === 0 ? (
                            <TableRow><TableCell colSpan={4} className="h-24 text-center text-muted-foreground">Abhi koi photo nahi hai</TableCell></TableRow>
                        ) : (
                            photos.map((p) => (
                                <TableRow key={p.id}>
                                    <TableCell>
                                        <Link href={`/photos/${p.id}`}>
                                            {/* eslint-disable-next-line @next/next/no-img-element */}
                                            <img src={p.imageUrl} alt={p.title} className="h-12 w-12 rounded-md object-cover" />
                                        </Link>
                                    </TableCell>
                                    <TableCell className="font-medium">
                                        <Link href={`/photos/${p.id}`} className="hover:underline">{p.title}</Link>
                                    </TableCell>
                                    <TableCell className="hidden md:table-cell text-muted-foreground">
                                        {new Date(p.createdAt).toLocaleDateString()}
                                    </TableCell>
                                    <TableCell className="text-right">
                                        <div className="flex justify-end gap-1">
                                            <Button asChild variant="ghost" size="icon"><Link href={`/photos/${p.id}`}><Eye className="h-4 w-4" /></Link></Button>
                                            <Button variant="ghost" size="icon" onClick={() => openEdit(p)}><Pencil className="h-4 w-4" /></Button>
                                            <Button variant="ghost" size="icon" onClick={() => openDelete(p)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
            </div>

            <PhotoFormDialog open={formOpen} onOpenChange={setFormOpen} photo={selected} onSaved={load} />
            <DeletePhotoDialog open={deleteOpen} onOpenChange={setDeleteOpen} photo={selected} onDeleted={load} />
        </div>
    )
}