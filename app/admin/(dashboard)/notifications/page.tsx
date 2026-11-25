import Link from "next/link";

import { markNotificationRead } from "@/app/admin/notification-actions";
import { requireAuth } from "@/lib/clerk";
import { connectToDatabase } from "@/lib/mongodb";
import { Notification } from "@/models/notification";

export default async function AdminNotificationsPage() {
  const { dbUser } = await requireAuth();
  await connectToDatabase();
  const notifications = await Notification.find({ user: dbUser._id })
    .sort({ createdAt: -1 })
    .limit(100)
    .lean()
    .exec();

  return (
    <section className="mx-auto w-full max-w-4xl">
      <header className="mb-6">
        <p className="text-xs font-semibold tracking-[0.18em] text-primary">INBOX</p>
        <h1 className="mt-2 text-3xl font-semibold">Notifications</h1>
      </header>
      {notifications.length ? (
        <div className="divide-y rounded-xl border bg-card">
          {notifications.map((notification) => (
            <article className={`p-4 ${notification.readAt ? "opacity-70" : ""}`} key={notification._id.toString()}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold">{notification.title}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">{notification.message}</p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {notification.createdAt
                      ? new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Dhaka" }).format(new Date(notification.createdAt))
                      : ""}
                    {notification.readAt ? " · Read" : " · Unread"}
                  </p>
                </div>
                <div className="flex gap-2">
                  {notification.href ? (
                    <Link className="rounded-md border px-3 py-2 text-xs" href={notification.href}>
                      Open
                    </Link>
                  ) : null}
                  {!notification.readAt ? (
                    <form action={markNotificationRead.bind(null, notification._id.toString())}>
                      <button className="rounded-md border px-3 py-2 text-xs">Mark read</button>
                    </form>
                  ) : null}
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <p className="rounded-xl border p-8 text-center text-sm text-muted-foreground">
          You have no notifications.
        </p>
      )}
    </section>
  );
}
