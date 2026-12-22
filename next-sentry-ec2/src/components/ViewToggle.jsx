"use client";
import { LayoutGrid, List } from "lucide-react";
import { Button } from "@/components/ui/button";

const ViewToggle = ({ view, onChange }) => {
    return (
        <div className="inline-flex rounded-lg border p-1">
            <Button
                type="button"
                size="icon"
                variant={view === "grid" ? "secondary" : "ghost"}
                aria-label="Grid view"
                onClick={() => onChange("grid")}
            >
                <LayoutGrid className="h-4 w-4" />
            </Button>

            <Button
                type="button"
                size="icon"
                variant={view === "table" ? "secondary" : "ghost"}
                aria-label="Table view"
                onClick={() => onChange("table")}
            >
                <List className="h-4 w-4" />
            </Button>
        </div>
    );
};

export default ViewToggle;