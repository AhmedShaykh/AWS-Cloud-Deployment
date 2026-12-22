import ModeToggle from "@/components/ModeToggle";
import { ImageIcon } from "lucide-react";
import Link from "next/link";

const Header = () => {
    return (
        <header className="border-b">
            <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 md:px-8">
                <Link href="/" className="flex items-center gap-2 font-semibold">
                    <ImageIcon className="h-5 w-5" />
                    Photo Manager
                </Link>

                <ModeToggle />
            </div>
        </header>
    );
};

export default Header;