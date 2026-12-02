import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import SearchSelect from "./SearchSelect";

const options = [
  { value: "1", label: "Ana Pérez" },
  { value: "2", label: "Luis Torres" },
  { value: "3", label: "Sofía Díaz" },
];
function Example({ disabled = false }) {
  const [value, setValue] = useState("");
  return (
    <>
      <SearchSelect
        label="Compañero"
        options={options}
        value={value}
        onChange={setValue}
        disabled={disabled}
      />
      <output data-testid="value">{value}</output>
      <button>Fuera</button>
    </>
  );
}

it("filters names without accents, selects and clears a choice", () => {
  render(<Example />);
  const input = screen.getByRole("combobox", { name: "Compañero" });
  fireEvent.focus(input);
  fireEvent.change(input, { target: { value: "sofia" } });
  expect(screen.getAllByRole("option")).toHaveLength(1);
  fireEvent.click(screen.getByRole("option", { name: "Sofía Díaz" }));
  expect(input).toHaveValue("Sofía Díaz");
  expect(screen.getByTestId("value")).toHaveTextContent("3");
  expect(input).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(screen.getByRole("button", { name: "Limpiar Compañero" }));
  expect(input).toHaveValue("");
  expect(screen.getByTestId("value")).toBeEmptyDOMElement();
});

it("supports keyboard selection, escape and empty searches without selecting typed text", () => {
  render(<Example />);
  const input = screen.getByRole("combobox");
  fireEvent.keyDown(input, { key: "ArrowDown" });
  fireEvent.keyDown(input, { key: "ArrowDown" });
  fireEvent.keyDown(input, { key: "Enter" });
  expect(input).toHaveValue("Luis Torres");
  fireEvent.change(input, { target: { value: "nadie" } });
  expect(screen.getByText("No hay coincidencias.")).toBeVisible();
  expect(screen.getByTestId("value")).toBeEmptyDOMElement();
  fireEvent.keyDown(input, { key: "Enter" });
  expect(screen.getByTestId("value")).toBeEmptyDOMElement();
  fireEvent.keyDown(input, { key: "Escape" });
  expect(input).toHaveAttribute("aria-expanded", "false");
});

it("closes on blur and does not accept input when disabled", () => {
  const { rerender } = render(<Example />);
  const input = screen.getByRole("combobox");
  fireEvent.focus(input);
  expect(input).toHaveAttribute("aria-expanded", "true");
  fireEvent.blur(input, {
    relatedTarget: screen.getByRole("button", { name: "Fuera" }),
  });
  expect(input).toHaveAttribute("aria-expanded", "false");
  rerender(<Example disabled />);
  expect(input).toBeDisabled();
});
