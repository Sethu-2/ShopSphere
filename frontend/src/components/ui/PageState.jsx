import { Loader2 } from "lucide-react";

/**
 * One shared block for loading, error, empty and not-found states.
 *
 * kind: "loading" | "error" | "empty"
 * Pass `action` (a node, usually a Link or button) for a next step.
 */
function PageState({ kind = "empty", title, message, action, className = "" }) {
    const isLoading = kind === "loading";
    const isError = kind === "error";

    return (
        <div
            role={isError ? "alert" : "status"}
            className={`mx-auto flex max-w-md flex-col items-center px-4 py-16 text-center ${className}`}
        >
            {isLoading && (
                <Loader2
                    size={22}
                    className="mb-3 animate-spin text-muted"
                    aria-hidden="true"
                />
            )}

            {title && (
                <h2 className="text-xl font-semibold text-ink">{title}</h2>
            )}

            {message && (
                <p
                    className={`mt-2 text-sm ${
                        isError ? "text-danger" : "text-muted"
                    }`}
                >
                    {message}
                </p>
            )}

            {action && <div className="mt-6">{action}</div>}
        </div>
    );
}

export default PageState;
