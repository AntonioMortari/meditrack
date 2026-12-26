import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { QuickNavigation } from "./QuickNavigation";

const navigate = vi.fn();
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => navigate }));

describe("QuickNavigation", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("opens with the keyboard shortcut and navigates to a selected allowed area", async () => {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    Element.prototype.scrollIntoView = vi.fn();
    render(<QuickNavigation items={[{ label: "Agenda do dia", to: "/plantao", icon: "event" }]} />);
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    expect(await screen.findByRole("dialog", { name: "Navegação rápida" })).toBeInTheDocument();
    fireEvent.click(screen.getByText("Agenda do dia"));
    await waitFor(() => expect(navigate).toHaveBeenCalledWith({ to: "/plantao" }));
  });
});
