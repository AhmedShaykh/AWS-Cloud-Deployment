import Link from "next/link";
import { ImageIcon } from "lucide-react";
import ModeToggle from "@/components/mode-toggle";

const Header = () => (
    <header className="border-b">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 md:px-8">
            <Link href="/" className="flex items-center gap-2 font-semibold">
                <ImageIcon className="h-5 w-5" />
                Photo Manager
            </Link>
            <ModeToggle />
        </div>
    </header>
);

export default Header;