import type { Division } from "@/features/divisions/divisionTypes";

export const seedDivisions: readonly Division[] = [
  { id: "div-au-nhi", name: "Ấu nhi" },
  { id: "div-thieu-nhi", name: "Thiếu nhi" },
  { id: "div-nghia-si", name: "Nghĩa sĩ" },
  { id: "div-hiep-si", name: "Hiệp sĩ" },
  { id: "div-chien-con", name: "Chiên con" },
];

export const legacyDivisionIdByName: Readonly<Record<string, string>> = {
  "Ấu nhi": "div-au-nhi",
  "Thiếu nhi": "div-thieu-nhi",
  "Nghĩa sĩ": "div-nghia-si",
  "Hiệp sĩ": "div-hiep-si",
  "Chiên con": "div-chien-con",
};
