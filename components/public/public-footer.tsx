import Link from "next/link";

export function PublicFooter() {
  return (
    <footer className="mt-16 border-t bg-card">
      <div className="mx-auto grid max-w-[1180px] gap-8 px-4 py-10 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
        <div>
          <p className="text-lg font-black">কোড বীরুনি</p>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">বিশ্বস্ত সংবাদ, বস্তুনিষ্ঠ বিশ্লেষণ ও তথ্যভিত্তিক গল্প।</p>
        </div>
        <div>
          <p className="font-bold">সংবাদ</p>
          <div className="mt-3 flex flex-col gap-2 text-sm text-muted-foreground">
            <Link href="/latest">সর্বশেষ</Link>
            <Link href="/trending">জনপ্রিয়</Link>
            <Link href="/videos">ভিডিও</Link>
          </div>
        </div>
        <div>
          <p className="font-bold">বিভাগ</p>
          <div className="mt-3 flex flex-col gap-2 text-sm text-muted-foreground">
            <Link href="/about">আমাদের সম্পর্কে</Link>
            <Link href="/contact">যোগাযোগ</Link>
            <Link href="/submit-news">সংবাদ পাঠান</Link>
          </div>
        </div>
        <div>
          <p className="font-bold">আইনি</p>
          <div className="mt-3 flex flex-col gap-2 text-sm text-muted-foreground">
            <Link href="/privacy-policy">গোপনীয়তা নীতি</Link>
            <Link href="/terms">শর্তাবলি</Link>
          </div>
        </div>
      </div>
      <div className="border-t py-5 text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} কোড বীরুনি
      </div>
    </footer>
  );
}
