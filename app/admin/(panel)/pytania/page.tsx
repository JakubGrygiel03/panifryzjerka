import { FaqForm } from "@/components/admin/faq-form";
import { getFaqItems } from "@/lib/cms/store";

export default async function FaqAdminPage() {
  return <FaqForm items={await getFaqItems()} />;
}
