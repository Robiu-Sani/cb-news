import Link from "next/link";

import {
  approveSubmission,
  publishSubmission,
  rejectSubmission,
  requestSubmissionCorrection,
  startSubmissionReview,
  updateApprovedSubmission,
  updateSubmissionWorkflowSettings,
} from "@/app/admin/submission-actions";
import { requirePermission } from "@/lib/clerk";
import { connectToDatabase } from "@/lib/mongodb";
import { hasPermission, type UserRole } from "@/lib/permissions";
import { canPublishSubmission } from "@/lib/submissions/workflow";
import { Category } from "@/models/category";
import { SubmissionWorkflowSettings } from "@/models/submission-workflow-settings";
import { UserSubmission, type UserSubmissionStatus } from "@/models/user-submission";

const statuses: UserSubmissionStatus[] = [
  "pending",
  "reviewing",
  "needs-correction",
  "approved",
  "accepted",
  "rejected",
  "published",
];

const statusNames: Record<UserSubmissionStatus, string> = {
  pending: "Pending",
  reviewing: "Under review",
  "needs-correction": "Needs correction",
  approved: "Approved for editing",
  accepted: "Accepted (legacy)",
  rejected: "Rejected",
  published: "Published",
};

export default async function AdminSubmissionsPage({
  searchParams,
}: {
  searchParams?: Promise<{ status?: string }>;
}) {
  const { dbUser } = await requirePermission("news.approve");
  await connectToDatabase();
  const params = await searchParams;
  const selectedStatus = statuses.includes(params?.status as UserSubmissionStatus)
    ? (params?.status as UserSubmissionStatus)
    : undefined;
  const [settings, submissions, categories] = await Promise.all([
    SubmissionWorkflowSettings.findOne({ key: "user-submissions" })
      .lean()
      .exec(),
    UserSubmission.find({
      deletedAt: null,
      ...(selectedStatus ? { status: selectedStatus } : {}),
    })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean()
      .exec(),
    Category.find({ isActive: true, isVisible: true, deletedAt: null })
      .select("name nameBn")
      .sort({ order: 1, name: 1 })
      .lean()
      .exec(),
  ]);
  const canPublish = hasPermission(
    dbUser.role as UserRole,
    settings?.requireEditorApproval === false ? "news.approve" : "news.publish",
  );

  return (
    <section className="mx-auto w-full max-w-6xl">
      <header className="mb-6">
        <p className="text-xs font-semibold tracking-[0.18em] text-primary">
          EDITORIAL MODERATION
        </p>
        <h1 className="mt-2 text-3xl font-semibold">User submissions</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
          Submissions remain private until a permitted editor explicitly publishes
          them. Moderation changes, reviewer, notes, and timestamps are recorded.
        </p>
      </header>

      {dbUser.role === "super-admin" ? (
        <section className="mb-6 rounded-xl border bg-card p-5">
          <h2 className="font-semibold">Workflow requirements</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Defaults enforce moderator approval followed by editor publication.
          </p>
          <form action={updateSubmissionWorkflowSettings} className="mt-4 flex flex-wrap items-center gap-5">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="requireModeratorApproval"
                defaultChecked={settings?.requireModeratorApproval ?? true}
              />
              Require moderator review
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name="requireEditorApproval"
                defaultChecked={settings?.requireEditorApproval ?? true}
              />
              Require editor publication
            </label>
            <button className="rounded-md border px-4 py-2 text-sm">Save workflow</button>
          </form>
        </section>
      ) : null}

      <nav className="mb-5 flex flex-wrap gap-2" aria-label="Submission status filters">
        <StatusLink href="/admin/submissions" active={!selectedStatus} label="All" />
        {statuses.map((status) => (
          <StatusLink
            key={status}
            href={`/admin/submissions?status=${status}`}
            active={selectedStatus === status}
            label={statusNames[status]}
          />
        ))}
      </nav>

      {submissions.length ? (
        <div className="space-y-5">
          {submissions.map((submission) => {
            const category = categories.find(
              (item) => item._id.toString() === submission.category?.toString(),
            );
            const subCategory = categories.find(
              (item) => item._id.toString() === submission.subCategory?.toString(),
            );
            return (
            <article className="rounded-xl border bg-card p-5" key={submission._id.toString()}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold">{submission.title}</h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {statusNames[submission.status]} · submitted {formatDate(submission.createdAt)}
                    {submission.reviewer ? ` · reviewer ${submission.reviewer.toString()}` : ""}
                  </p>
                </div>
                <span className="rounded-full border px-3 py-1 text-xs">{submission.status}</span>
              </div>
              <p className="mt-4 text-sm leading-6">{submission.description}</p>
              <div className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
                <p><strong>Reporter:</strong> {submission.submitterName}</p>
                <p><strong>Email:</strong> <a className="underline" href={`mailto:${submission.submitterEmail}`}>{submission.submitterEmail}</a></p>
                {submission.submitterPhone ? <p><strong>Phone:</strong> {submission.submitterPhone}</p> : null}
                {submission.location ? <p><strong>Location:</strong> {submission.location}</p> : null}
                {submission.originalUrl ? <p><strong>Source:</strong> <a className="break-all text-primary underline" href={submission.originalUrl} target="_blank" rel="noreferrer">{submission.originalUrl}</a></p> : null}
                <p><strong>Category:</strong> {category?.nameBn ?? category?.name ?? "Uncategorized"}{subCategory ? ` / ${subCategory.nameBn || subCategory.name}` : ""}</p>
              </div>
              <details className="mt-4">
                <summary className="cursor-pointer text-sm font-semibold">Read submission</summary>
                <div className="mt-3 whitespace-pre-wrap rounded-lg bg-secondary/50 p-4 text-sm leading-7">
                  {submission.content}
                </div>
              </details>
              {submission.featuredImage ? (
                <p className="mt-3 text-sm">
                  <a className="text-primary underline" href={submission.featuredImage} target="_blank" rel="noreferrer">Open featured image</a>
                </p>
              ) : null}
              {submission.supportingImages?.length ? (
                <ul className="mt-2 flex flex-wrap gap-3 text-sm">
                  {submission.supportingImages.map((url) => (
                    <li key={url}><a className="text-primary underline" href={url} target="_blank" rel="noreferrer">Supporting image</a></li>
                  ))}
                </ul>
              ) : null}
              {submission.additionalInfo ? (
                <p className="mt-3 text-sm"><strong>Additional information:</strong> {submission.additionalInfo}</p>
              ) : null}
              {["approved", "accepted"].includes(submission.status) &&
              ["editor", "admin", "super-admin"].includes(dbUser.role) ? (
                <details className="mt-4">
                  <summary className="cursor-pointer text-sm font-semibold">Edit approved submission</summary>
                  <form action={updateApprovedSubmission.bind(null, submission._id.toString())} className="mt-3 grid gap-3">
                    <label className="grid gap-1 text-sm">
                      Title
                      <input className="rounded-md border bg-background px-3 py-2" name="title" defaultValue={submission.title} required minLength={5} maxLength={220} />
                    </label>
                    <label className="grid gap-1 text-sm">
                      Summary
                      <textarea className="rounded-md border bg-background px-3 py-2" name="description" defaultValue={submission.description} required minLength={20} maxLength={600} rows={2} />
                    </label>
                    <label className="grid gap-1 text-sm">
                      Article content
                      <textarea className="rounded-md border bg-background px-3 py-2" name="content" defaultValue={submission.content} required minLength={50} maxLength={50000} rows={8} />
                    </label>
                    <label className="grid gap-1 text-sm">
                      Category
                      <select className="rounded-md border bg-background px-3 py-2" name="category" defaultValue={submission.category?.toString() ?? ""} required>
                        <option value="" disabled>Select a category</option>
                        {categories.map((category) => (
                          <option key={category._id.toString()} value={category._id.toString()}>
                            {category.nameBn || category.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button className="w-fit rounded-md border px-3 py-2 text-xs font-semibold">Save editorial changes</button>
                  </form>
                </details>
              ) : null}
              {submission.reviewerNotes ? (
                <p className="mt-3 rounded-lg border p-3 text-sm"><strong>Latest review note:</strong> {submission.reviewerNotes}</p>
              ) : null}

              <section className="mt-5 border-t pt-4">
                <h3 className="text-sm font-bold">Review history</h3>
                {submission.moderationHistory?.length ? (
                  <ol className="mt-2 space-y-2 text-xs">
                    {submission.moderationHistory.map((entry, index) => (
                      <li className="border-l-2 pl-3" key={`${entry.status}-${index}`}>
                        <strong>{statusNames[entry.status]}</strong> · {entry.actor?.toString() ?? "Reporter"} · {formatDate(entry.createdAt)}
                        {entry.note ? <p className="mt-1 text-muted-foreground">{entry.note}</p> : null}
                      </li>
                    ))}
                  </ol>
                ) : <p className="mt-2 text-xs text-muted-foreground">No review actions yet.</p>}
              </section>

              <div className="mt-5 flex flex-wrap gap-2 border-t pt-4">
                {["pending", "needs-correction"].includes(submission.status) &&
                ["moderator", "admin", "super-admin"].includes(dbUser.role) ? (
                  <ActionForm
                    action={startSubmissionReview.bind(null, submission._id.toString())}
                    button="Start review"
                    noteLabel="Review note (optional)"
                  />
                ) : null}
                {["pending", "reviewing"].includes(submission.status) &&
                ["moderator", "admin", "super-admin"].includes(dbUser.role) ? (
                  <>
                    <ActionForm
                      action={approveSubmission.bind(null, submission._id.toString())}
                      button="Approve for editing"
                      noteLabel="Approval note (optional)"
                    />
                    <ActionForm
                      action={requestSubmissionCorrection.bind(null, submission._id.toString())}
                      button="Request correction"
                      noteLabel="Correction instructions"
                      required
                    />
                    <ActionForm
                      action={rejectSubmission.bind(null, submission._id.toString())}
                      button="Reject"
                      noteLabel="Rejection reason"
                      required
                    />
                  </>
                ) : null}
                {canPublish &&
                canPublishSubmission(
                  submission.status,
                  settings?.requireModeratorApproval ?? true,
                ) ? (
                  <ActionForm
                    action={publishSubmission.bind(null, submission._id.toString())}
                    button="Publish"
                    noteLabel="Publication note (optional)"
                  />
                ) : null}
                {submission.createdNews ? (
                  <Link className="rounded-md border px-3 py-2 text-xs" href={`/news/reader-submission-${submission._id.toString()}`}>
                    Open published article
                  </Link>
                ) : null}
              </div>
            </article>
            );
          })}
        </div>
      ) : (
        <p className="rounded-xl border p-8 text-center text-sm text-muted-foreground">
          No submissions match this status.
        </p>
      )}
    </section>
  );
}

function ActionForm({
  action,
  button,
  noteLabel,
  required = false,
}: {
  action: (formData: FormData) => void | Promise<void>;
  button: string;
  noteLabel: string;
  required?: boolean;
}) {
  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
      <label className="grid gap-1 text-xs text-muted-foreground">
        {noteLabel}
        <input className="h-9 w-48 rounded-md border bg-background px-2 text-foreground" name="note" maxLength={3000} required={required} />
      </label>
      <button className="h-9 rounded-md border px-3 text-xs font-semibold">{button}</button>
    </form>
  );
}

function StatusLink({
  href,
  active,
  label,
}: {
  href: string;
  active: boolean;
  label: string;
}) {
  return (
    <Link className={`rounded-full border px-3 py-1.5 text-xs ${active ? "bg-primary text-primary-foreground" : "hover:bg-secondary"}`} href={href}>
      {label}
    </Link>
  );
}

function formatDate(value?: Date | string) {
  return value
    ? new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" }).format(new Date(value))
    : "—";
}
