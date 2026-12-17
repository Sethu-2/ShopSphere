import { useState } from "react";
import { ImageOff } from "lucide-react";

/**
 * Product photo on a neutral well. Falls back to an icon tile when the
 * product has no image or the image fails to load.
 *
 * `className` controls the size of the well (e.g. "aspect-square" or "h-24 w-24").
 */
function ProductImage({ src, alt, className = "aspect-square", padding = "p-4" }) {
    const [failedSrc, setFailedSrc] = useState(null);
    const hasImage = Boolean(src) && failedSrc !== src;

    return (
        <div
            className={`flex items-center justify-center overflow-hidden rounded-[6px] bg-well ${className}`}
        >
            {hasImage ? (
                <img
                    src={src}
                    alt={alt}
                    loading="lazy"
                    onError={() => setFailedSrc(src)}
                    className={`h-full w-full object-contain mix-blend-multiply ${padding}`}
                />
            ) : (
                <ImageOff
                    size={28}
                    className="text-muted"
                    role="img"
                    aria-label="No image available"
                />
            )}
        </div>
    );
}

export default ProductImage;
