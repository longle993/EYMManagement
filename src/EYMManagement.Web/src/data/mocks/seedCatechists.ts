import type {
  Catechist,
  CatechistDraft,
} from "@/features/catechists/catechistsTypes";

const saintNames = [
  "Giuse",
  "Maria",
  "Têrêsa",
  "Phaolô",
  "Phêrô",
  "Anna",
  "",
  "Gioan",
] as const;

const surnames = [
  "Nguyễn Văn",
  "Trần Thị",
  "Lê Minh",
  "Phạm Ngọc",
  "Hoàng Quốc",
  "Võ Thanh",
  "Đặng Hải",
  "Bùi Thu",
] as const;

const givenNames = [
  "An",
  "Bình",
  "Châu",
  "Dũng",
  "Hà",
  "Huy",
  "Khanh",
  "Lan",
  "Linh",
  "Minh",
  "Nam",
  "Ngọc",
  "Phúc",
  "Quân",
  "Thảo",
  "Trang",
] as const;

export const seedCatechists: readonly Catechist[] = Array.from(
  { length: 32 },
  (_, index) => {
    const year = 1995 + (index % 10);
    const month = String((index % 12) + 1).padStart(2, "0");
    const day = String(((index * 3) % 26) + 1).padStart(2, "0");
    return {
      id: `cat-${String(index + 1).padStart(3, "0")}`,
      saintName: saintNames[index % saintNames.length],
      surnameAndMiddleName: surnames[index % surnames.length],
      givenName: `${givenNames[index % givenNames.length]} ${String(Math.floor(index / givenNames.length) + 1).padStart(2, "0")}`,
      dateOfBirth: `${year}-${month}-${day}`,
    };
  },
);

export const fictionalCatechistImportPreview: readonly CatechistDraft[] = [
  {
    saintName: "Giuse",
    surnameAndMiddleName: "Đỗ Hoàng",
    givenName: "Tâm",
    dateOfBirth: "2000-04-12",
  },
  {
    saintName: "",
    surnameAndMiddleName: "Phan Thị",
    givenName: "Yến",
    dateOfBirth: "2001-09-25",
  },
];
