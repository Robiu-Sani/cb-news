import Link from "next/link";
import { calculateAdvertisementCtr } from "@/lib/advertisements/constants";
import { AdvertisementImageUpload } from "@/components/admin/advertisement-image-upload";
import {
  archiveAdvertisement,
  safelyDeleteAdvertiser,
  saveAdvertisement,
  saveAdvertisementCampaign,
  saveAdvertisementPlacement,
  saveAdvertiser,
  setAdvertisementsEnabled,
} from "@/app/admin/advertisement-actions";
import { advertisementTypes } from "@/lib/advertisements/constants";
import { requirePermission } from "@/lib/auth";
import { getServerEnv } from "@/lib/env";
import { connectToDatabase } from "@/lib/mongodb";
import { APP_NAME } from "@/lib/branding";
import { listAdvertisementPlacements } from "@/lib/advertisements/service";
import { Advertisement } from "@/models/advertisement";
import { AdvertisementCampaign } from "@/models/advertisement-campaign";
import { AdvertisementEvent } from "@/models/advertisement-event";
import { Advertiser } from "@/models/advertiser";
import { Category } from "@/models/category";
import { WebsiteSettings } from "@/models/website-settings";

export const instant = false;

function dateInput(value?: Date | string | null) {
  if (!value) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(value));
  const dateParts = Object.fromEntries(parts.map(({ type, value: part }) => [type, part]));
  return `${dateParts.year}-${dateParts.month}-${dateParts.day}`;
}

function dateTimeInput(value?: Date | string | null) {
  const date = value ? new Date(value) : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const dateParts = Object.fromEntries(parts.map(({ type, value: part }) => [type, part]));
  return `${dateParts.year}-${dateParts.month}-${dateParts.day}T${dateParts.hour}:${dateParts.minute}`;
}

function formatDate(value?: Date | string | null) {
  return value
    ? new Intl.DateTimeFormat("en-GB", {
        dateStyle: "medium",
        timeZone: "Asia/Dhaka",
      }).format(new Date(value))
    : "No date limit";
}

function campaignState(campaign: {
  status: string;
  startsAt?: Date | string;
  endsAt?: Date | string;
}) {
  const now = Date.now();
  if (campaign.status === "paused") return "Paused";
  if (campaign.status === "draft") return "Draft";
  if (campaign.startsAt && new Date(campaign.startsAt).getTime() > now) {
    return "Scheduled";
  }
  if (campaign.endsAt && new Date(campaign.endsAt).getTime() < now) {
    return "Completed";
  }
  return "Active";
}

const advertisementTabs = [
  { id: "creatives", label: "Add / Manage Ads" },
  { id: "campaigns", label: "Campaigns" },
  { id: "placements", label: "Placements" },
  { id: "analytics", label: "Analytics" },
  { id: "settings", label: "Settings" },
] as const;

export default async function AdvertisingAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; placement?: string }>;
}) {
  await requirePermission("advertisement.manage");
  await connectToDatabase();
  const { tab, placement: requestedPlacement } = await searchParams;
  const activeTab = advertisementTabs.some((item) => item.id === tab)
    ? tab as (typeof advertisementTabs)[number]["id"]
    : "creatives";
  const trackingConfigured = Boolean(
    getServerEnv().ADVERTISEMENT_TRACKING_SECRET,
  );
  const [advertisers, campaigns, advertisements, placements, categories, settings] =
    await Promise.all([
      Advertiser.find({ deletedAt: null }).sort({ businessName: 1 }).lean().exec(),
      AdvertisementCampaign.find({ deletedAt: null })
        .sort({ createdAt: -1 })
        .limit(200)
        .lean()
        .exec(),
      Advertisement.find({ deletedAt: null })
        .sort({ createdAt: -1 })
        .limit(200)
        .lean()
        .exec(),
      listAdvertisementPlacements(),
      Category.find({ isActive: true, isVisible: true, deletedAt: null })
        .select("name nameBn")
        .sort({ order: 1, name: 1 })
        .lean()
        .exec(),
      WebsiteSettings.findOne({ key: "global" })
        .select("advertisementsEnabled")
        .lean()
        .exec(),
    ]);
  const campaignIds = campaigns.map((campaign) => campaign._id);
  const analytics = campaignIds.length
    ? await AdvertisementEvent.aggregate<{
        _id: { toString(): string };
        impressions: number;
        clicks: number;
      }>([
        { $match: { campaign: { $in: campaignIds } } },
        {
          $group: {
            _id: "$campaign",
            impressions: {
              $sum: { $cond: [{ $eq: ["$type", "impression"] }, 1, 0] },
            },
            clicks: {
              $sum: { $cond: [{ $eq: ["$type", "click"] }, 1, 0] },
            },
          },
        },
      ])
    : [];
  const analyticsByCampaign = new Map(
    analytics.map((row) => [row._id.toString(), row]),
  );
  const customers = advertisers.filter((advertiser) => advertiser.status === "active");
  const customerCampaigns = campaigns.filter((campaign) => !campaign.isHouse);
  const houseCampaigns = campaigns.filter((campaign) => campaign.isHouse);
  const campaignsById = new Map(
    campaigns.map((campaign) => [campaign._id.toString(), campaign]),
  );
  const advertisersById = new Map(
    advertisers.map((advertiser) => [advertiser._id.toString(), advertiser]),
  );
  const selectedPlacement = placements.find(
    (placement) => placement.slotId === requestedPlacement,
  );
  const visibleAdvertisements = selectedPlacement
    ? advertisements.filter((advertisement) => advertisement.placement === selectedPlacement.slotId)
    : advertisements;

  return (
    <section className="mx-auto w-full max-w-7xl">
      <header className="mb-7">
        <p className="text-xs font-semibold tracking-[0.18em] text-primary">
          QUICK AD MANAGEMENT
        </p>
        <h1 className="mt-2 text-3xl font-semibold">Advertisements</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
          Add and manage every ad placement from here. Pick a placement below to add a new ad or review its existing ads.
        </p>
        <Link className="mt-4 inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-bold text-primary-foreground" href="/admin/advertising?tab=creatives#add-ad">
          Add an advertisement
        </Link>
      </header>

      {!trackingConfigured ? (
        <p className="mb-5 rounded border border-amber-500/50 bg-amber-500/10 p-4 text-sm">
          Ads can display without tracking. To enable analytics, configure
          <code className="mx-1">ADVERTISEMENT_TRACKING_SECRET</code>
          with at least 32 characters to record impressions and clicks.
        </p>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-3">
        <SummaryCard label="Active advertisers" value={customers.length} />
        <SummaryCard
          label="Active campaigns"
          value={campaigns.filter((campaign) => campaignState(campaign) === "Active").length}
        />
        <SummaryCard label="Creatives" value={advertisements.length} />
      </div>

      <nav aria-label="Advertisement management sections" className="mt-6 flex gap-2 overflow-x-auto border-b pb-2">
        {advertisementTabs.map((item) => (
          <Link aria-current={activeTab === item.id ? "page" : undefined} className={activeTab === item.id ? "shrink-0 rounded-lg bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground" : "shrink-0 rounded-lg px-4 py-2.5 text-sm font-bold text-muted-foreground hover:bg-secondary hover:text-foreground"} href={"/admin/advertising?tab=" + item.id} key={item.id}>
            {item.label}
          </Link>
        ))}
      </nav>

      {activeTab === "settings" ? <form action={setAdvertisementsEnabled} className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border bg-card p-5">
        <div>
          <h2 className="font-semibold">Public advertisements</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Turn all placements off without changing campaign or schedule data.
          </p>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            name="enabled"
            defaultChecked={settings?.advertisementsEnabled ?? true}
          />
          Enabled
        </label>
        <button className="h-9 rounded border px-3 text-sm font-semibold">
          Save setting
        </button>
      </form> : null}

      {activeTab === "placements" ? <section className="mt-6 rounded-xl border bg-card p-5">
        <SectionHeading title="Placement management" />
        <p className="mb-5 text-sm text-muted-foreground">
          Configure slot names, dimensions, allowed creative types, capacity,
          and availability. Default public slots are preloaded.
        </p>
        <div className="grid gap-4 xl:grid-cols-2">
          {placements.map((placement) => (
            <PlacementForm key={placement.slotId} placement={placement} />
          ))}
          <PlacementForm />
        </div>
      </section> : null}

      {activeTab === "campaigns" ? <><section className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="rounded border bg-card p-5">
          <SectionHeading title="Advertisers" />
          <details className="mb-4 rounded border p-4">
            <summary className="cursor-pointer text-sm font-bold">
              Add advertiser
            </summary>
            <div className="mt-4">
              <AdvertiserForm />
            </div>
          </details>
          <div className="space-y-3">
            {advertisers.map((advertiser) => (
              <details className="rounded border p-4" key={advertiser._id.toString()}>
                <summary className="cursor-pointer font-semibold">
                  {advertiser.businessName}
                  <span className="ml-2 text-xs font-normal text-muted-foreground">
                    {advertiser.status}
                  </span>
                </summary>
                <div className="mt-4">
                  <AdvertiserForm advertiser={advertiser} />
                  <form action={safelyDeleteAdvertiser} className="mt-3">
                    <input type="hidden" name="id" value={advertiser._id.toString()} />
                    <button className="rounded border border-destructive px-3 py-2 text-xs text-destructive">
                      Archive advertiser safely
                    </button>
                  </form>
                </div>
              </details>
            ))}
            {!advertisers.length ? <EmptyState>No advertisers yet.</EmptyState> : null}
          </div>
        </div>

        <div className="rounded border bg-card p-5">
          <SectionHeading title="Customer campaigns" />
          <CampaignForm advertisers={customers} categories={categories} />
          <div className="mt-5 space-y-3">
            {customerCampaigns.map((campaign) => (
              <details className="rounded border p-4" key={campaign._id.toString()}>
                <summary className="cursor-pointer font-semibold">
                  {campaign.name}
                  <span className="ml-2 text-xs font-normal text-muted-foreground">
                    {campaignState(campaign)}
                  </span>
                </summary>
                <CampaignForm
                  advertisers={customers}
                  categories={categories}
                  campaign={campaign}
                  className="mt-4"
                />
              </details>
            ))}
            {!customerCampaigns.length ? (
              <EmptyState>No customer campaigns yet.</EmptyState>
            ) : null}
          </div>
        </div>
      </section>

      <section className="mt-6 rounded-xl border bg-card p-5">
        <SectionHeading title="House advertisements" />
        <p className="mb-4 text-sm text-muted-foreground">
          Create {APP_NAME} promotions without an advertiser. These are shown
          only as fallback inventory for their selected placement and target.
        </p>
        <CampaignForm
          advertisers={[]}
          categories={categories}
          house
        />
        <div className="mt-5 grid gap-3 md:grid-cols-2">
          {houseCampaigns.map((campaign) => (
            <details className="rounded border p-4" key={campaign._id.toString()}>
              <summary className="cursor-pointer font-semibold">
                {campaign.name}
                <span className="ml-2 text-xs font-normal text-muted-foreground">
                  {campaignState(campaign)}
                </span>
              </summary>
              <CampaignForm
                advertisers={[]}
                categories={categories}
                campaign={campaign}
                className="mt-4"
                house
              />
            </details>
          ))}
          {!houseCampaigns.length ? <EmptyState>No house campaigns yet.</EmptyState> : null}
        </div>
      </section></> : null}

      {activeTab === "creatives" ? <section className="mt-6 rounded-xl border bg-card p-5">
        <div className="mb-7">
          <SectionHeading title="Add and manage by placement" />
          <p className="mb-4 text-sm text-muted-foreground">
            Each location has its own ads, end times, and status. These controls are where you add and manage the homepage, navigation, footer, popup, and other placements.
          </p>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {placements.map((placement) => {
              const placementAds = advertisements.filter((advertisement) => advertisement.placement === placement.slotId);
              const addHref = `/admin/advertising?tab=creatives&placement=${encodeURIComponent(placement.slotId)}#add-ad`;
              const manageHref = `/admin/advertising?tab=creatives&placement=${encodeURIComponent(placement.slotId)}#manage-ads`;
              return (
                <article className="rounded-xl border bg-background p-4" key={placement.slotId}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="truncate font-bold">{placement.displayName}</h3>
                      <p className="mt-1 text-xs text-muted-foreground">{placement.slotId} · {placement.recommendedWidth} × {placement.recommendedHeight}px</p>
                    </div>
                    <span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-bold ${placement.isActive ? "bg-emerald-500/10 text-emerald-700" : "bg-secondary text-muted-foreground"}`}>{placement.isActive ? "ENABLED" : "DISABLED"}</span>
                  </div>
                  <p className="mt-3 text-sm text-muted-foreground">
                    {placementAds.filter((advertisement) => advertisement.status === "active").length} active · {placementAds.length} total ads
                  </p>
                  <div className="mt-4 flex gap-2">
                    {placement.isActive ? <Link className="inline-flex h-9 items-center rounded-lg bg-primary px-3 text-xs font-bold text-primary-foreground" href={addHref}>Add ad here</Link> : <span className="inline-flex h-9 items-center rounded-lg bg-secondary px-3 text-xs font-semibold text-muted-foreground">Enable to add</span>}
                    <Link className="inline-flex h-9 items-center rounded-lg border px-3 text-xs font-bold" href={manageHref}>Manage ads</Link>
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        <SectionHeading title="Advertisements and creatives" />
        <p className="mb-4 text-sm text-muted-foreground">
          Each creative belongs to a campaign and one configured placement.
          Customer ads are labeled as advertisements; house promotions are
          labeled {APP_NAME}.
        </p>
        <div className="mb-6 rounded-xl border border-primary/20 bg-primary/5 p-4 sm:p-6" id="add-ad">
          <h3 className="mb-1 text-lg font-bold">Add an advertisement</h3>
          <p className="mb-5 text-sm text-muted-foreground">Upload one image, choose the placement, set its destination and exact end time. For targeted ads, choose a campaign.</p>
          <AdvertisementForm campaigns={campaigns} placements={placements} selectedPlacement={selectedPlacement?.isActive ? selectedPlacement.slotId : undefined} />
        </div>
        <div className="space-y-3" id="manage-ads">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold">Manage advertisements</h3>
              <p className="text-sm text-muted-foreground">{selectedPlacement ? `Showing ads in ${selectedPlacement.displayName}.` : "Showing ads from all placements."}</p>
            </div>
            {selectedPlacement ? <Link className="text-sm font-semibold text-primary underline" href="/admin/advertising?tab=creatives#manage-ads">Show all placements</Link> : null}
          </div>
          {visibleAdvertisements.map((advertisement) => {
            const campaign = advertisement.campaign
              ? campaignsById.get(advertisement.campaign.toString())
              : undefined;
            const advertiser = advertisement.advertiser
              ? advertisersById.get(advertisement.advertiser.toString())
              : undefined;
            return (
              <details className="rounded border p-4" key={advertisement._id.toString()}>
                <summary className="cursor-pointer font-semibold">
                  {advertisement.title}
                  <span className="ml-2 text-xs font-normal text-muted-foreground">
                    {advertisement.status} · {campaign?.name ?? "Legacy creative"}
                  </span>
                </summary>
                <p className="mt-2 text-xs text-muted-foreground">
                  {advertiser?.businessName ?? (campaign?.isHouse ? APP_NAME : "No advertiser")}
                  {" · "}
                  {advertisement.placement}
                  {" · "}
                  {advertisement.type}
                </p>
                <div className="mt-4">
                  <AdvertisementForm
                    advertisement={advertisement}
                    campaigns={campaigns}
                    placements={placements}
                  />
                </div>
                <form action={archiveAdvertisement} className="mt-3">
                  <input type="hidden" name="id" value={advertisement._id.toString()} />
                  <button className="rounded border border-destructive px-3 py-2 text-xs text-destructive">
                    Archive creative
                  </button>
                </form>
              </details>
            );
          })}
          {!visibleAdvertisements.length ? <EmptyState>{selectedPlacement ? `No ads have been added to ${selectedPlacement.displayName} yet.` : "No advertisements yet. Use an Add ad here button above to create the first one."}</EmptyState> : null}
        </div>
      </section> : null}

      {activeTab === "analytics" ? <section className="mt-6 rounded-xl border bg-card p-5">
        <SectionHeading title="Campaign analytics" />
        <p className="mb-4 text-sm text-muted-foreground">
          Counts are deduplicated to one impression and one click per
          visitor/creative per UTC day. Raw IP addresses are not stored.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b text-xs text-muted-foreground">
                <th className="py-3 pr-4">Campaign</th>
                <th className="py-3 pr-4">Status</th>
                <th className="py-3 pr-4">Duration</th>
                <th className="py-3 pr-4">Impressions</th>
                <th className="py-3 pr-4">Clicks</th>
                <th className="py-3">CTR</th>
              </tr>
            </thead>
            <tbody>
              {campaigns.map((campaign) => {
                const stats = analyticsByCampaign.get(campaign._id.toString());
                const impressions = stats?.impressions ?? 0;
                const clicks = stats?.clicks ?? 0;
                return (
                  <tr className="border-b last:border-0" key={campaign._id.toString()}>
                    <td className="py-3 pr-4 font-medium">
                      {campaign.name}
                      {campaign.isHouse ? (
                        <span className="ml-2 text-xs text-primary">House</span>
                      ) : null}
                    </td>
                    <td className="py-3 pr-4">{campaignState(campaign)}</td>
                    <td className="py-3 pr-4 text-xs text-muted-foreground">
                      {formatDate(campaign.startsAt)} – {formatDate(campaign.endsAt)}
                    </td>
                    <td className="py-3 pr-4">{impressions.toLocaleString()}</td>
                    <td className="py-3 pr-4">{clicks.toLocaleString()}</td>
                    <td className="py-3">
                      {calculateAdvertisementCtr(clicks, impressions).toFixed(2)}%
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section> : null}
    </section>
  );
}

function SectionHeading({ title }: { title: string }) {
  return <h2 className="mb-4 text-xl font-semibold">{title}</h2>;
}

function SummaryCard({ label, value }: { label: string; value: number }) {
  return (
    <article className="rounded border bg-card p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-2 text-2xl font-bold">{value.toLocaleString()}</p>
    </article>
  );
}

function EmptyState({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded border border-dashed p-4 text-sm text-muted-foreground">
      {children}
    </p>
  );
}

function AdvertiserForm({
  advertiser,
}: {
  advertiser?: {
    _id: { toString(): string };
    businessName: string;
    contactName: string;
    email: string;
    phone?: string;
    website?: string;
    logoUrl?: string;
    status: "pending" | "active" | "inactive";
    notes?: string;
  };
}) {
  return (
    <form action={saveAdvertiser} className="grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="id" value={advertiser?._id.toString() ?? ""} />
      <TextField name="businessName" label="Business name" required defaultValue={advertiser?.businessName} />
      <TextField name="contactName" label="Contact name" required defaultValue={advertiser?.contactName} />
      <TextField name="email" label="Contact email" type="email" required defaultValue={advertiser?.email} />
      <TextField name="phone" label="Phone" defaultValue={advertiser?.phone} />
      <TextField name="website" label="Website URL" type="url" defaultValue={advertiser?.website} />
      <TextField name="logoUrl" label="Company logo URL" type="url" defaultValue={advertiser?.logoUrl} />
      <label className="grid gap-1 text-xs text-muted-foreground">
        Status
        <select className="h-10 rounded border bg-background px-3 text-sm text-foreground" name="status" defaultValue={advertiser?.status ?? "active"}>
          <option value="pending">Pending</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </label>
      <label className="grid gap-1 text-xs text-muted-foreground sm:col-span-2">
        Notes
        <textarea className="rounded border bg-background px-3 py-2 text-sm text-foreground" name="notes" defaultValue={advertiser?.notes} maxLength={2000} rows={2} />
      </label>
      <button className="h-10 w-fit rounded bg-primary px-4 text-sm font-semibold text-primary-foreground sm:col-span-2">
        {advertiser ? "Save advertiser" : "Create advertiser"}
      </button>
    </form>
  );
}

function CampaignForm({
  advertisers,
  categories,
  campaign,
  className = "",
  house = false,
}: {
  advertisers: Array<{ _id: { toString(): string }; businessName: string }>;
  categories: Array<{ _id: { toString(): string }; name: string; nameBn: string }>;
  campaign?: {
    _id: { toString(): string };
    advertiser?: { toString(): string };
    name: string;
    description?: string;
    status: "draft" | "active" | "paused";
    startsAt?: Date;
    endsAt?: Date;
    priority: number;
    targetPage: "all" | "home" | "category" | "news-detail" | "custom";
    targetPath?: string;
    targetCategory?: { toString(): string };
  };
  className?: string;
  house?: boolean;
}) {
  return (
    <form action={saveAdvertisementCampaign} className={`grid gap-3 sm:grid-cols-2 ${className}`}>
      <input type="hidden" name="id" value={campaign?._id.toString() ?? ""} />
      {house ? (
        <input type="hidden" name="isHouse" value="on" />
      ) : (
        <label className="grid gap-1 text-xs text-muted-foreground sm:col-span-2">
          Advertiser
          <select className="h-10 rounded border bg-background px-3 text-sm text-foreground" name="advertiserId" required defaultValue={campaign?.advertiser?.toString() ?? ""}>
            <option value="" disabled>Select an active advertiser</option>
            {advertisers.map((advertiser) => (
              <option key={advertiser._id.toString()} value={advertiser._id.toString()}>
                {advertiser.businessName}
              </option>
            ))}
          </select>
        </label>
      )}
      <TextField name="name" label="Campaign name" required defaultValue={campaign?.name} />
      <label className="grid gap-1 text-xs text-muted-foreground">
        Status
        <select className="h-10 rounded border bg-background px-3 text-sm text-foreground" name="status" defaultValue={campaign?.status ?? "draft"}>
          <option value="draft">Draft</option>
          <option value="active">Enabled</option>
          <option value="paused">Disabled</option>
        </select>
      </label>
      <TextField name="startsAt" label="Start date" type="date" defaultValue={dateInput(campaign?.startsAt)} />
      <TextField name="endsAt" label="End date" type="date" defaultValue={dateInput(campaign?.endsAt)} />
      <TextField name="priority" label="Priority (0–1000)" type="number" defaultValue={String(campaign?.priority ?? 0)} min={0} max={1000} />
      <label className="grid gap-1 text-xs text-muted-foreground">
        Target page
        <select className="h-10 rounded border bg-background px-3 text-sm text-foreground" name="targetPage" defaultValue={campaign?.targetPage ?? "all"}>
          <option value="all">All pages</option>
          <option value="home">Homepage</option>
          <option value="category">Category</option>
          <option value="news-detail">News detail</option>
          <option value="custom">Custom path</option>
        </select>
      </label>
      <label className="grid gap-1 text-xs text-muted-foreground">
        Target category (optional)
        <select className="h-10 rounded border bg-background px-3 text-sm text-foreground" name="targetCategory" defaultValue={campaign?.targetCategory?.toString() ?? ""}>
          <option value="">All categories</option>
          {categories.map((category) => (
            <option key={category._id.toString()} value={category._id.toString()}>
              {category.nameBn || category.name}
            </option>
          ))}
        </select>
      </label>
      <TextField name="targetPath" label="Custom path (optional)" defaultValue={campaign?.targetPath} placeholder="/news/story" />
      <label className="grid gap-1 text-xs text-muted-foreground sm:col-span-2">
        Campaign notes
        <textarea className="rounded border bg-background px-3 py-2 text-sm text-foreground" name="description" defaultValue={campaign?.description} maxLength={1000} rows={2} />
      </label>
      <button className="h-10 w-fit rounded bg-primary px-4 text-sm font-semibold text-primary-foreground sm:col-span-2">
        {campaign ? "Save campaign" : house ? "Create house campaign" : "Create campaign"}
      </button>
    </form>
  );
}

function PlacementForm({
  placement,
}: {
  placement?: {
    slotId: string;
    displayName: string;
    recommendedWidth: number;
    recommendedHeight: number;
    allowedTypes: string[];
    maxActiveAds: number;
    isActive: boolean;
  };
}) {
  const slot = placement ?? {
    slotId: "",
    displayName: "",
    recommendedWidth: 970,
    recommendedHeight: 90,
    allowedTypes: ["banner"],
    maxActiveAds: 1,
    isActive: true,
  };
  return (
    <form action={saveAdvertisementPlacement} className="grid gap-3 rounded border p-4 sm:grid-cols-2">
      <TextField name="slotId" label="Unique slot ID" required defaultValue={slot.slotId} placeholder="custom-sidebar" />
      <TextField name="displayName" label="Display name" required defaultValue={slot.displayName} />
      <TextField name="recommendedWidth" label="Recommended width (px)" type="number" required defaultValue={String(slot.recommendedWidth)} min={1} max={4096} />
      <TextField name="recommendedHeight" label="Recommended height (px)" type="number" required defaultValue={String(slot.recommendedHeight)} min={1} max={4096} />
      <TextField name="maxActiveAds" label="Maximum active ads" type="number" required defaultValue={String(slot.maxActiveAds)} min={1} max={10} />
      <label className="flex items-center gap-2 self-end pb-2 text-sm">
        <input type="checkbox" name="isActive" defaultChecked={slot.isActive} />
        Placement active
      </label>
      <fieldset className="sm:col-span-2">
        <legend className="mb-2 text-xs text-muted-foreground">Allowed ad types</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          {advertisementTypes.map((type) => (
            <label className="flex items-center gap-1.5 text-xs" key={type}>
              <input type="checkbox" name="allowedTypes" value={type} defaultChecked={slot.allowedTypes.includes(type)} />
              {type}
            </label>
          ))}
        </div>
      </fieldset>
      <button className="h-10 w-fit rounded border px-4 text-sm font-semibold sm:col-span-2">
        {placement ? "Save placement" : "Create custom placement"}
      </button>
    </form>
  );
}

function AdvertisementForm({
  campaigns,
  placements,
  advertisement,
  selectedPlacement,
}: {
  campaigns: Array<{
    _id: { toString(): string };
    name: string;
    isHouse: boolean;
    status: string;
  }>;
  placements: Array<{ slotId: string; displayName: string; isActive: boolean }>;
  selectedPlacement?: string;
  advertisement?: {
    _id: { toString(): string };
    campaign?: { _id?: { toString(): string }; toString(): string };
    title: string;
    altText?: string;
    imageUrl?: string;
    targetUrl: string;
    placement: string;
    status: "draft" | "scheduled" | "active" | "paused" | "completed";
    startsAt?: Date;
    endsAt?: Date;
  };
}) {
  const campaignId =
    advertisement?.campaign && typeof advertisement.campaign === "object" && "_id" in advertisement.campaign
      ? advertisement.campaign._id?.toString() ?? ""
      : advertisement?.campaign?.toString() ?? "";
  const defaultPlacement =
    selectedPlacement && placements.some((item) => item.slotId === selectedPlacement && item.isActive)
      ? selectedPlacement
      : placements.find((item) => item.slotId === "sitewide-banner-carousel" && item.isActive)?.slotId ??
        placements.find((item) => item.isActive)?.slotId ??
        "";

  return (
    <form action={saveAdvertisement} className="grid gap-4 md:grid-cols-2">
      <input name="id" type="hidden" value={advertisement?._id.toString() ?? ""} />
      <div className="space-y-2 md:col-span-2">
        <span className="text-sm font-semibold">Banner image</span>
        <AdvertisementImageUpload initialUrl={advertisement?.imageUrl ?? ""} />
      </div>
      <TextField name="title" label="Ad name" required defaultValue={advertisement?.title ?? ""} />
      <TextField name="targetUrl" label="Destination URL" type="url" required defaultValue={advertisement?.targetUrl ?? ""} placeholder="https://example.com/page" />
      <label className="grid gap-1 text-sm">Where should it appear?
        <select className="h-10 rounded border bg-background px-3" name="placement" required defaultValue={advertisement?.placement ?? defaultPlacement}>
          {placements.filter((item) => item.isActive).map((item) => <option key={item.slotId} value={item.slotId}>{item.displayName}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-sm">Campaign (optional)
        <select className="h-10 rounded border bg-background px-3" name="campaignId" defaultValue={campaignId}>
          <option value="">Quick newsroom ad</option>
          {campaigns.filter((campaign) => campaign.status === "active" || campaign._id.toString() === campaignId).map((campaign) => <option key={campaign._id.toString()} value={campaign._id.toString()}>{campaign.name}{campaign.isHouse ? " (newsroom)" : " (customer)"}</option>)}
        </select>
      </label>
      <TextField name="endsAt" label="End time (Dhaka time)" type="datetime-local" required defaultValue={dateTimeInput(advertisement?.endsAt)} />
      <label className="grid gap-1 text-sm">Status
        <select className="h-10 rounded border bg-background px-3" name="status" defaultValue={advertisement?.status === "paused" ? "paused" : "active"}>
          <option value="active">Live</option>
          <option value="paused">Paused</option>
        </select>
      </label>
      <TextField name="altText" label="Image description (optional)" defaultValue={advertisement?.altText ?? ""} />
      <button className="h-11 rounded-lg bg-primary px-5 text-sm font-bold text-primary-foreground transition hover:opacity-90 md:col-span-2">
        {advertisement ? "Save image ad" : "Add image ad"}
      </button>
    </form>
  );
}

function TextField({
  label,
  name,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="grid gap-1 text-xs text-muted-foreground">
      {label}
      <input
        className="h-10 rounded border bg-background px-3 text-sm text-foreground"
        name={name}
        {...props}
      />
    </label>
  );
}
