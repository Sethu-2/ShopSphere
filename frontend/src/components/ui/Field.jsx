/**
 * Labelled form control. The label is tied to the input with htmlFor/id,
 * and any extra props (name, value, onChange, required, pattern,
 * autoComplete ...) are passed straight to the control.
 *
 * Use as="textarea" for multi-line input.
 */
function Field({ label, name, as = "input", className = "", ...props }) {
    const Control = as;

    return (
        <div className={className}>
            <label
                htmlFor={name}
                className="mb-1.5 block text-sm font-medium text-ink"
            >
                {label}
            </label>

            <Control id={name} name={name} className="input" {...props} />
        </div>
    );
}

export default Field;
