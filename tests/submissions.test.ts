import assert from "node:assert/strict";
import test from "node:test";

import {
  canPublishSubmission,
  canTransitionSubmission,
} from "@/lib/submissions/workflow";
import { sanitizeUserSubmittedHtml } from "@/lib/sanitize-html";
import { Types } from "mongoose";
import { publicSubmissionSchema } from "@/lib/submissions/validation";
import { getClientAddress } from "@/lib/submissions/rate-limit";
import {
  createCorrectionToken,
  hashCorrectionToken,
} from "@/lib/submissions/correction-token";

test("moderation transitions remain explicit and terminal statuses cannot be reopened", () => {
  assert.equal(canTransitionSubmission("pending", "reviewing"), true);
  assert.equal(canTransitionSubmission("reviewing", "approved"), true);
  assert.equal(canTransitionSubmission("needs-correction", "reviewing"), true);
  assert.equal(canTransitionSubmission("needs-correction", "pending"), true);
  assert.equal(canTransitionSubmission("pending", "published"), false);
  assert.equal(canTransitionSubmission("rejected", "reviewing"), false);
  assert.equal(canTransitionSubmission("published", "rejected"), false);
  const lifecycle = [
    ["pending", "reviewing"],
    ["reviewing", "needs-correction"],
    ["needs-correction", "pending"],
    ["pending", "reviewing"],
    ["reviewing", "approved"],
  ] as const;
  assert.ok(lifecycle.every(([current, next]) => canTransitionSubmission(current, next)));
  assert.equal(canPublishSubmission("approved", true), true);
});

test("a requested correction can re-enter review and the correction token is unguessable and hashed", () => {
  const token = createCorrectionToken();
  const secondToken = createCorrectionToken();
  assert.match(token, /^[a-f0-9]{64}$/);
  assert.notEqual(token, secondToken);
  assert.equal(hashCorrectionToken(token), hashCorrectionToken(token));
  assert.notEqual(hashCorrectionToken(token), token);
});

test("publication requires approval by default and supports configured moderator bypass", () => {
  assert.equal(canPublishSubmission("pending", true), false);
  assert.equal(canPublishSubmission("reviewing", true), false);
  assert.equal(canPublishSubmission("approved", true), true);
  assert.equal(canPublishSubmission("accepted", true), true);
  assert.equal(canPublishSubmission("pending", false), true);
  assert.equal(canPublishSubmission("rejected", false), false);
});

test("user-provided article markup is sanitized without allowing embedded tracking images", () => {
  const sanitized = sanitizeUserSubmittedHtml(
    '<p>Report</p><img src="https://tracker.example/pixel"><script>alert(1)</script><a href="javascript:alert(1)">source</a>',
  );
  assert.match(sanitized, /<p>Report<\/p>/);
  assert.doesNotMatch(sanitized, /<img|<script|javascript:/i);
});

test("public submission validation accepts complete news and rejects unsafe URLs and invalid categories", () => {
  const valid = {
    title: "Community water report",
    description: "Residents reported water service disruption across the district.",
    content: "A detailed report with verified information and location details.",
    submitterName: "Reporter Name",
    submitterEmail: "reporter@example.test",
    category: new Types.ObjectId().toString(),
    subCategory: "",
    supportingImages: [],
    honeypot: "",
  };
  assert.equal(publicSubmissionSchema.safeParse(valid).success, true);
  assert.equal(
    publicSubmissionSchema.safeParse({
      ...valid,
      category: "not-an-object-id",
    }).success,
    false,
  );
  assert.equal(
    publicSubmissionSchema.safeParse({
      ...valid,
      featuredImage: "javascript:alert(1)",
    }).success,
    false,
  );
});

test("rate limiting uses the proxy-appended client address instead of a spoofable first hop", () => {
  const headers = new Headers({
    "x-forwarded-for": "spoofed-client, trusted-proxy, actual-client",
  });
  assert.equal(getClientAddress(headers), "actual-client");
});
