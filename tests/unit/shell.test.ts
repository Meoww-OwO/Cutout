import { expect, test } from "vitest";
import Page from "../../app/page";
import Layout from "../../app/layout";

test("renders the local workspace", () => expect(Page().props.worker).toContain("worker.js"));
test("uses English before resolving the browser language", () => expect(Layout({ children: "Cutout" }).props.lang).toBe("en"));
