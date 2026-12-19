export function SegmentedChoice({
  label,
  value,
  onChange,
  options = ["low", "medium", "high"],
}) {
  const move = (event, current) => {
    if (
      !["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp"].includes(event.key)
    )
      return;
    event.preventDefault();
    const direction = ["ArrowRight", "ArrowDown"].includes(event.key) ? 1 : -1;
    const next =
      options[
        (options.indexOf(current) + direction + options.length) % options.length
      ];
    onChange(next);
    event.currentTarget.parentElement
      .querySelector(`[data-value="${next}"]`)
      ?.focus();
  };
  return (
    <div className="segmented-field">
      <span id={`${label.replaceAll(" ", "-")}-label`}>{label}</span>
      <div
        className="segmented-control"
        role="radiogroup"
        aria-labelledby={`${label.replaceAll(" ", "-")}-label`}
      >
        {options.map((option, i) => (
          <button
            key={option}
            type="button"
            role="radio"
            data-value={option}
            aria-checked={value === option}
            tabIndex={value === option || (!value && i === 0) ? 0 : -1}
            onClick={() => onChange(option)}
            onKeyDown={(event) => move(event, option)}
          >
            {option[0].toUpperCase() + option.slice(1)}
          </button>
        ))}
      </div>
    </div>
  );
}
