export const blankLine = () => ({
  id: makeSessionId(),
  account: "",
  side: "debit",
  amount: "",
});
export const money = (value) =>
  `${value < 0 ? "−" : ""}₹${Math.abs(value ?? 0).toLocaleString("en-IN")}`;
export const TOTAL_HINTS = 3;
export const makeSessionId = () =>
  `PF-${globalThis.crypto?.randomUUID?.().slice(0, 8) ?? Math.random().toString(36).slice(2, 10)}`;
export function MiniMark() {
  return (
    <span className="mini-mark" aria-hidden="true">
      <i />
      <i />
      <i />
    </span>
  );
}

export function InstructorButton({ onClick }) {
  return (
    <button className="instructor-trigger" onClick={onClick}>
      Instructor mode
    </button>
  );
}
