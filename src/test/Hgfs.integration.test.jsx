import React from "react";
import { describe, expect, it, beforeEach, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../App.jsx";
import { createProject } from "./helpers/appTestHelpers.js";

describe("Thingstead HGFS integration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it("creates a shaped intent, enforces WIP, approves a derivative, and prepares export evidence", async () => {
    const user = userEvent.setup();
    render(<App />);

    await createProject(user, "Automate UI testing", /hybrid governance/i);

    expect(await screen.findByRole("heading", { name: /thingstead hgfs/i })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/idea description/i), {
      target: { value: "Automate UI testing" },
    });
    fireEvent.change(screen.getByLabelText(/appetite weeks/i), {
      target: { value: "4" },
    });
    fireEvent.change(screen.getByLabelText(/constraints/i), {
      target: { value: "No external SaaS\nBrowser compatibility" },
    });
    fireEvent.change(screen.getByLabelText(/^problem$/i), {
      target: { value: "Manual regression testing is too slow." },
    });
    fireEvent.change(screen.getByLabelText(/success criteria/i), {
      target: { value: "80% reduction in manual testing time" },
    });
    fireEvent.change(screen.getByLabelText(/basecamp shaping document/i), {
      target: { value: "basecamp/doc/123" },
    });
    fireEvent.change(screen.getByLabelText(/jira governance epic/i), {
      target: { value: "JIRA-KEY-101" },
    });

    await user.click(screen.getByRole("button", { name: /shape intent/i }));
    expect(await screen.findByText(/hgfs intent shaped/i)).toBeInTheDocument();
    expect(screen.getByText(/shaped/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/in progress wip limit/i), {
      target: { value: "1" },
    });
    fireEvent.change(screen.getByLabelText(/work card/i), {
      target: { value: "Build Playwright harness" },
    });
    fireEvent.change(screen.getByLabelText(/^artifact id$/i), {
      target: { value: "artifact/test-suite" },
    });
    await user.click(screen.getByRole("button", { name: /add card/i }));
    await user.click(
      screen.getByRole("button", { name: /move build playwright harness to in progress/i })
    );

    fireEvent.change(screen.getByLabelText(/work card/i), {
      target: { value: "Generate test scenarios" },
    });
    await user.click(screen.getByRole("button", { name: /add card/i }));
    await user.click(
      screen.getByRole("button", { name: /move generate test scenarios to in progress/i })
    );
    expect(await screen.findByText(/in progress is at its wip limit/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/^adapter$/i), {
      target: { value: "ACDS" },
    });
    fireEvent.change(screen.getByLabelText(/derivative artifact id/i), {
      target: { value: "artifact/test-suite" },
    });
    fireEvent.change(screen.getByLabelText(/input hash/i), {
      target: { value: "b".repeat(64) },
    });
    fireEvent.change(screen.getByLabelText(/output hash/i), {
      target: { value: "c".repeat(64) },
    });
    await user.click(screen.getByRole("button", { name: /record receipt/i }));
    expect(await screen.findByText(/adapter receipt recorded/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/^reviewer$/i), {
      target: { value: "human:reviewer" },
    });
    fireEvent.change(screen.getByLabelText(/comments/i), {
      target: { value: "Approved after source comparison." },
    });
    await user.click(screen.getByRole("button", { name: /approve/i }));
    await waitFor(() => expect(screen.getByText(/accepted/i)).toBeInTheDocument());

    await user.click(screen.getByRole("button", { name: /prepare export/i }));
    await waitFor(() =>
      expect(screen.getByDisplayValue(/"status": "prepared"/i)).toBeInTheDocument()
    );
  }, 30000);
});
