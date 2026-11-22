export type RoleName = "ADMIN" | "PHARMACIST" | "CASHIER" | "STOCK";
export type Actor = {
  id: string;
  pharmacyId: string;
  name: string;
  role: RoleName;
  permissions: string[];
};
