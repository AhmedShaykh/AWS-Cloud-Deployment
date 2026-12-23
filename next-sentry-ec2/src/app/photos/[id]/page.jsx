import { Suspense } from "react";
import PhotoDetail from "@/components/PhotoDetail";
import { Loader2 } from "lucide-react";

const PhotoDetailPage = () => {
    return (
        <Suspense
            fallback={
                <div className="flex min-h-screen items-center justify-center">
                    <Loader2 className="h-16 w-16 animate-spin text-primary" />
                </div>
            }
        >
            <PhotoDetail />
        </Suspense>
    );
};

export default PhotoDetailPage;