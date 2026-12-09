import { screen, within } from "@testing-library/react";
import type userEvent from "@testing-library/user-event";

/** The open menu's own items' words, without its submenus'. */
export function menuItems(): (string | null)[] {
  return within(screen.getAllByRole("menu")[0]!)
    .getAllByRole("menuitem")
    .map((item) => item.textContent);
}

/** The words of the items in the open menu's submenu `name`, which the pointer resting on it opens. */
export async function submenuItems(user: ReturnType<typeof userEvent.setup>, name: string): Promise<(string | null)[]> {
  await user.hover(screen.getByRole("menuitem", { name }));
  return within(screen.getByRole("menu", { name }))
    .getAllByRole("menuitem")
    .map((item) => item.textContent);
}
