/**
 * Ring colours and icons a tab can pick. Amber and red are left out on
 * purpose: they mean "at risk" and "lost" everywhere in the app.
 */

export const TAB_COLORS = [
  { value: "#5BE37D", label: "Phosphor" },
  { value: "#5BC8E3", label: "Cyan" },
  { value: "#7AA2FF", label: "Blue" },
  { value: "#B392F0", label: "Violet" },
  { value: "#F47FC0", label: "Pink" },
  { value: "#C3E35B", label: "Lime" },
  { value: "#4FD1B5", label: "Teal" },
  { value: "#CFE0CC", label: "Paper" },
] as const;

export const HOME_COLOR = "#5BE37D";
export const DEFAULT_TAB_COLOR = TAB_COLORS[1].value;

export const TAB_ICONS = ["🏃", "📚", "💻", "🎸", "🧘", "💪", "✍️", "🌱", "🎯", "🗣️", "🍎", "💧", "🎨", "🧠", "😴", "⭐"] as const;

export const DEFAULT_TAB_ICON = "🎯";
