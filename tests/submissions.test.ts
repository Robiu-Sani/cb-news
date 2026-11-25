import assert from "node:assert/strict";
import test from "node:test";

import {
  canPublishSubmission,
  canTransitionSubmission,
} from "@/lib/submissions/workflow";
import { sanitizeUserSubmittedHtml } from "@/lib/sanitize-html";

test("moderation transitions remain explicit and terminal statuses cannot be reopened", () => {
  assert.equal(canTransitionSubmission("pending", "reviewing"), true);
  assert.equal(canTransitionSubmission("reviewing", "approved"), true);
  assert.equal(canTransitionSubmission("needs-correction", "reviewing"), true);
  assert.equal(canTransitionSubmission("pending", "published"), false);
  assert.equal(canTransitionSubmission("rejected", "reviewing"), false);
  assert.equal(canTransitionSubmission("published", "rejected"), false);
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
