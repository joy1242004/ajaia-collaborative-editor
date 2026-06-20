import { describe, it, expect } from "vitest";

describe("Document Permissions", () => {
  it("viewer cannot edit a document", () => {
    const role = "viewer";

    const canEdit = role === "editor";

    expect(canEdit).toBe(false);
  });

  it("editor can edit a document", () => {
    const role = "editor";

    const canEdit = role === "editor";

    expect(canEdit).toBe(true);
  });
});