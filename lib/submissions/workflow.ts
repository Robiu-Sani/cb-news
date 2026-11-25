import type { UserSubmissionStatus } from "@/models/user-submission";

const transitions: Record<UserSubmissionStatus, UserSubmissionStatus[]> = {
  pending: ["reviewing", "approved", "rejected", "needs-correction"],
  reviewing: ["approved", "rejected", "needs-correction"],
  "needs-correction": ["pending", "reviewing", "rejected"],
  approved: [],
  accepted: [],
  rejected: [],
  published: [],
};

export function canTransitionSubmission(
  current: UserSubmissionStatus,
  next: UserSubmissionStatus,
): boolean {
  return transitions[current].includes(next);
}

export function canPublishSubmission(
  status: UserSubmissionStatus,
  requireModeratorApproval: boolean,
): boolean {
  return requireModeratorApproval
    ? status === "approved" || status === "accepted"
    : ["pending", "reviewing", "approved", "accepted"].includes(status);
}
