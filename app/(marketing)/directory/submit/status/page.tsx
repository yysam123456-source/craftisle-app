import SubmissionStatusClient from "./client";
import { constructMetadata } from "@/lib/utils";

export const metadata = constructMetadata({
  title: "Submission Status — Check Your Directory Submission",
  description: "Check the review status of a resource you submitted to the Craftisle directory using your receipt id.",
  canonical: "https://craftisle.com/directory/submit/status",
  noIndex: true,
});

export default function SubmissionStatusPage() {
  return <SubmissionStatusClient />;
}
