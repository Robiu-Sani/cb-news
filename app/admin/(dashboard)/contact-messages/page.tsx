import { updateContactMessageStatus, recordContactReply } from "@/app/admin/cms-actions";
import { requirePermission } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import { ContactMessage } from "@/models/contact-message";

const statuses = ["unread", "read", "replied", "archived"] as const;

export default async function ContactMessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  await requirePermission("settings.manage");
  const params = await searchParams;
  const query = params.q?.trim().slice(0, 100) ?? "";
  const status = statuses.find((item) => item === params.status);
  await connectToDatabase();
  const filter = {
    deletedAt: null,
    ...(status ? { status } : {}),
    ...(query
      ? {
          $or: [
            { name: new RegExp(escapeRegex(query), "i") },
            { email: new RegExp(escapeRegex(query), "i") },
            { subject: new RegExp(escapeRegex(query), "i") },
            { message: new RegExp(escapeRegex(query), "i") },
          ],
        }
      : {}),
  };
  const messages = await ContactMessage.find(filter)
    .sort({ createdAt: -1 })
    .limit(100)
    .populate("replies.repliedBy", "displayName")
    .lean()
    .exec();

  return (
    <section className="mx-auto w-full max-w-5xl">
      <header className="mb-6">
        <p className="text-xs font-semibold tracking-[0.18em] text-primary">INBOX</p>
        <h1 className="mt-2 text-3xl font-semibold">Contact messages</h1>
        <p className="mt-2 text-sm text-muted-foreground">Search, review, archive, and record replies. Replies are logged here; no email delivery provider is configured.</p>
      </header>
      <form className="mb-5 flex flex-wrap gap-3 rounded border bg-card p-4" method="get">
        <input className="h-10 min-w-56 flex-1 rounded border bg-background px-3 text-sm" name="q" placeholder="Search name, email or message" defaultValue={query} />
        <select className="h-10 rounded border bg-background px-3 text-sm" name="status" defaultValue={status ?? ""}>
          <option value="">All statuses</option>
          {statuses.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
        <button className="h-10 rounded bg-primary px-4 text-sm font-semibold text-primary-foreground" type="submit">Filter</button>
      </form>
      <div className="space-y-4">
        {messages.map((item) => (
          <article className="space-y-4 rounded border bg-card p-5" key={item._id.toString()}>
            <header className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-semibold">{item.subject}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{item.name} · <a className="text-primary underline" href={`mailto:${item.email}`}>{item.email}</a></p>
                <p className="mt-1 text-xs text-muted-foreground">{item.createdAt?.toLocaleString()} · {item.status}</p>
              </div>
              <form action={updateContactMessageStatus} className="flex gap-2">
                <input name="id" type="hidden" value={item._id.toString()} />
                <select className="h-9 rounded border bg-background px-2 text-sm" name="status" defaultValue={item.status}>
                  <option value="unread">Unread</option><option value="read">Read</option><option value="archived">Archived</option>
                </select>
                <button className="h-9 rounded border px-3 text-sm" type="submit">Update</button>
              </form>
            </header>
            <p className="whitespace-pre-wrap text-sm leading-6">{item.message}</p>
            {item.replies?.length ? (
              <div className="space-y-2 border-l-2 border-primary pl-4">
                {item.replies.map((reply, index) => {
                  const reviewer = reply.repliedBy && typeof reply.repliedBy === "object"
                    ? (reply.repliedBy as { displayName?: string }).displayName
                    : "Staff";
                  return <p className="text-sm" key={`${item._id.toString()}-${index}`}><strong>{reviewer}</strong> · {reply.repliedAt.toLocaleString()}<br />{reply.body}</p>;
                })}
              </div>
            ) : null}
            <form action={recordContactReply} className="flex flex-col gap-3 border-t pt-4 sm:flex-row">
              <input name="id" type="hidden" value={item._id.toString()} />
              <textarea className="min-h-20 flex-1 rounded border bg-background px-3 py-2 text-sm" name="body" placeholder="Record an internal reply or response sent by another channel" required maxLength={10000} />
              <button className="h-10 rounded bg-primary px-4 text-sm font-semibold text-primary-foreground" type="submit">Record reply</button>
            </form>
          </article>
        ))}
        {!messages.length ? <p className="rounded border bg-card p-8 text-center text-sm text-muted-foreground">No contact messages match these filters.</p> : null}
      </div>
    </section>
  );
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
