import type { Child, ChildListQuery } from "@/features/children/childrenTypes";

export const childQuery: ChildListQuery = {
  q: "",
  division: null,
  bornFrom: null,
  bornTo: null,
  sort: "name-asc",
  page: 1,
  pageSize: 25,
};

export const childDraft = {
  name: "Trần Minh Thử",
  birthDate: "2013-06-10",
  division: "Thiếu nhi",
  classroom: "Lớp mẫu",
};

export const childrenFixture: Child[] = [
  ...Array.from({ length: 30 }, (_, index) => ({
    ...childDraft,
    id: `a-${String(index).padStart(2, "0")}`,
    name: `An ${String(index).padStart(2, "0")}`,
    birthDate: index % 2 === 0 ? "2012-04-10" : "2014-05-10",
    division: index % 3 ? "Thiếu nhi" : "Ấu nhi",
  })),
  { ...childDraft, id: "later", name: "Vũ Người Tìm" },
  { ...childDraft, id: "tie-b", name: "Yến Trùng" },
  { ...childDraft, id: "tie-a", name: "Yến Trùng" },
];

export const labels = {
  create: "Thêm mới",
  edit: "Sửa",
  delete: "Xóa",
  import: "Nhập Excel",
  export: "Xuất Excel",
  save: "Lưu",
  cancel: "Hủy",
  name: "Họ và tên",
  birthDate: "Ngày sinh",
  search: "Tìm kiếm thiếu nhi",
  division: "Ngành",
  pageSize: "Số dòng mỗi trang",
} as const;
