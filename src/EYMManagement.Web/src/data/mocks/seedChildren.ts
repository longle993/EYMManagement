import {
  divisions,
  type Child,
  type FictionalChildPreview,
} from "@/features/children/childrenTypes";

const surnames = [
  "Nguyễn",
  "Trần",
  "Lê",
  "Phạm",
  "Võ",
  "Hoàng",
  "Bùi",
  "Đặng",
  "Đỗ",
  "Vũ",
];
const givenNames = [
  "Hồng An",
  "Minh Anh",
  "Gia Bảo",
  "Ngọc Châu",
  "Thanh Duy",
  "Bảo Hà",
  "Minh Khang",
  "Khánh Linh",
  "Hoàng Nam",
  "Phương Uyên",
];

export const seedChildren: readonly Child[] = Array.from(
  { length: 100 },
  (_, index) => {
    const division = divisions[index % divisions.length];
    const birthYear = 2012 + (index % 7);
    const month = String(1 + (index % 12)).padStart(2, "0");
    const day = String(1 + (index % 27)).padStart(2, "0");
    return {
      id: `child-${String(index + 1).padStart(3, "0")}`,
      name: `${surnames[Math.floor(index / givenNames.length)]} ${givenNames[index % givenNames.length]}`,
      birthDate: `${birthYear}-${month}-${day}`,
      division,
      classroom: `${division} ${1 + (index % 3)}`,
    };
  },
);

export const fictionalImportPreview: FictionalChildPreview = [
  {
    name: "Phan Thanh Thảo",
    birthDate: "2015-04-03",
    division: "Thiếu nhi",
    classroom: "Thiếu nhi 1",
  },
  {
    name: "Hà Gia Minh",
    birthDate: "2017-10-18",
    division: "Ấu nhi",
    classroom: "Ấu nhi 2",
  },
];
