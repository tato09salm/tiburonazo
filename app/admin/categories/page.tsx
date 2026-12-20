import { getCategories } from "@/actions/category.actions";
import { CategoriesClient } from "@/components/admin/categories/CategoriesClient";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Categorías - Admin" };

export default async function AdminCategoriesPage() {
  const categories = await getCategories();

  return <CategoriesClient categories={categories} />;
}
