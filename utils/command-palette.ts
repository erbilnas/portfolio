export type CommandGroup = "sections" | "projects" | "writing" | "actions";

export interface PaletteCommand {
  id: string;
  group: CommandGroup;
  label: string;
  keywords?: string[];
  hint?: string;
}

const normalize = (value: string) => value.trim().toLowerCase();

export function commandHaystack(command: PaletteCommand): string {
  return [command.id, command.label, command.hint, ...(command.keywords ?? [])]
    .filter((part): part is string => Boolean(part))
    .join(" ")
    .toLowerCase();
}

export function filterCommands<T extends PaletteCommand>(
  commands: T[],
  query: string,
): T[] {
  const needle = normalize(query);
  if (!needle) return commands;

  const tokens = needle.split(/\s+/).filter(Boolean);
  return commands.filter((command) => {
    const haystack = commandHaystack(command);
    return tokens.every((token) => haystack.includes(token));
  });
}

export function moveActiveIndex(
  current: number,
  delta: number,
  length: number,
): number {
  if (length <= 0) return 0;
  return (current + delta + length) % length;
}
