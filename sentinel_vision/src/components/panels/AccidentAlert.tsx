// src/components/panels/AccidentAlert.tsx

interface Props {
  type: string | null;
}

const TYPE_LABELS: Record<string, string> = {
  "vehicle-collision":       "Vehicle Collision",
  "person-down-near-vehicle":"Person Down Near Vehicle",
  "person-trapped":          "Person Trapped",
  "heavy-vehicle-collision": "Heavy Vehicle Collision",
};

export default function AccidentAlert({ type }: Props) {
  const label = type ? (TYPE_LABELS[type] ?? type.replace(/-/g, " ")) : "Accident Detected";

  return (
    <div className="accident-alert" role="alert">
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
        <path
          d="M8 1L15 14H1L8 1Z"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
          fill="none"
        />
        <path d="M8 6V9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="8" cy="11.5" r="0.75" fill="currentColor" />
      </svg>
      <span>⚠ {label.toUpperCase()}</span>
    </div>
  );
}