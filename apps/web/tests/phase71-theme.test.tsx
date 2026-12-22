import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeToggle } from "@/components/shell/ThemeToggle";
import { THEME_KEY } from "@/lib/theme";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.localStorage.removeItem(THEME_KEY);
  delete document.documentElement.dataset.theme;
});

describe("GINGA · preferência de tema", () => {
  it("abre no claro, alterna por teclado e mantém a escolha na troca de cabeçalho", async () => {
    const user = userEvent.setup();
    const first = render(<ThemeToggle />);
    const button = screen.getByRole("switch", { name: "Modo escuro" });
    expect(button).toHaveAttribute("aria-checked", "false");
    button.focus();
    await user.keyboard(" ");
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(window.localStorage.getItem(THEME_KEY)).toBe("dark");
    first.unmount();
    render(<ThemeToggle />);
    expect(screen.getByRole("switch")).toHaveAttribute("aria-checked", "true");
    await user.click(screen.getByRole("switch"));
    expect(window.localStorage.getItem(THEME_KEY)).toBe("light");
  });

  it("sincroniza outra aba sem resetar a tela", () => {
    render(<ThemeToggle />);
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: THEME_KEY, newValue: "dark" }));
    });
    expect(screen.getByRole("switch")).toHaveAttribute("aria-checked", "true");
  });

  it("continua operacional quando o navegador bloqueia a gravação", async () => {
    const user = userEvent.setup();
    const store = window.localStorage;
    const target = Object.hasOwn(store, "setItem") ? store : Storage.prototype;
    vi.spyOn(target, "setItem").mockImplementation(() => {
      throw new Error("Armazenamento bloqueado");
    });
    render(<ThemeToggle />);
    await user.click(screen.getByRole("switch"));
    expect(screen.getByRole("switch")).toHaveAttribute("aria-checked", "true");
  });
});
