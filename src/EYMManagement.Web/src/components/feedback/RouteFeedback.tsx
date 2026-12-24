import { Link, useInRouterContext } from "react-router-dom";

const routeErrors = {
  403: ["Không có quyền truy cập", "Bạn chưa có quyền mở trang này."],
  404: ["Không tìm thấy trang", "Địa chỉ này không có trong khu vực quản lý."],
  500: ["Đã xảy ra lỗi", "Hãy quay về tổng quan để tiếp tục."],
} as const;

export function RouteFeedback({
  status,
  embedded = false,
}: {
  status: keyof typeof routeErrors;
  embedded?: boolean;
}) {
  const [title, text] = routeErrors[status];
  const Heading = embedded ? "h3" : "h1";
  const inRouter = useInRouterContext();
  const linkStyle =
    "mt-5 inline-flex min-h-11 items-center font-medium text-primary underline";
  return (
    <section className="panel mx-auto max-w-xl p-8 text-center sm:mt-12">
      <Heading>{title}</Heading>
      <p className="mt-2 text-muted">{text}</p>
      {inRouter ? (
        <Link to="/" className={linkStyle}>
          Về tổng quan
        </Link>
      ) : (
        <a href="/" className={linkStyle}>
          Về tổng quan
        </a>
      )}
    </section>
  );
}
