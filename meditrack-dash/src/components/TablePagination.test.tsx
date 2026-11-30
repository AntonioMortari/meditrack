import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { TablePagination } from "./TablePagination";

const noun = { singular: "residente", plural: "residentes" };

describe("TablePagination", () => {
  it("shows the visible range and total", () => {
    render(
      <TablePagination
        page={2}
        pageCount={3}
        total={25}
        pageSize={10}
        onPageChange={() => {}}
        noun={noun}
      />,
    );
    expect(screen.getByText("11–20")).toBeInTheDocument();
    expect(screen.getByText("25")).toBeInTheDocument();
  });

  it("calls onPageChange for next/previous and disables the edges", async () => {
    const onPageChange = vi.fn();
    render(
      <TablePagination
        page={1}
        pageCount={3}
        total={25}
        pageSize={10}
        onPageChange={onPageChange}
        noun={noun}
      />,
    );
    expect(screen.getByLabelText("Página anterior")).toBeDisabled();
    await userEvent.click(screen.getByLabelText("Próxima página"));
    expect(onPageChange).toHaveBeenCalledWith(2);
  });

  it("hides the page buttons when everything fits on one page", () => {
    render(
      <TablePagination
        page={1}
        pageCount={1}
        total={3}
        pageSize={10}
        onPageChange={() => {}}
        noun={noun}
      />,
    );
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
  });
});
