"use client";

import { useSiteContent } from "@/lib/sitePages";

/** The site's one contact address (Admin → Content Control → Contact), as a
 *  mailto link — the same address the footer and the Terms page show. */
export default function ContactEmailLink() {
  const { contact } = useSiteContent();
  return (
    <a href={`mailto:${contact.email}`} className="font-semibold text-maroon underline-offset-2 hover:underline">
      {contact.email}
    </a>
  );
}
