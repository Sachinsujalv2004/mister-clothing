import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import LoginPage from "./page";

const { requireSession } = vi.hoisted(() => ({ requireSession: vi.fn() }));
vi.mock("@/auth/session", () => ({ requireSession }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => { throw new Error(`redirect:${path}`); },
}));

it("redirects a signed-in user to stock before rendering the login form", async () => {
  requireSession.mockResolvedValueOnce({ userId: "user" });
  await expect(LoginPage({ searchParams: Promise.resolve({}) })).rejects.toThrow("redirect:/stock");
});

it("shows the login form when there is no valid session", async () => {
  requireSession.mockResolvedValueOnce(null);
  const html = renderToStaticMarkup(await LoginPage({ searchParams: Promise.resolve({}) }));
  expect(html).toContain('name="username"');
  expect(html).toContain('name="password"');
});
