import { expect, it } from "vitest";
import { digitsOnly } from "@/features/barcode/read-digits";

it("remove letras e separadores sem perder zeros à esquerda", () => {
  expect(digitsOnly("PAT 00-012.34 / A")).toBe("0001234");
  expect(digitsOnly("ABC-/")).toBe("");
});
