const TONES = {
    success: "bg-success-tint text-success",
    warn: "bg-warn-tint text-warn",
    danger: "bg-danger-tint text-danger",
    neutral: "bg-well text-ink",
};

const DOTS = {
    success: "bg-success",
    warn: "bg-warn",
    danger: "bg-danger",
    neutral: "bg-muted",
};

// Maps the status values the app already receives to a tone.
// Anything unknown falls back to neutral.
const toneFor = (status) => {
    switch (String(status || "").toUpperCase()) {
        case "DELIVERED":
        case "PAID":
        case "COMPLETED":
        case "SUCCESS":
            return "success";
        case "PENDING":
            return "warn";
        case "CANCELLED":
        case "FAILED":
            return "danger";
        default:
            return "neutral";
    }
};

// "OUT_FOR_DELIVERY" -> "Out for delivery"
const labelFor = (status) => {
    const text = String(status || "Unknown").replace(/_/g, " ").toLowerCase();
    return text.charAt(0).toUpperCase() + text.slice(1);
};

function StatusBadge({ status }) {
    const tone = toneFor(status);

    return (
        <span
            className={`inline-flex items-center gap-1.5 rounded-[4px] px-2 py-1 text-xs font-medium ${TONES[tone]}`}
        >
            <span
                className={`h-1.5 w-1.5 rounded-full ${DOTS[tone]}`}
                aria-hidden="true"
            />
            {labelFor(status)}
        </span>
    );
}

export default StatusBadge;
