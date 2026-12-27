import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import RfReceiverContext from "./RfReceiverContext";

describe("RF receiver context", () => {
  it("compares frequencies without claiming reception or a NOAA observation", () => {
    render(<RfReceiverContext />);
    fireEvent.click(screen.getByText("Receiver observatory · instrument capability"));
    expect(screen.getByText(/ESP32-C6: outside reported tuning range/)).toBeTruthy();
    expect(screen.getByText(/HF \(3–30 MHz\), the D-RAP propagation domain/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "GPS L1 · 1575.42 MHz" }));
    expect(screen.getByText(/ESP32-S3: outside reported tuning range/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "2.4 GHz reference" }));
    expect(screen.getByText(/ESP32-C6: inside reported tuning range/)).toBeTruthy();
    fireEvent.change(screen.getByRole("spinbutton", { name: "Frequency (MHz)" }), { target: { value: "" } });
    expect(screen.getByText("Enter a positive frequency in MHz.")).toBeTruthy();
    expect(screen.getByRole("link", { name: /Open ListenToSpace public station view/ }).getAttribute("href")).toBe("https://listentospace.com/#stations");
    expect(screen.getByText(/does not retrieve receiver data/)).toBeTruthy();
  });
});
