"use client";
import { useSyncExternalStore } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Sun, Moon, Monitor } from "lucide-react";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import { useTheme } from "next-themes";

const Modetoggle = () => {

    const { theme, setTheme } = useTheme();

    // false on the server, true in the browser (avoids hydration mismatch)
    const mounted = useSyncExternalStore(
        () => () => { },
        () => true,
        () => false
    );

    // theme = "light" | "dark" | "system" (what the user picked, not the resolved one)
    const Icon = !mounted ? Monitor : theme === "light" ? Sun : theme === "dark" ? Moon : Monitor;

    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                className={buttonVariants({ variant: "outline", size: "icon" })}
            >
                <Icon className="h-5 w-5" />

                <span className="sr-only">Toggle Theme</span>
            </DropdownMenuTrigger>

            <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => setTheme("light")}>
                    <Sun className="mr-2 h-4 w-4" />
                    Light
                </DropdownMenuItem>

                <DropdownMenuItem onClick={() => setTheme("dark")}>
                    <Moon className="mr-2 h-4 w-4" />
                    Dark
                </DropdownMenuItem>

                <DropdownMenuItem onClick={() => setTheme("system")}>
                    <Monitor className="mr-2 h-4 w-4" />
                    System
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
};

export default Modetoggle;