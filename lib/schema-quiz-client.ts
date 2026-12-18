// Shared by the client Schema Quiz page and its send endpoint.

export const REFLECTIONS = [
  { id: "feels_true", label: "Which results feel true for me?" },
  { id: "surprised", label: "Did anything surprise me?" },
  { id: "shows_up", label: "When do my strongest patterns tend to show up in my life now?" },
  { id: "explore", label: "Which one would I like to understand better?" },
] as const;

export type ReflectionId = (typeof REFLECTIONS)[number]["id"];
