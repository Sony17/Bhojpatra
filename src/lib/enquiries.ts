/**
 * Contact-form enquiry store.
 *
 * Holds both contact-page messages and the curated-package requests raised
 * from the home page (`source: "custom-package"`, with the guest's menu &
 * budget PDF linked on the record), and Feast tier interest sign-ups
 * (`source: "feast-package-interest"`).
 *
 * The public contact page used to fake a success state and drop the message.
 * Submissions now persist here (Postgres/Neon or local JSON) so a future admin
 * "Enquiries" view can read them back. Same `createStore` idiom as the other
 * stores.
 */
import { randomUUID } from "crypto";
import { createStore } from "@/lib/store";

export type EnquirySource =
  | "contact-page"
  | "custom-package"
  | "feast-package-interest";

export interface EnquiryRecord {
  id: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  source: EnquirySource;
  createdAt: string;
  /** Same-origin link to the menu & budget PDF a custom-package guest attached
   *  from the home page. Absent for contact-page enquiries. */
  documentUrl?: string;
  /** The guest's own file name, for the admin link label. */
  documentName?: string;
  /** Feast package interest — structured fields for Admin → Enquiries columns. */
  packageId?: string;
  packageName?: string;
  city?: string;
  occasion?: string;
  eventDate?: string;
  guests?: number;
  venue?: string;
  /** Bhojpatra Special request details — ids from lib/specialEnquiry. */
  dateFlexible?: boolean;
  mealTime?: string;
  foodPreference?: string;
  budgetPerPlate?: string;
  serviceStyles?: string[];
  callTime?: string;
}
const store = createStore<EnquiryRecord>({
  table: "enquiries",
  idField: "id",
});

export function readEnquiries(): Promise<EnquiryRecord[]> {
  return store.list();
}

export function addEnquiry(rec: EnquiryRecord): Promise<void> {
  return store.upsert(rec);
}

export function newEnquiryId(): string {
  return `ENQ-${randomUUID().slice(0, 6).toUpperCase()}`;
}
