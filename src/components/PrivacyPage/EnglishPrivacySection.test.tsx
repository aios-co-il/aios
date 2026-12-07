import { render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, test } from "vitest";
import Privacy from "@/pages/Privacy";

const LIMITED_USE_DISCLOSURE =
  "AIOS's use and transfer to any other app of information received from Google APIs will adhere to the Google API Services User Data Policy, including the Limited Use requirements.";

describe("public privacy page English section", () => {
  test("shows Google's Limited Use disclosure word for word", () => {
    const english = renderPrivacy();
    const disclosure = english.getByText(/use and transfer to any other app/);

    expect(disclosure.textContent).toBe(LIMITED_USE_DISCLOSURE);
    expect(
      english.getByRole("link", {
        name: "Google API Services User Data Policy",
      }),
    ).toHaveAttribute(
      "href",
      "https://developers.google.com/terms/api-services-user-data-policy",
    );
  });

  test("states that Google data does not train generalized AI models", () => {
    const english = renderPrivacy();

    expect(
      english.getByText(
        /do not use Google user data to develop, improve or train generalized AI/,
      ),
    ).toBeInTheDocument();
  });

  test("names OpenAI as the recipient of Gmail invoice content", () => {
    const english = renderPrivacy();
    const invoiceImport = english.getByText("Invoice import from Gmail:");

    expect(invoiceImport.closest("li")).toHaveTextContent(
      /attachment \(PDF or image\).*are sent to OpenAI/,
    );
  });

  test("names the AI providers Carmen can send Google data to", () => {
    const english = renderPrivacy();
    const carmen = english.getByText("Carmen assistant:");

    expect(carmen.closest("li")).toHaveTextContent(
      /Google Gemini, Anthropic Claude or OpenAI/,
    );
  });

  test("discloses Carmen memory and voice input processing", () => {
    const english = renderPrivacy();

    expect(english.getByText("Carmen memory:").closest("li")).toHaveTextContent(
      /conversation text.*is sent to OpenAI/,
    );
    expect(english.getByText("Carmen voice:").closest("li")).toHaveTextContent(
      /your spoken questions and her answers are processed by OpenAI or ElevenLabs/,
    );
  });
});

/** Render the public route and scope queries to its English policy. */
function renderPrivacy() {
  render(
    <MemoryRouter initialEntries={["/privacy"]}>
      <Routes>
        <Route path="/privacy" element={<Privacy />} />
      </Routes>
    </MemoryRouter>,
  );

  return within(
    screen.getByRole("region", { name: "Privacy Policy Summary (English)" }),
  );
}
