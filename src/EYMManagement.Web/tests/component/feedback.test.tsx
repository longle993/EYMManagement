// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { RouteFeedback } from "@/components/feedback/RouteFeedback";

it.each([
  [403, /Không có quyền/],
  [404, /Không tìm thấy/],
  [500, /Đã xảy ra lỗi/],
] as const)(
  "offers localized recovery for status %i (AC-11, TC-09)",
  (status, heading) => {
    render(<RouteFeedback status={status} />);
    expect(screen.getByRole("heading", { name: heading })).toBeVisible();
    expect(screen.getByRole("link", { name: /Về tổng quan/ })).toHaveAttribute(
      "href",
      "/",
    );
  },
);
