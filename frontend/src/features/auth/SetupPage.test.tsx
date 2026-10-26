import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SetupPage } from "./SetupPage";
import { ThemeProvider } from "../../hooks/useTheme";
import * as Endpoints from "../../api/endpoints";
import { ApiError } from "../../api/client";

function renderSetup() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <MemoryRouter initialEntries={["/setup"]}>
          <Routes>
            <Route path="/setup" element={<SetupPage />} />
            <Route
              path="/login"
              element={<p data-testid="login-stub">login</p>}
            />
          </Routes>
        </MemoryRouter>
      </ThemeProvider>
    </QueryClientProvider>,
  );
}

function fill(values: Record<string, string>) {
  for (const [id, value] of Object.entries(values)) {
    fireEvent.change(screen.getByTestId(`setup-${id}`), { target: { value } });
  }
}

const GOOD = {
  code: "local-setup-code",
  name: "Yash Maithani",
  username: "owner",
  email: "owner@example.com",
  password: "OwnerPass-2026!",
  confirm: "OwnerPass-2026!",
};

describe("First-run setup page (feature #5a)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("creates the owner on a new install and sends them to sign in", async () => {
    vi.spyOn(Endpoints, "fetchSetupStatus").mockResolvedValue({
      setupRequired: true,
      setupEnabled: true,
    });
    const submit = vi
      .spyOn(Endpoints, "submitFirstRunSetup")
      .mockResolvedValue({ username: "owner" });
    renderSetup();

    await screen.findByTestId("setup-form");
    fill({ ...GOOD, confirm: "different-pass-1" });
    fireEvent.click(screen.getByTestId("setup-submit"));
    expect(
      await screen.findByText("Passwords do not match."),
    ).toBeInTheDocument();
    expect(submit).not.toHaveBeenCalled();

    fill({ confirm: GOOD.confirm });
    fireEvent.click(screen.getByTestId("setup-submit"));
    await waitFor(() =>
      expect(submit).toHaveBeenCalledWith({
        setupCode: "local-setup-code",
        name: "Yash Maithani",
        username: "owner",
        email: "owner@example.com",
        password: "OwnerPass-2026!",
      }),
    );
    expect(await screen.findByTestId("login-stub")).toBeInTheDocument();
  });

  it("shows a wrong setup code next to the code field", async () => {
    vi.spyOn(Endpoints, "fetchSetupStatus").mockResolvedValue({
      setupRequired: true,
      setupEnabled: true,
    });
    vi.spyOn(Endpoints, "submitFirstRunSetup").mockRejectedValue(
      new ApiError({
        status: 422,
        code: "VALIDATION_ERROR",
        message: "Validation failed",
        fieldErrors: [
          { field: "setupCode", message: "The setup code is not correct" },
        ],
      }),
    );
    renderSetup();
    await screen.findByTestId("setup-form");
    fill(GOOD);
    fireEvent.click(screen.getByTestId("setup-submit"));
    expect(
      await screen.findByText("The setup code is not correct"),
    ).toBeInTheDocument();
  });

  it("is closed once an owner exists", async () => {
    vi.spyOn(Endpoints, "fetchSetupStatus").mockResolvedValue({
      setupRequired: false,
      setupEnabled: true,
    });
    renderSetup();
    expect(await screen.findByTestId("setup-closed")).toBeInTheDocument();
    expect(screen.queryByTestId("setup-form")).not.toBeInTheDocument();
  });
});
