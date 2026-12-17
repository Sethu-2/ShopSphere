/**
 * The "datasheet row": label on the left, value on the right,
 * separated by a hairline.
 *
 * items: [{ label, value, mono?, strong? }]
 */
function DataList({ items, className = "" }) {
    return (
        <dl className={className}>
            {items.map((item) => (
                <div
                    key={item.label}
                    className="flex items-baseline justify-between gap-6 border-b border-line py-3 last:border-b-0"
                >
                    <dt className="text-sm text-muted">{item.label}</dt>
                    <dd
                        className={`min-w-0 break-words text-right text-sm figure ${
                            item.mono ? "font-mono" : ""
                        } ${item.strong ? "font-semibold text-ink" : "text-ink"}`}
                    >
                        {item.value}
                    </dd>
                </div>
            ))}
        </dl>
    );
}

export default DataList;
